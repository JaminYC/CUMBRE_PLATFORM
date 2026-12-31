import {
  ValidationError,
  requireInstitutionActor,
  type RequestContext,
  type RouteDefinition
} from "@cumbre/api-runtime";
import type { PermissionScope } from "@cumbre/types";
import { JUEGOS, exigirAlumno, type CampusService, type DatosDeEvaluacion } from "./campus-service.js";

const ALUMNO = { required: true, roles: ["student" as const], scopes: ["learning:read" as PermissionScope] };
const DOCENTE = {
  required: true,
  roles: ["teacher" as const, "administrator" as const],
  scopes: ["assessment:write" as PermissionScope]
};

type Cuerpo = Record<string, unknown>;

function texto(c: Cuerpo, campo: string, max: number): string {
  const v = typeof c[campo] === "string" ? (c[campo] as string).trim() : "";
  if (!v || v.length > max) throw new ValidationError(`Revisa "${campo}": falta o es muy largo.`);
  return v;
}

function entero(c: Cuerpo, campo: string, min: number, max: number): number {
  const v = c[campo];
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw new ValidationError(`"${campo}" debe ser un número entre ${min} y ${max}.`);
  }
  return v;
}

function fecha(c: Cuerpo, campo: string): string | undefined {
  if (c[campo] === undefined || c[campo] === null || c[campo] === "") return undefined;
  if (typeof c[campo] !== "string" || Number.isNaN(Date.parse(c[campo] as string))) {
    throw new ValidationError(`"${campo}" no es una fecha.`);
  }
  return c[campo] as string;
}

function opcion<T extends string>(c: Cuerpo, campo: string, validas: readonly T[]): T {
  if (!validas.includes(c[campo] as T)) {
    throw new ValidationError(`"${campo}" debe ser: ${validas.join(", ")}.`);
  }
  return c[campo] as T;
}

function ids(c: Cuerpo, campo: string, max: number): string[] {
  const v = c[campo] ?? [];
  if (!Array.isArray(v) || v.length > max || v.some((x) => typeof x !== "string")) {
    throw new ValidationError(`"${campo}" no es una lista válida.`);
  }
  return v as string[];
}

function evaluacion(c: Cuerpo): DatosDeEvaluacion {
  const tipo = opcion(c, "tipo", ["examen", "tarea"] as const);
  const preguntaIds = ids(c, "preguntaIds", 50);
  if (!preguntaIds.length) throw new ValidationError("Agrega al menos una pregunta.");
  return {
    classroomId: texto(c, "classroomId", 80),
    tipo,
    titulo: texto(c, "titulo", 120),
    instrucciones: c.instrucciones ? texto(c, "instrucciones", 600) : undefined,
    preguntaIds,
    duracionMin: tipo === "examen" && c.duracionMin ? entero(c, "duracionMin", 1, 240) : undefined,
    intentosMax: entero(c, "intentosMax", 1, 10),
    abreEn: fecha(c, "abreEn"),
    cierraEn: fecha(c, "cierraEn")
  };
}

export function registerCampusRoutes(campus: CampusService): RouteDefinition[] {
  const alumno = (ctx: RequestContext) => exigirAlumno(requireInstitutionActor(ctx.auth));
  const docente = (ctx: RequestContext) => requireInstitutionActor(ctx.auth);
  const cuerpo = (ctx: RequestContext) => (ctx.body ?? {}) as Cuerpo;
  const id = (ctx: RequestContext) => ctx.params.id!;

  const ruta = (
    method: RouteDefinition["method"],
    path: string,
    authorization: RouteDefinition["authorization"],
    handler: RouteDefinition["handler"]
  ): RouteDefinition => ({ method, path, authorization, handler });

  return [
    ruta("GET", "/campus/inicio", ALUMNO, (c) => campus.inicio(alumno(c))),
    ruta("GET", "/campus/avance", ALUMNO, (c) => campus.avance(alumno(c))),
    ruta("GET", "/campus/juegos", ALUMNO, (c) => campus.juegos(alumno(c))),
    ruta("POST", "/campus/partidas", ALUMNO, (c) => {
      const b = cuerpo(c);
      return campus.registrarPartida(alumno(c), {
        juego: opcion(b, "juego", JUEGOS),
        nivel: entero(b, "nivel", 0, 100),
        estrellas: entero(b, "estrellas", 0, 3),
        duracionSeg: entero(b, "duracionSeg", 0, 7200),
        guardado: b.guardado
      });
    }),
    ruta("GET", "/campus/evaluaciones", ALUMNO, (c) => campus.evaluacionesDelAlumno(alumno(c))),
    ruta("POST", "/campus/evaluaciones/:id/iniciar", ALUMNO, (c) => campus.iniciar(alumno(c), id(c))),
    ruta("GET", "/campus/entregas/:id", ALUMNO, (c) => campus.entrega(alumno(c), id(c))),
    ruta("POST", "/campus/entregas/:id/responder", ALUMNO, (c) => {
      const b = cuerpo(c);
      const r = b.respuesta === null ? null : texto(b, "respuesta", 4);
      return campus.responder(alumno(c), id(c), texto(b, "preguntaId", 80), r);
    }),
    ruta("POST", "/campus/entregas/:id/entregar", ALUMNO, (c) => campus.entregar(alumno(c), id(c))),

    ruta("GET", "/campus/docente/banco", DOCENTE, (c) => campus.banco(docente(c))),
    ruta("POST", "/campus/docente/banco/sortear", DOCENTE, (c) => {
      const b = cuerpo(c);
      return campus.sortear(docente(c), texto(b, "temaId", 80), entero(b, "cantidad", 1, 20), ids(b, "excluir", 100));
    }),
    ruta("GET", "/campus/docente/evaluaciones", DOCENTE, (c) => campus.evaluacionesDelDocente(docente(c))),
    ruta("POST", "/campus/docente/evaluaciones", DOCENTE, (c) =>
      campus.crearEvaluacion(docente(c), evaluacion(cuerpo(c)))
    ),
    ruta("POST", "/campus/docente/evaluaciones/:id/estado", DOCENTE, (c) =>
      campus.cambiarEstado(docente(c), id(c), opcion(cuerpo(c), "estado", ["publicada", "cerrada"] as const))
    ),
    ruta("DELETE", "/campus/docente/evaluaciones/:id", DOCENTE, (c) => campus.borrarEvaluacion(docente(c), id(c))),
    ruta("GET", "/campus/docente/evaluaciones/:id/resultados", DOCENTE, (c) => campus.resultados(docente(c), id(c))),
    ruta("GET", "/campus/docente/aulas/:id/avance", DOCENTE, (c) => campus.avanceDelAula(docente(c), id(c))),
    ruta("POST", "/campus/docente/aulas/:id/asistencia", DOCENTE, (c) => {
      const b = cuerpo(c);
      const estado = b.estado === null ? null : opcion(b, "estado", ["presente", "tarde", "falta"] as const);
      return campus.marcarAsistencia(docente(c), id(c), texto(b, "alumnoId", 80), estado);
    }),
    ruta("POST", "/campus/docente/aulas/:id/avisos", DOCENTE, (c) => {
      const b = cuerpo(c);
      return campus.publicarAviso(docente(c), id(c), texto(b, "titulo", 120), texto(b, "texto", 1000));
    }),
    ruta("DELETE", "/campus/docente/avisos/:id", DOCENTE, (c) => campus.borrarAviso(docente(c), id(c)))
  ];
}
