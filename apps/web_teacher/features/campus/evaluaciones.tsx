"use client";

import { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorPanel, LoadingPanel } from "@/components/ui";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus, fecha, type Evaluacion } from "./api";
import s from "./campus.module.css";

const ESTADO = { borrador: "Borrador", publicada: "Publicada", cerrada: "Cerrada" };

export function Evaluaciones() {
  const datos = useAsyncResource(campus.evaluaciones, []);
  const [error, setError] = useState<string | null>(null);

  async function hacer(accion: Promise<unknown>) {
    setError(null);
    try {
      await accion;
      datos.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <AppShell
      title="Exámenes y tareas"
      headerActions={
        <Link className="button" href="/exams/nueva">
          Crear
        </Link>
      }
    >
      {error ? (
        <p className={s.error} role="alert">
          {error}
        </p>
      ) : null}
      {datos.error ? <ErrorPanel message={datos.error} onRetry={datos.reload} /> : null}
      {!datos.data && !datos.error ? <LoadingPanel message="Cargando" /> : null}
      {datos.data && !datos.data.length ? (
        <EmptyState title="Todavía no hay ninguno" description="Crea un examen o una tarea con preguntas del banco. Se corrige solo." />
      ) : null}
      {datos.data?.length ? (
        <div className={s.marcoTabla}>
          <table className={s.tabla}>
            <thead>
              <tr>
                <th>Título</th>
                <th>Aula</th>
                <th>Estado</th>
                <th>Cierra</th>
                <th className={s.num}>Entregaron</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {datos.data.map((e) => (
                <tr key={e.id}>
                  <th scope="row">
                    {e.titulo}
                    <small>
                      {e.tipo === "examen" ? "Examen" : "Tarea"}, {e.preguntas} {e.preguntas === 1 ? "pregunta" : "preguntas"}
                      {e.duracionMin ? `, ${e.duracionMin} min` : ""}
                    </small>
                  </th>
                  <td>{e.aula}</td>
                  <td>
                    <span className={s.estado} data-estado={e.estado}>
                      {ESTADO[e.estado]}
                    </span>
                  </td>
                  <td data-t="Cierra">{e.cierraEn ? fecha(e.cierraEn) : "Sin fecha"}</td>
                  <td data-t="Entregaron" className={s.num}>
                    {e.entregaron} de {e.alumnos}
                  </td>
                  <td>
                    <Acciones e={e} hacer={(p) => void hacer(p)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </AppShell>
  );
}

function Acciones({ e, hacer }: { e: Evaluacion; hacer: (p: Promise<unknown>) => void }) {
  const [seguro, setSeguro] = useState(false);
  return (
    <span className={s.fila}>
      {e.estado === "borrador" ? (
        <>
          <button type="button" className={s.enlace} onClick={() => hacer(campus.estado(e.id, "publicada"))}>
            Publicar
          </button>
          <button type="button" className={s.enlace} onClick={() => (seguro ? hacer(campus.borrar(e.id)) : setSeguro(true))}>
            {seguro ? "Sí, borrar" : "Borrar"}
          </button>
        </>
      ) : (
        <>
          <Link className={s.enlace} href={`/exams/${e.id}`}>
            Resultados
          </Link>
          {e.estado === "publicada" ? (
            <button type="button" className={s.enlace} onClick={() => (seguro ? hacer(campus.estado(e.id, "cerrada")) : setSeguro(true))}>
              {seguro ? "Sí, cerrar" : "Cerrar"}
            </button>
          ) : null}
        </>
      )}
    </span>
  );
}
