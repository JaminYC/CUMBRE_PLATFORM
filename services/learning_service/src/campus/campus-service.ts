import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
  isAdministrator,
  type InstitutionActor
} from "@cumbre/api-runtime";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "../generated/prisma/index.js";
import { diaEnLima, diasSeguidos, inicioDeSemana } from "./fechas.js";

/**
 * Campus: evaluaciones, juegos, avisos, asistencia y avance.
 *
 * Tres reglas que atraviesan todo el archivo:
 *   - La institucion y la persona salen de la sesion, nunca de la peticion.
 *   - Lo de otra academia o de otra aula responde "no existe", no "prohibido".
 *   - La clave de una pregunta no sale del servidor mientras el alumno todavia
 *     pueda responderla.
 */

export interface PreguntaDeEvaluacion {
  id: string;
  enunciado: string;
  imagenUrl: string | null;
  alternativas: Record<string, string>;
  clave: string;
  solucion: string | null;
}

export interface DatosDeEvaluacion {
  classroomId: string;
  tipo: "examen" | "tarea";
  titulo: string;
  instrucciones?: string;
  preguntaIds: string[];
  duracionMin?: number;
  intentosMax: number;
  abreEn?: string;
  cierraEn?: string;
}

/** Margen para que la ultima respuesta llegue aunque la red vaya lenta. */
const GRACIA_MS = 20_000;
/** Las importadas entran como "invited" y las que se unen solas como "joined": las dos cuentan. */
const MATRICULADO = { in: ["joined", "invited", "active"] };
const GRUPOS = ["Parque", "Bodega", "Mercado", "Puerto"];
export const JUEGOS = ["estacion", "mercado", "defensa", "pizzeria", "bodega", "robots", "cofres", "ruta"];

export class CampusService {
  constructor(private readonly prisma: PrismaClient) {}

  // ---------------------------------------------------------------- alumno

  async inicio(actor: InstitutionActor) {
    const aulas = await this.aulasDe(actor);
    const ids = aulas.map((a) => a.id);
    const ahora = new Date();
    const [evaluaciones, avisos, reuniones, actividad] = await Promise.all([
      this.evaluacionesDelAlumno(actor),
      this.prisma.avisoRecord.findMany({
        where: { tenant: actor.tenant, classroomId: { in: ids } },
        orderBy: { createdAt: "desc" },
        take: 5
      }),
      this.prisma.classroomMeetingRecord.findMany({
        where: { classroomId: { in: ids }, scheduledAt: { gte: ahora } },
        orderBy: { scheduledAt: "asc" },
        take: 5
      }),
      this.actividad(actor.tenant, [actor.userId])
    ]);
    const nombre = new Map(aulas.map((a) => [a.id, a.name]));

    return {
      nombre: actor.displayName ?? "",
      grupo: grupoDe(aulas),
      aulas: aulas.map((a) => ({ id: a.id, nombre: a.name })),
      pendientes: evaluaciones.filter((e) => e.situacion === "pendiente" || e.situacion === "en_curso"),
      avisos: avisos.map((a) => ({
        id: a.id,
        titulo: a.titulo,
        texto: a.texto,
        aula: nombre.get(a.classroomId) ?? "",
        fecha: a.createdAt
      })),
      clases: reuniones.map((r) => ({
        id: r.id,
        titulo: r.title,
        aula: nombre.get(r.classroomId) ?? "",
        fecha: r.scheduledAt
      })),
      ...actividad.get(actor.userId)!
    };
  }

  async avance(actor: InstitutionActor) {
    const [aulas, asignaturas, progreso, actividad, partidas, evaluaciones] = await Promise.all([
      this.aulasDe(actor),
      this.prisma.asignaturaRecord.findMany({
        where: { instituciones: { has: actor.tenant } },
        orderBy: { orden: "asc" },
        include: { temas: { orderBy: { orden: "asc" } } }
      }),
      this.prisma.progresoTemaRecord.findMany({ where: { alumnoId: actor.userId } }),
      this.actividad(actor.tenant, [actor.userId]),
      this.prisma.partidaRecord.groupBy({
        by: ["juego"],
        where: { tenant: actor.tenant, alumnoId: actor.userId },
        _count: { _all: true },
        _max: { estrellas: true, nivel: true }
      }),
      this.evaluacionesDelAlumno(actor)
    ]);
    const porTema = new Map(progreso.map((p) => [p.temaId, p]));

    return {
      grupo: grupoDe(aulas),
      ...actividad.get(actor.userId)!,
      cursos: asignaturas.map((a) => ({
        id: a.id,
        grupo: a.eje,
        nombre: a.nombre,
        temas: a.temas.map((t) => ({
          id: t.id,
          nombre: t.nombre,
          estado: estadoDeTema(porTema.get(t.id))
        }))
      })),
      juegos: partidas.map((p) => ({
        juego: p.juego,
        partidas: p._count._all,
        estrellas: p._max.estrellas ?? 0,
        nivel: p._max.nivel ?? 0
      })),
      notas: evaluaciones
        .filter((e) => e.mejor)
        .map((e) => ({ id: e.id, titulo: e.titulo, tipo: e.tipo, ...e.mejor! }))
    };
  }

