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
import { createLearningApp } from "../src/app.js";
import { diasSeguidos, diaEnLima, inicioDeSemana } from "../src/campus/fechas.js";
import { loadLearningServiceConfig } from "../src/config/env.js";
import { createPrismaClient } from "../src/repositories/prisma-client.js";

type Cuerpo = { success: boolean; data?: any; error?: { message: string } };

const authResolver: AuthResolver = {
  async resolveAccess(req) {
    const [tenant, rol, id] = (req.headers.authorization ?? "").replace("Bearer ", "").split(":");
    if (!tenant || !rol || !id) return null;
    const roles = [rol as UserRole];
    return { userId: id, tenant, displayName: id, primaryRole: roles[0]!, roles, scopes: resolvePermissionScopes(roles) };
  }
};

const DOCENTE = "gauss:teacher:docente";
const COLEGA = "gauss:teacher:colega";
const DIRECCION = "gauss:administrator:direccion";
const ANA = "gauss:student:ana";
const LUIS = "gauss:student:luis";
const OTRO_DOCENTE = "bryce:teacher:docente-b";
const OTRO_ALUMNO = "bryce:student:beto";

const TEMA = "campus-prueba-tema";
let server: StartedTestServer;
let prisma: ReturnType<typeof createPrismaClient>;

