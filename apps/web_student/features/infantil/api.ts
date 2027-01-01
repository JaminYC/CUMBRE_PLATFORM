"use client";

import { requestAppApi } from "@/lib/app-http";

export type Situacion =
  | "pendiente"
  | "en_curso"
  | "puede_repetir"
  | "por_abrir"
  | "hecha"
  | "vencida";

export interface Evaluacion {
  id: string;
  tipo: "examen" | "tarea";
  titulo: string;
  instrucciones: string | null;
  aula: string;
  preguntas: number;
  duracionMin: number | null;
  abreEn: string | null;
  cierraEn: string | null;
  intentosMax: number;
  intentosHechos: number;
  mejor: { entregaId: string; aciertos: number; total: number; nota: number } | null;
  situacion: Situacion;
}

export interface Semana {
  dias: number;
  preguntas: number;
  aciertos: number;
  partidas: number;
  minutos: number;
}

export interface Inicio {
  nombre: string;
  grupo: string | null;
  aulas: { id: string; nombre: string }[];
  pendientes: Evaluacion[];
  avisos: { id: string; titulo: string; texto: string; aula: string; fecha: string }[];
  clases: { id: string; titulo: string; aula: string; fecha: string }[];
  diasSeguidos: number;
  minutosHoy: number;
  semana: Semana;
}

export type EstadoTema = "nuevo" | "en_camino" | "logrado" | "dominado";

export interface Curso {
  id: string;
  grupo: string;
  nombre: string;
  temas: { id: string; nombre: string; estado: EstadoTema }[];
}

export interface ResumenJuego {
  juego: string;
  partidas: number;
  estrellas: number;
  nivel: number;
}

export interface Avance {
  grupo: string | null;
  diasSeguidos: number;
  semana: Semana;
  cursos: Curso[];
  juegos: ResumenJuego[];
  notas: { id: string; titulo: string; tipo: string; entregaId: string; aciertos: number; total: number }[];
}

export interface Pregunta {
  id: string;
  enunciado: string;
  imagenUrl?: string | null;
  alternativas: Record<string, string>;
}

export interface Entrega {
  id: string;
  evaluacionId: string;
  tipo: "examen" | "tarea";
  titulo: string;
  instrucciones: string | null;
  intento: number;
  intentosQuedan: number;
  entregada: boolean;
  segundosRestantes: number | null;
  aciertos: number | null;
  total: number;
  preguntas: (Pregunta & {
    respuesta: string | null;
    bien?: boolean;
    clave?: string;
    solucion?: string | null;
  })[];
}

export interface Servida {
  estado: "ok" | "sin_preguntas" | "asignatura_completa";
  tema?: { id: string; nombre: string };
  pregunta?: Pregunta;
  progreso?: { rachaActual: number; intentosEnTema: number; practicado: boolean };
}

export interface Evaluada {
  resultado: "correcta" | "incorrecta" | "blanco";
  claveCorrecta: string;
  solucion: string | null;
  progreso: { rachaActual: number; intentosEnTema: number; practicado: boolean };
  evento: "ninguno" | "tema_superado" | "atasco";
}

const post = <T,>(ruta: string, cuerpo: unknown = {}) =>
  requestAppApi<T>(ruta, { method: "POST", body: JSON.stringify(cuerpo) });

export const campus = {
  inicio: () => requestAppApi<Inicio>("/api/campus/inicio"),
  avance: () => requestAppApi<Avance>("/api/campus/avance"),
  juegos: () =>
    requestAppApi<{
      grupo: string | null;
      minutosHoy: number;
      ultimaId: string | null;
      guardado: Record<string, string>;
      juegos: ResumenJuego[];
    }>("/api/campus/juegos"),
  partida: (p: {
    juego: string;
    nivel: number;
    estrellas: number;
    duracionSeg: number;
    guardado: Record<string, string>;
  }) => post<{ id: string }>("/api/campus/partidas", p),
  evaluaciones: () => requestAppApi<Evaluacion[]>("/api/campus/evaluaciones"),
  iniciar: (id: string) => post<Entrega>(`/api/campus/evaluaciones/${id}/iniciar`),
  entrega: (id: string) => requestAppApi<Entrega>(`/api/campus/entregas/${id}`),
  responder: (id: string, preguntaId: string, respuesta: string | null) =>
    post<unknown>(`/api/campus/entregas/${id}/responder`, { preguntaId, respuesta }),
  entregar: (id: string) => post<Entrega>(`/api/campus/entregas/${id}/entregar`),
  unirse: (classCode: string) => post<unknown>("/api/classrooms/join", { classCode }),
  siguiente: (asignaturaId: string, temaId?: string) =>
    requestAppApi<Servida>(
      `/api/practica/siguiente?${new URLSearchParams({
        asignaturaId,
        perfil: "primaria",
        modo: temaId ? "foco" : "secuencial",
        ...(temaId ? { temaId } : {})
      })}`
    ),
  practicar: (preguntaId: string, respuesta: string, tiempoMs: number, modo: string) =>
    post<Evaluada>("/api/practica/responder", { preguntaId, respuesta, tiempoMs, modo, perfil: "primaria" })
};

export const cuando = (fecha: string, conHora = true) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(conHora ? { hour: "numeric", minute: "2-digit" } : {})
  }).format(new Date(fecha));
