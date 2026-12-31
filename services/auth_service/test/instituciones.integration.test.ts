import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createJsonHeaders,
  createSilentLogger,
  createTestEnv,
  requestJson,
  startTestServer,
  type StartedTestServer
} from "@cumbre/test-utils";
import { createAuthApp } from "../src/app.js";
import { loadAuthServiceConfig } from "../src/config/env.js";
import { createPrismaClient } from "../src/repositories/prisma-client.js";
import { hashCredential } from "../src/utils/credentials.js";

const config = loadAuthServiceConfig(createTestEnv({ AUTH_SERVICE_PORT: "0" }));
const prisma = createPrismaClient(config);
const app = createAuthApp({ config, logger: createSilentLogger() });
const appProduccion = createAuthApp({
  config: { ...config, nodeEnv: "production" },
  logger: createSilentLogger()
});

type Cuerpo = { success: boolean; data?: any; error?: { code: string } };

let server: StartedTestServer;
let produccion: StartedTestServer;

const clave = "clave-de-prueba";
const cuentas = [
  ["direccion-gauss", "gauss", "administrator"],
  ["docente-gauss", "gauss", "teacher"],
  ["alumno-gauss", "gauss", "student"],
  ["direccion-bryce", "bryce", "administrator"],
  ["alumno-bryce", "bryce", "student"],
  ["alumno-abierto", "cumbre", "student"]
] as const;

async function entrar(id: string) {
  const r = await requestJson<Cuerpo>(server, "/auth/login", {
    method: "POST",
    headers: createJsonHeaders(),
    body: JSON.stringify({ identifier: `${id}@prueba.pe`, credential: clave })
  });
  return r;
}

async function como(id: string, ruta: string, method = "GET", body?: unknown) {
  const token = (await entrar(id)).body.data.accessToken as string;
  return requestJson<Cuerpo>(server, ruta, {
    method,
    headers: { ...createJsonHeaders(), authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function limpiar() {
  await prisma.authSession.deleteMany();
  await prisma.authUser.deleteMany();
}

describe("auth_service: separacion entre instituciones", () => {
  beforeAll(async () => {
    server = await startTestServer(app);
    produccion = await startTestServer(appProduccion);
  });

  beforeEach(async () => {
    await limpiar();
    const credentialHash = hashCredential(clave);
    await prisma.authUser.createMany({
      data: cuentas.map(([id, tenant, rol]) => ({
        id,
        tenant,
        primaryRole: rol,
        roles: [rol],
        status: "active",
        displayName: id,
        email: `${id}@prueba.pe`,
        credentialHash
      }))
    });
  });

  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
    await server.close();
    await produccion.close();
    globalThis.__authPrismaClient = undefined;
  });

  it("no entrega el codigo de recuperacion en produccion", async () => {
    const r = await requestJson<Cuerpo>(produccion, "/auth/password/forgot", {
      method: "POST",
      headers: createJsonHeaders(),
      body: JSON.stringify({ email: "direccion-gauss@prueba.pe" })
    });
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual({ enviado: true });
  });

  it("no deja registrarse como direccion ni en otra institucion", async () => {
    const registrar = (extra: object) =>
      requestJson<Cuerpo>(server, "/auth/signup", {
        method: "POST",
        headers: createJsonHeaders(),
        body: JSON.stringify({
          email: "nuevo@prueba.pe",
          credential: clave,
          displayName: "Nuevo",
          ...extra
        })
      });

    expect((await registrar({ requestedRole: "administrator" })).status).toBe(403);
    await registrar({ requestedRole: "student", tenant: "gauss" });
    const creado = await prisma.authUser.findUnique({ where: { email: "nuevo@prueba.pe" } });
    expect(creado?.tenant ?? "cumbre").toBe("cumbre");
  });

  it("reserva la gestion de cuentas a direccion", async () => {
    for (const id of ["alumno-gauss", "docente-gauss"]) {
      expect((await como(id, "/auth/users")).status).toBe(403);
      expect(
        (await como(id, "/auth/users/temp-password", "POST", { id: "direccion-gauss" })).status
      ).toBe(403);
      expect(
        (await como(id, "/auth/users/status", "PATCH", { id: "direccion-gauss", estado: "suspended" }))
          .status
      ).toBe(403);
    }
  });

  it("limita a direccion a su propia institucion", async () => {
    const lista = await como("direccion-gauss", "/auth/users");
    expect(lista.body.data.usuarios.map((u: { id: string }) => u.id).sort()).toEqual([
      "alumno-gauss",
      "direccion-gauss",
      "docente-gauss"
    ]);
    expect(
      (await como("direccion-gauss", "/auth/users/temp-password", "POST", { id: "alumno-bryce" }))
        .status
    ).toBe(404);
    expect((await como("direccion-gauss", "/auth/me?userId=alumno-bryce")).status).toBe(404);
    expect((await como("direccion-gauss", "/auth/me?userId=alumno-gauss")).status).toBe(200);
  });

  it("deja al docente crear alumnos, y solo alumnos, en su institucion", async () => {
    const alta = (requestedRole: string, email: string) =>
      como("docente-gauss", "/auth/users", "POST", {
        displayName: "Alta",
        email,
        credential: clave,
        requestedRole
      });

    expect((await alta("student", "hijo@prueba.pe")).status).toBeLessThan(300);
    expect((await alta("administrator", "jefe@prueba.pe")).status).toBe(403);
    const hijo = await prisma.authUser.findUnique({ where: { email: "hijo@prueba.pe" } });
    expect(hijo?.tenant).toBe("gauss");
    expect((await como("alumno-gauss", "/auth/users", "POST", {
      displayName: "Alta",
      email: "otro@prueba.pe",
      credential: clave
    })).status).toBe(403);
  });

  it("no deja a un alumno de academia nombrarse docente", async () => {
    expect((await como("alumno-gauss", "/auth/me/role", "PATCH", { role: "teacher" })).status).toBe(403);
    expect((await como("alumno-abierto", "/auth/me/role", "PATCH", { role: "teacher" })).status).toBe(200);
  });

  it("cada quien ve su cuenta y no la de otro", async () => {
    const propia = await como("alumno-gauss", "/auth/me");
    expect(propia.body.data.user).toMatchObject({ id: "alumno-gauss", tenant: "gauss" });
    expect((await como("alumno-gauss", "/auth/me?userId=direccion-gauss")).status).toBe(404);
  });

  it("no deja entrar a una cuenta suspendida, ni seguir dentro", async () => {
    const token = (await entrar("alumno-gauss")).body.data.accessToken as string;
    await prisma.authUser.update({ where: { id: "alumno-gauss" }, data: { status: "suspended" } });

    const entrada = await entrar("alumno-gauss");
    expect(entrada.status).toBe(403);
    expect(entrada.body.error?.code).toBe("ACCOUNT_SUSPENDED");

    const sesion = await requestJson<Cuerpo>(server, "/auth/session", {
      headers: { authorization: `Bearer ${token}` }
    });
    expect(sesion.status).toBe(401);
  });
});