  // ---------------------------------------------------------------- juegos

  async registrarPartida(
    actor: InstitutionActor,
    datos: { juego: string; nivel: number; estrellas: number; duracionSeg: number; guardado?: unknown }
  ) {
    const guardado = limpiarGuardado(datos.guardado);
    const partida = await this.prisma.partidaRecord.create({
      data: {
        id: randomUUID(),
        tenant: actor.tenant,
        alumnoId: actor.userId,
        juego: datos.juego,
        nivel: datos.nivel,
        estrellas: datos.estrellas,
        duracionSeg: datos.duracionSeg,
        guardado: guardado ?? Prisma.DbNull
      }
    });
    return { id: partida.id };
  }

  /** Mejor resultado por juego y lo ultimo que se guardo, para seguir donde iba. */
  async juegos(actor: InstitutionActor) {
    const [aulas, mejores, ultima, actividad] = await Promise.all([
      this.aulasDe(actor),
      this.prisma.partidaRecord.groupBy({
        by: ["juego"],
        where: { tenant: actor.tenant, alumnoId: actor.userId },
        _count: { _all: true },
        _max: { estrellas: true, nivel: true }
      }),
      this.prisma.partidaRecord.findFirst({
        where: { tenant: actor.tenant, alumnoId: actor.userId, NOT: { guardado: { equals: Prisma.DbNull } } },
        orderBy: { creadaEn: "desc" }
      }),
      this.actividad(actor.tenant, [actor.userId])
    ]);
    return {
      grupo: grupoDe(aulas),
      minutosHoy: actividad.get(actor.userId)!.minutosHoy,
      ultimaId: ultima?.id ?? null,
      guardado: (ultima?.guardado ?? {}) as Record<string, string>,
      juegos: mejores.map((m) => ({
        juego: m.juego,
        partidas: m._count._all,
        estrellas: m._max.estrellas ?? 0,
        nivel: m._max.nivel ?? 0
      }))
    };
  }

  // ---------------------------------------------------- evaluaciones: alumno

