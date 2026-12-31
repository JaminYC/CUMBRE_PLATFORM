import type { AuthResolver } from "@cumbre/api-runtime";
import { resolvePermissionScopes, type UserRole } from "@cumbre/types";
import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createJsonHeaders,
  createSilentLogger,
  createTestEnv,
  requestJson,
  startTestServer,
  type StartedTestServer
} from "@cumbre/test-utils";
import { createLearningApp } from "../src/app.js";
import { loadLearningServiceConfig } from "../src/config/env.js";
import { createPrismaClient } from "../src/repositories/prisma-client.js";

type Cuerpo = { success: boolean; data?: any };

/** El token de prueba dice quien es: "Bearer institucion:rol:id". */
const authResolver: AuthResolver = {
  async resolveAccess(req) {
    const [tenant, rol, id] = (req.headers.authorization ?? "").replace("Bearer ", "").split(":");
    if (!tenant || !rol || !id) {
      return null;
    }
    const roles = [rol as UserRole];
    return {
      userId: id,
      tenant: tenant === "sin" ? undefined : tenant,
      displayName: `Nombre de ${id}`,
      primaryRole: roles[0]!,
      roles,
      scopes: resolvePermissionScopes(roles)
    };
  }
};

const DOCENTE = "gauss:teacher:docente-gauss";
const COLEGA = "gauss:teacher:colega-gauss";
const DIRECCION = "gauss:administrator:direccion-gauss";
const ALUMNA = "gauss:student:alumna-gauss";
const AJENO = "bryce:teacher:docente-bryce";
const AJENA_DIRECCION = "bryce:administrator:direccion-bryce";
const AJENO_ALUMNO = "bryce:student:alumno-bryce";

const altas: Array<{ ruta?: string; autorizacion?: string; cuerpo: any }> = [];
let cuentasFalsas: Server;
let server: StartedTestServer;
let prisma: ReturnType<typeof createPrismaClient>;

