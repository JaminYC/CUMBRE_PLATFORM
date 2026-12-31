"use client";

import { requestAppApi } from "@/lib/app-http";

export interface Pregunta {
  id: string;
  enunciado: string;
  imagenUrl: string | null;
  alternativas: Record<string, string>;
  clave: string;
  solucion: string | null;
}

export interface Curso {
  id: string;
  grupo: string;
  nombre: string;
  temas: { id: string; nombre: string; preguntas: number }[];
}

export interface Evaluacion {
  id: string;
  tipo: "examen" | "tarea";
  titulo: string;
  aula: string;
  estado: "borrador" | "publicada" | "cerrada";
  preguntas: number;
  duracionMin: number | null;
  abreEn: string | null;
  cierraEn: string | null;
  alumnos: number;
  entregaron: number;
}

export interface ResultadosDeEvaluacion {
  id: string;
  titulo: string;
  tipo: string;
  alumnos: {
    id: string;
    nombre: string;
    estado: "entregada" | "en_curso" | "sin_empezar";
    intentos: number;
    aciertos: number | null;
    total: number;
    nota: number | null;
    minutos: number | null;
  }[];
  preguntas: (Pregunta & { marcas: Record<string, number>; respondieron: number; acertaron: number })[];
}

export type Asistencia = "presente" | "tarde" | "falta";

export interface AlumnoDelGrupo {
  id: string;
  nombre: string;
  tieneCuenta: boolean;
  diasSeguidos: number;
  semana: { dias: number; preguntas: number; aciertos: number; partidas: number; minutos: number };
  temasLogrados: number;
  logradosSemana: string[];
  leCuesta: string[];
  pendientes: string[];
  notas: { titulo: string; aciertos: number; total: number }[];
  asistenciaHoy: Asistencia | null;
  asistenciaSemana: { vino: number; clases: number };
}

export interface AvanceDelAula {
  aula: { id: string; nombre: string; grupo: string };
  avisos: { id: string; titulo: string; texto: string; fecha: string }[];
  alumnos: AlumnoDelGrupo[];
}

const post = <T,>(ruta: string, cuerpo: unknown) =>
  requestAppApi<T>(`/api/campus/${ruta}`, { method: "POST", body: JSON.stringify(cuerpo) });
const get = <T,>(ruta: string) => requestAppApi<T>(`/api/campus/${ruta}`);
const borrar = (ruta: string) => requestAppApi<unknown>(`/api/campus/${ruta}`, { method: "DELETE" });

export const campus = {
  banco: () => get<Curso[]>("banco"),
  sortear: (temaId: string, cantidad: number, excluir: string[]) =>
    post<Pregunta[]>("banco/sortear", { temaId, cantidad, excluir }),
  evaluaciones: () => get<Evaluacion[]>("evaluaciones"),
  crear: (datos: Record<string, unknown>) => post<{ id: string }>("evaluaciones", datos),
  estado: (id: string, estado: "publicada" | "cerrada") => post<unknown>(`evaluaciones/${id}/estado`, { estado }),
  borrar: (id: string) => borrar(`evaluaciones/${id}`),
  resultados: (id: string) => get<ResultadosDeEvaluacion>(`evaluaciones/${id}/resultados`),
  avance: (aulaId: string) => get<AvanceDelAula>(`aulas/${aulaId}/avance`),
  asistencia: (aulaId: string, alumnoId: string, estado: Asistencia | null) =>
    post<unknown>(`aulas/${aulaId}/asistencia`, { alumnoId, estado }),
  avisar: (aulaId: string, titulo: string, texto: string) => post<unknown>(`aulas/${aulaId}/avisos`, { titulo, texto }),
  borrarAviso: (id: string) => borrar(`avisos/${id}`)
};

export const fecha = (f: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(f));