  async evaluacionesDelAlumno(actor: InstitutionActor) {
    const aulas = await this.aulasDe(actor);
    const lista = await this.prisma.evaluacionRecord.findMany({
      where: {
        tenant: actor.tenant,
        classroomId: { in: aulas.map((a) => a.id) },
        estado: { in: ["publicada", "cerrada"] }
      },
      orderBy: [{ cierraEn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      include: { entregas: { where: { alumnoId: actor.userId }, orderBy: { intento: "asc" } } }
    });
    const nombre = new Map(aulas.map((a) => [a.id, a.name]));

    return Promise.all(
      lista.map(async (e) => {
        const entregas = await Promise.all(e.entregas.map((x) => this.alDia(x, preguntasDe(e))));
        const hechas = entregas.filter((x) => x.entregadaEn);
        const abierta = entregas.find((x) => !x.entregadaEn);
        const mejor = hechas.reduce<(typeof hechas)[number] | null>(
          (m, x) => (!m || (x.aciertos ?? 0) > (m.aciertos ?? 0) ? x : m),
          null
        );
        return {
          id: e.id,
          tipo: e.tipo,
          titulo: e.titulo,
          instrucciones: e.instrucciones,
          aula: nombre.get(e.classroomId) ?? "",
          preguntas: preguntasDe(e).length,
          duracionMin: e.duracionMin,
          abreEn: e.abreEn,
          cierraEn: e.cierraEn,
          intentosMax: e.intentosMax,
          intentosHechos: hechas.length,
          entregaAbiertaId: abierta?.id ?? null,
          mejor: mejor
            ? { entregaId: mejor.id, aciertos: mejor.aciertos ?? 0, total: mejor.total ?? 0, nota: nota(mejor) }
            : null,
          situacion: abierta
            ? ("en_curso" as const)
            : situacion(e) === "abierta"
              ? hechas.length < e.intentosMax
                ? hechas.length
                  ? ("puede_repetir" as const)
                  : ("pendiente" as const)
                : ("hecha" as const)
              : situacion(e) === "por_abrir"
                ? ("por_abrir" as const)
                : hechas.length
                  ? ("hecha" as const)
                  : ("vencida" as const)
        };
      })
    );
  }

  /** Empieza un intento, o devuelve el que quedo abierto. */
  async iniciar(actor: InstitutionActor, evaluacionId: string) {
    const e = await this.evaluacionParaAlumno(actor, evaluacionId);
    const previas = await Promise.all(e.entregas.map((x) => this.alDia(x, preguntasDe(e))));
    const abierta = previas.find((x) => !x.entregadaEn);
    if (abierta) return this.vistaDeEntrega(e, abierta, previas);

    const como = situacion(e);
    if (como === "por_abrir") throw new ValidationError("Todavía no empieza.");
    if (como === "cerrada") throw new ValidationError("Ya cerró.");
    if (previas.length >= e.intentosMax) throw new ValidationError("Ya usaste todos tus intentos.");

    const ahora = Date.now();
    const limites = [
      e.duracionMin ? ahora + e.duracionMin * 60_000 : Infinity,
      e.cierraEn ? e.cierraEn.getTime() : Infinity
    ];
    const vence = Math.min(...limites);
    try {
      const nueva = await this.prisma.entregaRecord.create({
        data: {
          id: randomUUID(),
          tenant: actor.tenant,
          evaluacionId: e.id,
          alumnoId: actor.userId,
          intento: previas.length + 1,
          venceEn: Number.isFinite(vence) ? new Date(vence) : null
        }
      });
      return this.vistaDeEntrega(e, nueva, [...previas, nueva]);
    } catch (error) {
      // Doble toque en "Empezar": gana el primero y el segundo recibe ese.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const clave = { evaluacionId: e.id, alumnoId: actor.userId, intento: previas.length + 1 };
        const primera = await this.prisma.entregaRecord.findUniqueOrThrow({
          where: { evaluacionId_alumnoId_intento: clave }
        });
        return this.vistaDeEntrega(e, primera, [...previas, primera]);
      }
      throw error;
    }
  }

  async entrega(actor: InstitutionActor, entregaId: string) {
    const { evaluacion, entrega } = await this.entregaDe(actor, entregaId);
    const previas = await this.prisma.entregaRecord.findMany({
      where: { evaluacionId: evaluacion.id, alumnoId: actor.userId }
    });
    return this.vistaDeEntrega(evaluacion, entrega, previas);
  }

  /** Guarda una respuesta. Solo toca esa clave, sin leer y reescribir el resto. */
  async responder(actor: InstitutionActor, entregaId: string, preguntaId: string, respuesta: string | null) {
    const { evaluacion, entrega } = await this.entregaDe(actor, entregaId);
    if (entrega.entregadaEn) throw new ValidationError("Este intento ya se entregó.");
    const pregunta = preguntasDe(evaluacion).find((p) => p.id === preguntaId);
    if (!pregunta) throw new ValidationError("La pregunta no es de esta evaluación.");
    if (respuesta !== null && !(respuesta in pregunta.alternativas)) {
      throw new ValidationError("Esa alternativa no existe.");
    }
    const cambiadas = await this.prisma.$executeRaw`
      UPDATE "campus_entregas"
      SET "respuestas" = jsonb_set("respuestas"::jsonb, ARRAY[${preguntaId}]::text[], ${JSON.stringify(respuesta)}::jsonb)
      WHERE "id" = ${entregaId} AND "entregadaEn" IS NULL`;
    if (!cambiadas) throw new ValidationError("Este intento ya se entregó.");
    return { guardada: true };
  }

  async entregar(actor: InstitutionActor, entregaId: string) {
    const { evaluacion, entrega } = await this.entregaDe(actor, entregaId);
    if (!entrega.entregadaEn) await this.calificar(entrega.id, preguntasDe(evaluacion), new Date());
    return this.entrega(actor, entregaId);
  }

  // --------------------------------------------------- evaluaciones: docente

  async banco(actor: InstitutionActor) {
    const cursos = await this.prisma.asignaturaRecord.findMany({
      where: { instituciones: { has: actor.tenant } },
      orderBy: { orden: "asc" },
      include: {
        temas: {
          orderBy: { orden: "asc" },
          include: { _count: { select: { preguntas: { where: SERVIBLE } } } }
        }
      }
    });
    return cursos.map((c) => ({
      id: c.id,
      grupo: c.eje,
      nombre: c.nombre,
      temas: c.temas.map((t) => ({ id: t.id, nombre: t.nombre, preguntas: t._count.preguntas }))
    }));
  }

  /** Preguntas al azar de un tema, con su clave: solo para el docente. */
  async sortear(actor: InstitutionActor, temaId: string, cantidad: number, excluir: string[]) {
    const bolsa = await this.prisma.preguntaRecord.findMany({
      where: {
        temaId,
        ...SERVIBLE,
        id: { notIn: excluir },
        tema: { asignatura: { instituciones: { has: actor.tenant } } }
      }
    });
    for (let i = bolsa.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bolsa[i], bolsa[j]] = [bolsa[j]!, bolsa[i]!];
    }
    return bolsa.slice(0, cantidad).map(copiaDePregunta);
  }