function como(quien: string, ruta: string, method = "GET", body?: unknown) {
  return requestJson<Cuerpo>(server, ruta, {
    method,
    headers: { ...createJsonHeaders(), authorization: `Bearer ${quien}` },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function aulaConAna() {
  const r = await como(DOCENTE, "/classrooms/create", "POST", { name: "Bodega A", gradeLevel: "Bodega", subject: "Mate", teacherId: "x" });
  const aula = r.body.data.classroom as { id: string; classCode: string };
  await como(ANA, "/classrooms/join", "POST", { classCode: aula.classCode, studentId: "x" });
  return aula;
}

async function publicada(aulaId: string, extra: Record<string, unknown> = {}) {
  const r = await como(DOCENTE, "/campus/docente/evaluaciones", "POST", {
    classroomId: aulaId,
    tipo: "examen",
    titulo: "Examen 1",
    preguntaIds: ["cp-0", "cp-1", "cp-2", "cp-3"],
    duracionMin: 10,
    intentosMax: 1,
    ...extra
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const id = r.body.data.id as string;
  expect((await como(DOCENTE, `/campus/docente/evaluaciones/${id}/estado`, "POST", { estado: "publicada" })).status).toBe(200);
  return id;
}

async function limpiar() {
  await prisma.partidaRecord.deleteMany();
  await prisma.classroomRecord.deleteMany();
  await prisma.classroomStudentProfileRecord.deleteMany();
  await prisma.intentoRecord.deleteMany({ where: { temaId: TEMA } });
  await prisma.progresoTemaRecord.deleteMany({ where: { temaId: TEMA } });
}

describe("campus", () => {
  beforeAll(async () => {
    const config = loadLearningServiceConfig(createTestEnv({ LEARNING_SERVICE_PORT: "0" }));
    prisma = createPrismaClient(config);
    server = await startTestServer(createLearningApp({ config, logger: createSilentLogger(), authResolver }));
    await prisma.asignaturaRecord.deleteMany({ where: { eje: "PRUEBA" } });
    await prisma.asignaturaRecord.create({
      data: {
        id: "campus-prueba-curso", eje: "PRUEBA", nombre: "Prueba", orden: 5000, instituciones: ["gauss"],
        temas: { create: { id: TEMA, romano: "I", nombre: "Sumas", orden: 1, preguntas: { create: [0, 1, 2, 3].map((i) => ({
          id: `cp-${i}`, enunciado: `P${i}`, alternativas: { A: "1", B: "2", C: "3" }, claveCorrecta: "A", solucion: "porque sí"
        })) } } }
      }
    });
  });
  beforeEach(limpiar);
  afterAll(async () => {
    await limpiar();
    await prisma.asignaturaRecord.deleteMany({ where: { eje: "PRUEBA" } });
    await prisma.$disconnect();
    await server.close();
    globalThis.__learningPrismaClient = undefined;
  });

  it("cada institucion solo ve y responde su banco", async () => {
    const cursos = async (q: string) => (await como(q, "/practica/asignaturas")).body.data.map((a: any) => a.id);
    expect(await cursos(ANA)).toContain("campus-prueba-curso");
    expect(await cursos(OTRO_ALUMNO)).not.toContain("campus-prueba-curso");
    const siguiente = "/practica/siguiente?asignaturaId=campus-prueba-curso&perfil=primaria";
    expect((await como(ANA, siguiente)).body.data.estado).toBe("ok");
    expect((await como(OTRO_ALUMNO, siguiente)).status).toBe(404);
    const r = { preguntaId: "cp-0", respuesta: "A", tiempoMs: 1000, modo: "secuencial", perfil: "primaria" };
    expect((await como(OTRO_ALUMNO, "/practica/responder", "POST", r)).status).toBe(404);
    expect((await como(ANA, "/practica/responder", "POST", r)).body.data.resultado).toBe("correcta");
    expect((await como(OTRO_DOCENTE, "/campus/docente/banco/sortear", "POST", { temaId: TEMA, cantidad: 5 })).body.data).toHaveLength(0);
  });

  it("examen completo: la clave no sale hasta entregar y la nota es la correcta", async () => {
    const aula = await aulaConAna();
    const id = await publicada(aula.id);
    const pendiente = (await como(ANA, "/campus/inicio")).body.data;
    expect(pendiente.grupo).toBe("Bodega");
    expect(pendiente.pendientes.map((p: any) => p.id)).toEqual([id]);

    const abierto = await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {});
    expect(JSON.stringify(abierto.body)).not.toMatch(/clave|solucion|porque sí/);
    expect(abierto.body.data.segundosRestantes).toBeGreaterThan(590);
    const entrega = abierto.body.data.id;
    // Volver a entrar continua el mismo intento y no reinicia el reloj.
    expect((await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).body.data.id).toBe(entrega);

    const marca = (preguntaId: string, respuesta: string | null) =>
      como(ANA, `/campus/entregas/${entrega}/responder`, "POST", { preguntaId, respuesta });
    // A la vez, como cuando el nino toca rapido: no se pisan.
    await Promise.all([marca("cp-0", "A"), marca("cp-1", "B"), marca("cp-2", "A")]);
    expect((await marca("cp-0", "Z")).status).toBe(400);
    expect((await marca("no-es", "A")).status).toBe(400);

    const fin = (await como(ANA, `/campus/entregas/${entrega}/entregar`, "POST", {})).body.data;
    expect(fin).toMatchObject({ entregada: true, aciertos: 2, total: 4 });
    expect(fin.preguntas[1]).toMatchObject({ respuesta: "B", bien: false, clave: "A", solucion: "porque sí" });
    expect((await marca("cp-1", "A")).status).toBe(400);
    expect((await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).status).toBe(400);

    const res = (await como(DOCENTE, `/campus/docente/evaluaciones/${id}/resultados`)).body.data;
    expect(res.alumnos[0]).toMatchObject({ aciertos: 2, total: 4, nota: 10, estado: "entregada" });
    expect(res.preguntas[1]).toMatchObject({ marcas: { B: 1 }, acertaron: 0, respondieron: 1 });
    expect((await como(DOCENTE, `/campus/docente/evaluaciones/${id}`, "DELETE")).status).toBe(400);
  });

  it("doble toque en empezar no gasta dos intentos", async () => {
    const aula = await aulaConAna();
    const id = await publicada(aula.id);
    const r = await Promise.all([1, 2, 3].map(() => como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})));
    expect(r.map((x) => x.status)).toEqual([200, 200, 200]);
    expect(new Set(r.map((x) => x.body.data.id)).size).toBe(1);
  });

  it("si se acaba el tiempo se califica con lo respondido", async () => {
    const aula = await aulaConAna();
    const id = await publicada(aula.id);
    const e = (await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).body.data.id;
    await como(ANA, `/campus/entregas/${e}/responder`, "POST", { preguntaId: "cp-0", respuesta: "A" });
    await prisma.entregaRecord.update({ where: { id: e }, data: { venceEn: new Date(Date.now() - 60_000) } });
    expect((await como(ANA, `/campus/entregas/${e}/responder`, "POST", { preguntaId: "cp-1", respuesta: "A" })).status).toBe(400);
    expect((await como(DOCENTE, `/campus/docente/evaluaciones/${id}/resultados`)).body.data.alumnos[0]).toMatchObject({ aciertos: 1, estado: "entregada" });
  });

  it("con intentos por delante no se regala la respuesta", async () => {
    const aula = await aulaConAna();
    const id = await publicada(aula.id, { tipo: "tarea", intentosMax: 2 });
    for (const [n, respuesta] of [[1, "B"], [2, "A"]] as const) {
      const e = (await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).body.data;
      expect(e.segundosRestantes).toBeNull();
      await como(ANA, `/campus/entregas/${e.id}/responder`, "POST", { preguntaId: "cp-0", respuesta });
      const fin = (await como(ANA, `/campus/entregas/${e.id}/entregar`, "POST", {})).body.data;
      expect("clave" in fin.preguntas[0]).toBe(n === 2);
      expect(fin.preguntas[0].bien).toBe(n === 2);
    }
    expect((await como(ANA, "/campus/evaluaciones")).body.data[0]).toMatchObject({ situacion: "hecha", mejor: { aciertos: 1 } });
  });

  it("respeta las fechas y el borrador", async () => {
    const aula = await aulaConAna();
    const manana = new Date(Date.now() + 86_400_000).toISOString();
    const id = await publicada(aula.id, { abreEn: manana });
    expect((await como(ANA, "/campus/evaluaciones")).body.data[0].situacion).toBe("por_abrir");
    expect((await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).status).toBe(400);
    const borrador = await como(DOCENTE, "/campus/docente/evaluaciones", "POST", {
      classroomId: aula.id, tipo: "tarea", titulo: "Oculta", preguntaIds: ["cp-0"], intentosMax: 1
    });
    expect((await como(ANA, `/campus/evaluaciones/${borrador.body.data.id}/iniciar`, "POST", {})).status).toBe(404);
    expect((await como(ANA, "/campus/evaluaciones")).body.data).toHaveLength(1);
  });

  it("nadie de fuera entra: ni otra academia, ni otro docente, ni otro alumno", async () => {
    const aula = await aulaConAna();
    const id = await publicada(aula.id);
    const e = (await como(ANA, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).body.data.id;
    for (const q of [LUIS, OTRO_ALUMNO]) {
      expect((await como(q, "/campus/evaluaciones")).body.data).toHaveLength(0);
      expect((await como(q, `/campus/evaluaciones/${id}/iniciar`, "POST", {})).status).toBe(404);
      expect((await como(q, `/campus/entregas/${e}`)).status).toBe(404);
      expect((await como(q, `/campus/entregas/${e}/entregar`, "POST", {})).status).toBe(404);
    }
    for (const q of [COLEGA, OTRO_DOCENTE]) {
      const r = await Promise.all([
        como(q, `/campus/docente/evaluaciones/${id}/resultados`),
        como(q, `/campus/docente/evaluaciones/${id}/estado`, "POST", { estado: "cerrada" }),
        como(q, `/campus/docente/evaluaciones/${id}`, "DELETE"),
        como(q, `/campus/docente/aulas/${aula.id}/avance`),
        como(q, `/campus/docente/aulas/${aula.id}/avisos`, "POST", { titulo: "x", texto: "y" })
      ]);
      expect(r.map((x) => x.status)).toEqual([404, 404, 404, 404, 404]);
      expect((await como(q, "/campus/docente/evaluaciones")).body.data).toHaveLength(0);
    }
    expect((await como(DIRECCION, `/campus/docente/evaluaciones/${id}/resultados`)).status).toBe(200);
    expect((await como(ANA, "/campus/docente/banco")).status).toBe(403);
    expect((await como(DOCENTE, "/campus/inicio")).status).toBe(403);
  });

  it("el grupo de 12 a mas se reconoce y guarda sus tres juegos", async () => {
    const r = await como(DOCENTE, "/classrooms/create", "POST", { name: "Mayores", gradeLevel: "Puerto", subject: "Mate", teacherId: "x" });
    await como(ANA, "/classrooms/join", "POST", { classCode: r.body.data.classroom.classCode, studentId: "x" });
    for (const juego of ["robots", "cofres", "ruta"]) {
      const p = { juego, nivel: 4, estrellas: 2, duracionSeg: 60 };
      expect((await como(ANA, "/campus/partidas", "POST", p)).status).toBe(200);
    }
    const j = (await como(ANA, "/campus/juegos")).body.data;
    expect(j.grupo).toBe("Puerto");
    expect(j.juegos).toHaveLength(3);
  });

  it("los juegos suman al avance y se puede seguir en otro aparato", async () => {
    const aula = await aulaConAna();
    const partida = { juego: "estacion", nivel: 2, estrellas: 3, duracionSeg: 300, guardado: { "gauss-estacion": "{}", "otra-cosa": "x" } };
    expect((await como(ANA, "/campus/partidas", "POST", partida)).status).toBe(200);
    expect((await como(ANA, "/campus/partidas", "POST", { ...partida, juego: "otro" })).status).toBe(400);
    expect((await como(ANA, "/campus/partidas", "POST", { ...partida, estrellas: 9 })).status).toBe(400);
    const j = (await como(ANA, "/campus/juegos")).body.data;
    expect(j).toMatchObject({ minutosHoy: 5, guardado: { "gauss-estacion": "{}" }, juegos: [{ juego: "estacion", estrellas: 3, partidas: 1 }] });
    expect(j.guardado["otra-cosa"]).toBeUndefined();
    const g = (await como(DOCENTE, `/campus/docente/aulas/${aula.id}/avance`)).body.data;
    expect(g.alumnos[0]).toMatchObject({ diasSeguidos: 1, semana: { partidas: 1, minutos: 5, dias: 1 } });
    expect((await como(LUIS, "/campus/juegos")).body.data.juegos).toHaveLength(0);
  });

  it("avisos y asistencia", async () => {
    const aula = await aulaConAna();
    const aviso = await como(DOCENTE, `/campus/docente/aulas/${aula.id}/avisos`, "POST", { titulo: "Traer regla", texto: "Para el viernes" });
    expect((await como(ANA, "/campus/inicio")).body.data.avisos[0].titulo).toBe("Traer regla");
    expect((await como(COLEGA, `/campus/docente/avisos/${aviso.body.data.id}`, "DELETE")).status).toBe(404);
    expect((await como(DOCENTE, `/campus/docente/avisos/${aviso.body.data.id}`, "DELETE")).status).toBe(200);

    const ruta = `/campus/docente/aulas/${aula.id}`;
    const alumnoId = (await como(DOCENTE, `${ruta}/avance`)).body.data.alumnos[0].id;
    await como(DOCENTE, `${ruta}/asistencia`, "POST", { alumnoId, estado: "falta" });
    await como(DOCENTE, `${ruta}/asistencia`, "POST", { alumnoId, estado: "tarde" });
    expect((await como(DOCENTE, `${ruta}/avance`)).body.data.alumnos[0]).toMatchObject({
      asistenciaHoy: "tarde", asistenciaSemana: { vino: 1, clases: 1 }
    });
    await como(DOCENTE, `${ruta}/asistencia`, "POST", { alumnoId, estado: null });
    expect((await como(DOCENTE, `${ruta}/avance`)).body.data.alumnos[0].asistenciaHoy).toBeNull();
    expect((await como(DOCENTE, `${ruta}/asistencia`, "POST", { alumnoId: "nadie", estado: "falta" })).status).toBe(404);
  });

  it("los dias se cuentan en hora de Lima", () => {
    expect(diaEnLima(new Date("2027-01-05T03:00:00Z"))).toBe("2027-01-04");
    expect(inicioDeSemana(new Date("2027-01-10T23:00:00Z")).toISOString()).toBe("2027-01-04T05:00:00.000Z");
    expect(diasSeguidos(new Set(["2027-01-03", "2027-01-04"]), "2027-01-05")).toBe(2);
    expect(diasSeguidos(new Set(["2027-01-03"]), "2027-01-05")).toBe(0);
  });
});
