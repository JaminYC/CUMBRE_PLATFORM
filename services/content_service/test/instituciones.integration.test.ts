import type { AuthResolver } from "@cumbre/api-runtime";
import { resolvePermissionScopes, type UserRole } from "@cumbre/types";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createJsonHeaders,
  createSilentLogger,
  createTestEnv,
  requestJson,
  startTestServer,
  type StartedTestServer
} from "@cumbre/test-utils";
import { createContentApp } from "../src/app.js";
import { loadContentServiceConfig } from "../src/config/env.js";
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

const config = loadContentServiceConfig(createTestEnv({ CONTENT_SERVICE_PORT: "0" }));
const prisma = createPrismaClient(config);
const app = createContentApp({ config, logger: createSilentLogger(), authResolver });
let server: StartedTestServer;

function como(quien: string, ruta: string, method = "GET", body?: unknown) {
  return requestJson<Cuerpo>(server, ruta, {
    method,
    headers: { ...createJsonHeaders(), authorization: `Bearer ${quien}` },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function limpiar() {
  await prisma.teachingQuizRecord.deleteMany();
  await prisma.teachingModuleRecord.deleteMany();
  await prisma.teachingMaterialRecord.deleteMany();
}

describe("content_service: separacion entre instituciones", () => {
  beforeAll(async () => {
    server = await startTestServer(app);
  });
  beforeEach(limpiar);
  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
    await server.close();
  });

  it("los materiales y modulos de una academia no se ven en otra", async () => {
    const comun = { materialKind: "text", status: "parsed", parsedText: "", parsedStructure: {} };
    await prisma.teachingMaterialRecord.create({
      data: { id: "m-gauss", tenant: "gauss", teacherId: "docente-gauss", fileName: "a", mimeType: "b", ...comun }
    });
    await prisma.teachingModuleRecord.create({
      data: { id: "mod-gauss", tenant: "gauss", teacherId: "docente-gauss", title: "Fracciones", status: "approved", sections: [] }
    });
    await prisma.teachingQuizRecord.create({
      data: { id: "q-gauss", tenant: "gauss", teacherId: "docente-gauss", title: "Quiz", questions: [] }
    });

    const total = async (quien: string, ruta: string) => (await como(quien, ruta)).body.data.total;

    expect(await total("gauss:student:alumna", "/teaching/modules")).toBe(1);
    expect(await total("gauss:student:alumna", "/teaching/quizzes")).toBe(1);
    expect(await total("bryce:student:alumno", "/teaching/modules")).toBe(0);
    expect(await total("bryce:student:alumno", "/teaching/quizzes?moduleId=")).toBe(0);
    expect(await total("bryce:teacher:docente-bryce", "/teaching/modules?teacherId=docente-gauss")).toBe(0);
    // Pedir los de un colega devuelve los propios.
    expect(await total("gauss:teacher:colega", "/teacher/materials?teacherId=docente-gauss")).toBe(0);
    expect(await total("gauss:teacher:docente-gauss", "/teacher/materials?teacherId=x")).toBe(1);

    const robo = await como("bryce:teacher:docente-gauss", "/ai/modules/generate", "POST", {
      teacherId: "docente-gauss",
      materialId: "m-gauss"
    });
    expect(robo.status).toBe(404);
  });
});