  async crearEvaluacion(actor: InstitutionActor, datos: DatosDeEvaluacion) {
    await this.aulaDelDocente(actor, datos.classroomId);
    const encontradas = await this.prisma.preguntaRecord.findMany({
      where: {
        id: { in: datos.preguntaIds },
        ...SERVIBLE,
        tema: { asignatura: { instituciones: { has: actor.tenant } } }
      }
    });
    if (encontradas.length !== new Set(datos.preguntaIds).size) {
      throw new ValidationError("Alguna pregunta ya no está disponible. Vuelve a elegirla.");
    }
    const porId = new Map(encontradas.map((p) => [p.id, p]));
    const abreEn = datos.abreEn ? new Date(datos.abreEn) : null;
    const cierraEn = datos.cierraEn ? new Date(datos.cierraEn) : null;
    if (abreEn && cierraEn && cierraEn <= abreEn) {
      throw new ValidationError("La fecha de cierre tiene que ser después de la de inicio.");
    }
    if (cierraEn && cierraEn <= new Date()) {
      throw new ValidationError("La fecha de cierre ya pasó.");
    }
    const e = await this.prisma.evaluacionRecord.create({
      data: {
        id: randomUUID(),
        tenant: actor.tenant,
        classroomId: datos.classroomId,
        creadoPor: actor.userId,
        tipo: datos.tipo,
        titulo: datos.titulo,
        instrucciones: datos.instrucciones || null,
        preguntas: [...new Set(datos.preguntaIds)].map((id) =>
          copiaDePregunta(porId.get(id)!)
        ) as unknown as Prisma.InputJsonValue,
        duracionMin: datos.tipo === "examen" ? (datos.duracionMin ?? null) : null,
        intentosMax: datos.intentosMax,
        abreEn,
        cierraEn
      }
    });
    return { id: e.id };
  }

  async evaluacionesDelDocente(actor: InstitutionActor) {
    const lista = await this.prisma.evaluacionRecord.findMany({
      where: { tenant: actor.tenant, classroom: this.susAulas(actor) },
      orderBy: { createdAt: "desc" },
      include: {
        classroom: { include: { _count: { select: { enrollments: { where: { status: MATRICULADO } } } } } },
        entregas: { where: { entregadaEn: { not: null } }, select: { alumnoId: true } }
      }
    });
    return lista.map((e) => ({
      id: e.id,
      tipo: e.tipo,
      titulo: e.titulo,
      aula: e.classroom.name,
      classroomId: e.classroomId,
      estado: e.estado === "publicada" && situacion(e) === "cerrada" ? "cerrada" : e.estado,
      preguntas: preguntasDe(e).length,
      duracionMin: e.duracionMin,
      abreEn: e.abreEn,
      cierraEn: e.cierraEn,
      alumnos: e.classroom._count.enrollments,
      entregaron: new Set(e.entregas.map((x) => x.alumnoId)).size
    }));
  }

  async cambiarEstado(actor: InstitutionActor, id: string, estado: "publicada" | "cerrada") {
    const e = await this.evaluacionDelDocente(actor, id);
    if (estado === "publicada" && situacion({ ...e, estado: "publicada" }) === "cerrada") {
      throw new ValidationError("La fecha de cierre ya pasó.");
    }
    await this.prisma.evaluacionRecord.update({ where: { id: e.id }, data: { estado } });
    return { id: e.id, estado };
  }

  /** Solo se borra lo que nadie ha empezado: un resultado de un alumno no se pierde. */
  async borrarEvaluacion(actor: InstitutionActor, id: string) {
    const e = await this.evaluacionDelDocente(actor, id);
    const { count } = await this.prisma.evaluacionRecord.deleteMany({
      where: { id: e.id, entregas: { none: {} } }
    });
    if (!count) throw new ValidationError("Ya hay alumnos que la empezaron. Puedes cerrarla.");
    return { id: e.id };
  }