function como(quien: string, ruta: string, method = "GET", body?: unknown) {
  return requestJson<Cuerpo>(server, ruta, {
    method,
    headers: { ...createJsonHeaders(), authorization: `Bearer ${quien}` },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function crearAula(quien = DOCENTE) {
  const r = await como(quien, "/classrooms/create", "POST", {
    name: "Primaria A",
    gradeLevel: "4",
    subject: "Mate",
    teacherId: "otra-persona"
  });
  return r.body.data.classroom as { id: string; classCode: string; teacherId: string };
}

async function limpiar() {
  await prisma.classroomRecord.deleteMany();
  await prisma.classroomStudentProfileRecord.deleteMany();
  await prisma.learningSessionRecord.deleteMany();
}

describe("learning_service: separacion entre instituciones", () => {
  beforeAll(async () => {
    // auth_service de mentira: basta con ver que se le pide y con que token.
    cuentasFalsas = createServer(async (req, res) => {
      let crudo = "";
      for await (const parte of req) crudo += parte;
      altas.push({
        ruta: req.url,
        autorizacion: req.headers.authorization,
        cuerpo: JSON.parse(crudo)
      });
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ success: true, data: { user: { id: `cuenta-${altas.length}` } } }));
    });
    await new Promise<void>((listo) => cuentasFalsas.listen(0, "127.0.0.1", listo));
    const { port } = cuentasFalsas.address() as { port: number };
    const config = loadLearningServiceConfig(
      createTestEnv({
        LEARNING_SERVICE_PORT: "0",
        AUTH_SERVICE_URL: `http://127.0.0.1:${port}`
      })
    );
    prisma = createPrismaClient(config);
    server = await startTestServer(
      createLearningApp({ config, logger: createSilentLogger(), authResolver })
    );
  });

  beforeEach(async () => {
    altas.length = 0;
    await limpiar();
  });

  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
    await server.close();
    await new Promise((listo) => cuentasFalsas.close(listo));
    globalThis.__learningPrismaClient = undefined;
  });

  it("guarda el aula con la institucion y el docente de la sesion", async () => {
    const aula = await crearAula();
    expect(aula.teacherId).toBe("docente-gauss");
    const guardada = await prisma.classroomRecord.findUnique({ where: { id: aula.id } });
    expect(guardada?.tenant).toBe("gauss");
  });

  it("una academia no puede tocar el aula de otra", async () => {
    const aula = await crearAula();

    for (const quien of [AJENO, AJENA_DIRECCION]) {
      const intentos = await Promise.all([
        como(quien, `/classrooms/${aula.id}`),
        como(quien, `/classrooms/${aula.id}/students`),
        como(quien, `/classrooms/${aula.id}/modules`),
        como(quien, `/classrooms/${aula.id}/meeting`),
        como(quien, `/analytics/classroom/${aula.id}`),
        como(quien, `/classrooms/${aula.id}/modules/assign`, "POST", {
          classroomId: aula.id,
          moduleIds: ["x"],
          teacherId: "docente-gauss"
        }),
        como(quien, "/classrooms/import-students", "POST", {
          classroomId: aula.id,
          csvContent: "name,email,gradeLevel\nAna,,4"
        }),
        como(quien, `/classrooms/${aula.id}`, "DELETE")
      ]);
      expect(intentos.map((r) => r.status)).toEqual(Array(8).fill(404));
    }

    expect(
      (await como(AJENO_ALUMNO, "/classrooms/join", "POST", {
        classCode: aula.classCode,
        studentId: "alumno-bryce"
      })).status
    ).toBe(404);
    expect(await prisma.classroomRecord.count()).toBe(1);
    expect(altas).toHaveLength(0);
  });

  it("dentro de la academia manda el docente del aula y direccion", async () => {
    const aula = await crearAula();
    expect((await como(COLEGA, `/classrooms/${aula.id}`)).status).toBe(404);
    expect((await como(DIRECCION, `/classrooms/${aula.id}`)).status).toBe(200);
    const deColega = await como(COLEGA, "/classrooms?teacherId=docente-gauss");
    expect(deColega.body.data.total).toBe(0);
    expect((await como(DOCENTE, "/classrooms?teacherId=x")).body.data.total).toBe(1);
  });

  it("importa alumnos con el token del docente y no repite cuentas", async () => {
    const aula = await crearAula();
    const importar = (id: string) =>
      como(DOCENTE, "/classrooms/import-students", "POST", {
        classroomId: id,
        csvContent: "name,email,gradeLevel\nAna Paz,ana@prueba.pe,4"
      });

    const primera = await importar(aula.id);
    expect(primera.status).toBe(200);
    expect(altas).toHaveLength(1);
    expect(altas[0]).toMatchObject({
      ruta: "/auth/users",
      autorizacion: `Bearer ${DOCENTE}`,
      cuerpo: { requestedRole: "student" }
    });

    const otra = await crearAula();
    expect((await importar(otra.id)).status).toBe(200);
    expect(altas).toHaveLength(1);
    const ficha = await prisma.classroomStudentProfileRecord.findMany();
    expect(ficha).toHaveLength(1);
    expect(ficha[0]?.tenant).toBe("gauss");
  });

  it("busca alumnos solo en la propia institucion", async () => {
    const aula = await crearAula();
    await como(DOCENTE, "/classrooms/import-students", "POST", {
      classroomId: aula.id,
      csvContent: "name,email,gradeLevel\nAna Paz,ana@prueba.pe,4"
    });
    expect((await como(DOCENTE, "/classrooms/search-users?q=ana")).body.data.users).toHaveLength(1);
    expect((await como(AJENO, "/classrooms/search-users?q=ana")).body.data.users).toHaveLength(0);
  });

  it("la alumna entra a su aula sin ver a los demas ni sus claves", async () => {
    const aula = await crearAula();
    await como(DOCENTE, "/classrooms/import-students", "POST", {
      classroomId: aula.id,
      csvContent: "name,email,gradeLevel\nAna Paz,ana@prueba.pe,4"
    });
    expect((await como(ALUMNA, `/classrooms/${aula.id}`)).status).toBe(404);

    // Aunque diga ser otra persona, se matricula ella.
    await como(ALUMNA, "/classrooms/join", "POST", {
      classCode: aula.classCode,
      studentId: "cuenta-1"
    });
    const vista = await como(ALUMNA, `/classrooms/${aula.id}`);
    expect(vista.status).toBe(200);
    expect(vista.body.data.overview.roster).toHaveLength(1);
    expect(vista.body.data.overview.roster[0].student).toMatchObject({
      linkedUserId: "alumna-gauss",
      name: "Nombre de alumna-gauss"
    });
    expect(JSON.stringify(vista.body)).not.toContain("generatedCredential");
  });

  it("el progreso lo ven el alumno y el personal de su academia", async () => {
    const abierta = await como(ALUMNA, "/learning/session/start", "POST", {
      learnerUserId: "alumna-gauss"
    });
    expect(abierta.status).toBe(201);
    const sesion = await prisma.learningSessionRecord.findFirst();
    expect(sesion?.tenant).toBe("gauss");

    // Nadie de otra academia puede abrirle una sesion.
    expect(
      (await como(AJENO_ALUMNO, "/learning/session/start", "POST", { learnerUserId: "alumna-gauss" })).status
    ).toBe(404);

    const ruta = "/learning/progress?learnerUserId=alumna-gauss";
    expect((await como(ALUMNA, ruta)).status).toBe(200);
    expect((await como(DOCENTE, ruta)).status).toBe(200);
    expect((await como(AJENO, ruta)).status).toBe(404);
    expect((await como("gauss:student:otro-alumno", ruta)).status).toBe(404);

    const panel = "/learning/teacher/overview";
    expect((await como(DOCENTE, panel)).body.data.overview.totalLearners).toBe(1);
    expect((await como(AJENO, panel)).body.data.overview.totalLearners).toBe(0);
  });

  it("sin institucion en la sesion no se entrega nada", async () => {
    expect((await como("sin:administrator:alguien", "/classrooms?teacherId=x")).status).toBe(403);
  });
});