  async resultados(actor: InstitutionActor, id: string) {
    const e = await this.evaluacionDelDocente(actor, id);
    const preguntas = preguntasDe(e);
    const [matriculas, crudas] = await Promise.all([
      this.matriculas(e.classroomId),
      this.prisma.entregaRecord.findMany({ where: { evaluacionId: e.id }, orderBy: { intento: "asc" } })
    ]);
    const entregas = await Promise.all(crudas.map((x) => this.alDia(x, preguntas)));
    const primeras = entregas.filter((x) => x.entregadaEn && x.intento === 1);

    return {
      id: e.id,
      titulo: e.titulo,
      tipo: e.tipo,
      estado: e.estado,
      alumnos: matriculas.map((m) => {
        const suyas = entregas.filter((x) => m.student.linkedUserId && x.alumnoId === m.student.linkedUserId);
        const hechas = suyas.filter((x) => x.entregadaEn);
        const mejor = [...hechas].sort((a, b) => (b.aciertos ?? 0) - (a.aciertos ?? 0))[0];
        return {
          id: m.studentId,
          nombre: m.student.name,
          estado: mejor ? "entregada" : suyas.length ? "en_curso" : "sin_empezar",
          intentos: hechas.length,
          aciertos: mejor?.aciertos ?? null,
          total: preguntas.length,
          nota: mejor ? nota(mejor) : null,
          minutos: mejor
            ? Math.max(1, Math.round((mejor.entregadaEn!.getTime() - mejor.iniciadaEn.getTime()) / 60_000))
            : null
        };
      }),
      // Del primer intento, que es el que dice que no se entendio en clase.
      preguntas: preguntas.map((p) => {
        const marcas: Record<string, number> = {};
        for (const x of primeras) {
          const r = respuestasDe(x)[p.id];
          if (r) marcas[r] = (marcas[r] ?? 0) + 1;
        }
        return { ...p, marcas, respondieron: primeras.length, acertaron: marcas[p.clave] ?? 0 };
      })
    };
  }

  // -------------------------------------------------- aula: avance del grupo

  async avanceDelAula(actor: InstitutionActor, classroomId: string) {
    const aula = await this.aulaDelDocente(actor, classroomId);
    const matriculas = await this.matriculas(aula.id);
    const cuentas = matriculas.flatMap((m) => (m.student.linkedUserId ? [m.student.linkedUserId] : []));
    const hoy = diaEnLima(new Date());
    const semana = inicioDeSemana(new Date());

    const [actividad, temas, progreso, entregas, asistencia, publicadas, avisos] = await Promise.all([
      this.actividad(actor.tenant, cuentas),
      this.prisma.temaRecord.findMany({
        where: { asignatura: { instituciones: { has: actor.tenant } } },
        select: { id: true, nombre: true }
      }),
      this.prisma.progresoTemaRecord.findMany({ where: { alumnoId: { in: cuentas } } }),
      this.prisma.entregaRecord.findMany({
        where: {
          tenant: actor.tenant,
          alumnoId: { in: cuentas },
          entregadaEn: { gte: semana },
          evaluacion: { classroomId: aula.id }
        },
        include: { evaluacion: { select: { titulo: true } } },
        orderBy: { entregadaEn: "asc" }
      }),
      this.prisma.asistenciaRecord.findMany({
        where: { tenant: actor.tenant, classroomId: aula.id, fecha: { gte: diaEnLima(semana) } }
      }),
      this.prisma.evaluacionRecord.findMany({
        where: { tenant: actor.tenant, classroomId: aula.id, estado: "publicada" },
        include: { entregas: { where: { entregadaEn: { not: null } }, select: { alumnoId: true } } }
      }),
      this.prisma.avisoRecord.findMany({
        where: { tenant: actor.tenant, classroomId: aula.id },
        orderBy: { createdAt: "desc" },
        take: 10
      })
    ]);
    const nombreTema = new Map(temas.map((t) => [t.id, t.nombre]));
    const abiertas = publicadas.filter((e) => situacion(e) === "abierta");

    return {
      aula: { id: aula.id, nombre: aula.name, grupo: aula.gradeLevel },
      hoy,
      avisos: avisos.map((a) => ({ id: a.id, titulo: a.titulo, texto: a.texto, fecha: a.createdAt })),
      alumnos: matriculas.map((m) => {
        const cuenta = m.student.linkedUserId;
        const suyo = progreso.filter((p) => p.alumnoId === cuenta && nombreTema.has(p.temaId));
        const dias = asistencia.filter((a) => a.perfilId === m.studentId);
        return {
          id: m.studentId,
          nombre: m.student.name,
          tieneCuenta: Boolean(cuenta),
          ...((cuenta && actividad.get(cuenta)) || SIN_ACTIVIDAD),
          temasLogrados: suyo.filter((p) => p.practicado).length,
          logradosSemana: suyo
            .filter((p) => p.practicado && p.ultimoIntentoEn && p.ultimoIntentoEn >= semana)
            .map((p) => nombreTema.get(p.temaId)!),
          // Muchos intentos sin lograrlo: ahi hace falta una persona.
          leCuesta: suyo
            .filter((p) => !p.practicado && p.intentosEnTema >= 8)
            .map((p) => nombreTema.get(p.temaId)!),
          pendientes: cuenta
            ? abiertas.filter((e) => !e.entregas.some((x) => x.alumnoId === cuenta)).map((e) => e.titulo)
            : [],
          notas: entregas
            .filter((x) => x.alumnoId === cuenta)
            .map((x) => ({ titulo: x.evaluacion.titulo, aciertos: x.aciertos ?? 0, total: x.total ?? 0 })),
          asistenciaHoy: dias.find((d) => d.fecha === hoy)?.estado ?? null,
          asistenciaSemana: {
            vino: dias.filter((d) => d.estado !== "falta").length,
            clases: dias.length
          }
        };
      })
    };
  }

  async marcarAsistencia(actor: InstitutionActor, classroomId: string, perfilId: string, estado: string | null) {
    const aula = await this.aulaDelDocente(actor, classroomId);
    const matricula = await this.prisma.studentEnrollmentRecord.findFirst({
      where: { classroomId: aula.id, studentId: perfilId }
    });
    if (!matricula) throw new NotFoundError("El alumno no está en esta aula.");
    const fecha = diaEnLima(new Date());
    const clave = { classroomId_perfilId_fecha: { classroomId: aula.id, perfilId, fecha } };
    if (estado === null) {
      await this.prisma.asistenciaRecord.deleteMany({ where: { classroomId: aula.id, perfilId, fecha } });
    } else {
      await this.prisma.asistenciaRecord.upsert({
        where: clave,
        update: { estado },
        create: { id: randomUUID(), tenant: actor.tenant, classroomId: aula.id, perfilId, fecha, estado }
      });
    }
    return { fecha, estado };
  }

  async publicarAviso(actor: InstitutionActor, classroomId: string, titulo: string, texto: string) {
    const aula = await this.aulaDelDocente(actor, classroomId);
    const a = await this.prisma.avisoRecord.create({
      data: { id: randomUUID(), tenant: actor.tenant, classroomId: aula.id, creadoPor: actor.userId, titulo, texto }
    });
    return { id: a.id };
  }

  async borrarAviso(actor: InstitutionActor, id: string) {
    const { count } = await this.prisma.avisoRecord.deleteMany({
      where: { id, tenant: actor.tenant, classroom: this.susAulas(actor) }
    });
    if (!count) throw new NotFoundError("El aviso no existe.");
    return { id };
  }

  // -------------------------------------------------------------- internos

  private aulasDe(actor: InstitutionActor) {
    return this.prisma.classroomRecord.findMany({
      where: {
        tenant: actor.tenant,
        enrollments: { some: { status: MATRICULADO, student: { linkedUserId: actor.userId } } }
      },
      orderBy: { createdAt: "desc" }
    });
  }

  private matriculas(classroomId: string) {
    return this.prisma.studentEnrollmentRecord.findMany({
      where: { classroomId, status: MATRICULADO },
      include: { student: true },
      orderBy: { student: { name: "asc" } }
    });
  }

  /** Direccion ve todas las aulas de su academia; el docente, las suyas. */
  private susAulas(actor: InstitutionActor) {
    return { tenant: actor.tenant, ...(isAdministrator(actor) ? {} : { teacherId: actor.userId }) };
  }

  private async aulaDelDocente(actor: InstitutionActor, classroomId: string) {
    const aula = await this.prisma.classroomRecord.findFirst({
      where: { id: classroomId, ...this.susAulas(actor) }
    });
    if (!aula) throw new NotFoundError("El aula no existe.");
    return aula;
  }

  private async evaluacionDelDocente(actor: InstitutionActor, id: string) {
    const e = await this.prisma.evaluacionRecord.findFirst({
      where: { id, tenant: actor.tenant, classroom: this.susAulas(actor) }
    });
    if (!e) throw new NotFoundError("La evaluación no existe.");
    return e;
  }

  private async evaluacionParaAlumno(actor: InstitutionActor, id: string) {
    const e = await this.prisma.evaluacionRecord.findFirst({
      where: {
        id,
        tenant: actor.tenant,
        estado: { in: ["publicada", "cerrada"] },
        classroom: {
          tenant: actor.tenant,
          enrollments: { some: { status: MATRICULADO, student: { linkedUserId: actor.userId } } }
        }
      },
      include: { entregas: { where: { alumnoId: actor.userId }, orderBy: { intento: "asc" } } }
    });
    if (!e) throw new NotFoundError("La evaluación no existe.");
    return e;
  }

  private async entregaDe(actor: InstitutionActor, entregaId: string) {
    const cruda = await this.prisma.entregaRecord.findFirst({
      where: { id: entregaId, tenant: actor.tenant, alumnoId: actor.userId },
      include: { evaluacion: true }
    });
    if (!cruda) throw new NotFoundError("La entrega no existe.");
    const { evaluacion, ...entrega } = cruda;
    return { evaluacion, entrega: await this.alDia(entrega, preguntasDe(evaluacion)) };
  }

  /**
   * Si el tiempo se acabo sin entregar, se califica con lo que alcanzo a
   * responder. Cerrar la pestana no congela el reloj ni pierde lo hecho.
   */
  private async alDia<E extends Entrega>(entrega: E, preguntas: PreguntaDeEvaluacion[]): Promise<Entrega> {
    if (entrega.entregadaEn || !entrega.venceEn) return entrega;
    if (Date.now() <= entrega.venceEn.getTime() + GRACIA_MS) return entrega;
    return this.calificar(entrega.id, preguntas, entrega.venceEn);
  }

  /** Cierra y califica a la vez, con la fila bloqueada: no se cuela una respuesta entre medio. */
  private async calificar(entregaId: string, preguntas: PreguntaDeEvaluacion[], cuando: Date): Promise<Entrega> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "campus_entregas" WHERE "id" = ${entregaId} FOR UPDATE`;
      const x = await tx.entregaRecord.findUniqueOrThrow({ where: { id: entregaId } });
      if (x.entregadaEn) return x;
      const r = respuestasDe(x);
      return tx.entregaRecord.update({
        where: { id: entregaId },
        data: {
          entregadaEn: cuando,
          aciertos: preguntas.filter((p) => r[p.id] === p.clave).length,
          total: preguntas.length
        }
      });
    });
  }

  private vistaDeEntrega(e: Evaluacion, entrega: Entrega, todas: Entrega[]) {
    const entregada = Boolean(entrega.entregadaEn);
    const quedan = situacion(e) === "abierta" ? Math.max(0, e.intentosMax - todas.length) : 0;
    const r = respuestasDe(entrega);
    return {
      id: entrega.id,
      evaluacionId: e.id,
      tipo: e.tipo,
      titulo: e.titulo,
      instrucciones: e.instrucciones,
      intento: entrega.intento,
      intentosQuedan: quedan,
      entregada,
      // Segundos y no una hora: el reloj del aparato puede estar mal.
      segundosRestantes:
        entregada || !entrega.venceEn ? null : Math.max(0, Math.round((entrega.venceEn.getTime() - Date.now()) / 1000)),
      aciertos: entregada ? entrega.aciertos : null,
      total: preguntasDe(e).length,
      preguntas: preguntasDe(e).map(({ clave, solucion, ...p }) => ({
        ...p,
        respuesta: r[p.id] ?? null,
        ...(entregada ? { bien: r[p.id] === clave } : {}),
        // Con intentos por delante solo se dice cual fallo, no la respuesta.
        ...(entregada && quedan === 0 ? { clave, solucion } : {})
      }))
    };
  }

  /** Actividad de practica y juego de varios alumnos, en una sola pasada. */
  private async actividad(tenant: string, alumnos: string[]) {
    const desde = new Date(Date.now() - 60 * 86_400_000);
    const semana = inicioDeSemana(new Date());
    const hoy = diaEnLima(new Date());
    const [intentos, partidas] = await Promise.all([
      this.prisma.intentoRecord.findMany({
        where: { alumnoId: { in: alumnos }, creadoEn: { gte: desde } },
        select: { alumnoId: true, creadoEn: true, resultado: true, tiempoMs: true }
      }),
      this.prisma.partidaRecord.findMany({
        where: { tenant, alumnoId: { in: alumnos }, creadaEn: { gte: desde } },
        select: { alumnoId: true, creadaEn: true, duracionSeg: true }
      })
    ]);
    const salida = new Map<string, typeof SIN_ACTIVIDAD>();
    for (const alumno of alumnos) {
      const i = intentos.filter((x) => x.alumnoId === alumno);
      const p = partidas.filter((x) => x.alumnoId === alumno);
      const dias = new Set([
        ...i.map((x) => diaEnLima(x.creadoEn)),
        ...p.map((x) => diaEnLima(x.creadaEn))
      ]);
      const iSem = i.filter((x) => x.creadoEn >= semana);
      const pSem = p.filter((x) => x.creadaEn >= semana);
      const segundos = (a: typeof i, b: typeof p) =>
        // Una pregunta que quedo abierta media hora no es media hora de estudio.
        a.reduce((n, x) => n + Math.min(x.tiempoMs / 1000, 180), 0) + b.reduce((n, x) => n + x.duracionSeg, 0);
      const minutos = (s: number) => Math.round(s / 60);
      salida.set(alumno, {
        diasSeguidos: diasSeguidos(dias, hoy),
        minutosHoy: minutos(
          segundos(
            i.filter((x) => diaEnLima(x.creadoEn) === hoy),
            p.filter((x) => diaEnLima(x.creadaEn) === hoy)
          )
        ),
        semana: {
          dias: [...dias].filter((d) => d >= diaEnLima(semana)).length,
          preguntas: iSem.length,
          aciertos: iSem.filter((x) => x.resultado === "correcta").length,
          partidas: pSem.length,
          minutos: minutos(segundos(iSem, pSem))
        }
      });
    }
    return salida;
  }
}

const SIN_ACTIVIDAD = {
  diasSeguidos: 0,
  minutosHoy: 0,
  semana: { dias: 0, preguntas: 0, aciertos: 0, partidas: 0, minutos: 0 }
};

/** La misma condicion que usa la practica: sin figura no se puede resolver. */
const SERVIBLE = {
  activa: true,
  esAncla: false,
  OR: [{ requiereFigura: false }, { imagenUrl: { not: null } }]
};

type Evaluacion = Prisma.EvaluacionRecordGetPayload<object>;
type Entrega = Prisma.EntregaRecordGetPayload<object>;

function preguntasDe(e: { preguntas: Prisma.JsonValue }) {
  return e.preguntas as unknown as PreguntaDeEvaluacion[];
}

function respuestasDe(e: { respuestas: Prisma.JsonValue }) {
  return e.respuestas as Record<string, string | null>;
}

function situacion(e: { estado: string; abreEn: Date | null; cierraEn: Date | null }) {
  const ahora = new Date();
  if (e.estado !== "publicada" || (e.cierraEn && e.cierraEn <= ahora)) return "cerrada";
  return e.abreEn && e.abreEn > ahora ? "por_abrir" : "abierta";
}

/** Nota vigesimal, como en el colegio. */
function nota(e: { aciertos: number | null; total: number | null }) {
  return e.total ? Math.round(((e.aciertos ?? 0) / e.total) * 20) : 0;
}

function grupoDe(aulas: { gradeLevel: string }[]) {
  return GRUPOS.find((g) => aulas.some((a) => a.gradeLevel.toLowerCase().includes(g.toLowerCase()))) ?? null;
}

function estadoDeTema(p?: { practicado: boolean; consolidado: boolean; intentosEnTema: number }) {
  if (!p || (!p.intentosEnTema && !p.practicado)) return "nuevo";
  return p.consolidado ? "dominado" : p.practicado ? "logrado" : "en_camino";
}

function copiaDePregunta(p: {
  id: string;
  enunciado: string;
  imagenUrl: string | null;
  alternativas: Prisma.JsonValue;
  claveCorrecta: string;
  solucion: string | null;
}): PreguntaDeEvaluacion {
  return {
    id: p.id,
    enunciado: p.enunciado,
    imagenUrl: p.imagenUrl,
    alternativas: p.alternativas as Record<string, string>,
    clave: p.claveCorrecta,
    solucion: p.solucion
  };
}

/** Solo lo que guardan los juegos, y con tope: viene del navegador. */
function limpiarGuardado(valor: unknown): Record<string, string> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const pares = Object.entries(valor).filter(
    ([k, v]) => /^gauss-[a-z0-9-]{1,30}$/.test(k) && typeof v === "string" && v.length <= 2000
  ) as [string, string][];
  return pares.length ? Object.fromEntries(pares.slice(0, 20)) : null;
}

export function exigirAlumno(actor: InstitutionActor) {
  if (!actor.roles.includes("student")) {
    throw new ForbiddenError("Esta parte es para alumnos.");
  }
  return actor;
}
