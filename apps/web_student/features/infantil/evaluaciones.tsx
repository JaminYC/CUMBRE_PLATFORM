"use client";

import Link from "next/link";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus, cuando, type Evaluacion } from "./api";
import { Marco } from "./marco";
import { Cargando, Fallo } from "./piezas";
import s from "./campus.module.css";

export function Evaluaciones() {
  const datos = useAsyncResource(campus.evaluaciones, []);
  const lista = datos.data;
  if (!lista) {
    return <Marco>{datos.error ? <Fallo reintentar={datos.reload} /> : <Cargando />}</Marco>;
  }
  const porHacer = lista.filter((e) => ["pendiente", "en_curso", "por_abrir"].includes(e.situacion));
  const pasadas = lista.filter((e) => !porHacer.includes(e));

  return (
    <Marco>
      <h1 className={s.titulo}>Exámenes y tareas</h1>
      {porHacer.length ? (
        <div className={s.fichas}>
          {porHacer.map((e) => (
            <article key={e.id} className={s.ficha}>
              <small>{e.tipo === "examen" ? "Examen" : "Tarea"}</small>
              <h2>{e.titulo}</h2>
              <p>{detalle(e)}</p>
              {e.situacion === "por_abrir" ? (
                <p>Empieza el {cuando(e.abreEn!)}</p>
              ) : (
                <>
                  {e.cierraEn ? <p>Hasta el {cuando(e.cierraEn)}</p> : null}
                  <Link className={s.boton} href={`/evaluaciones/${e.id}`}>
                    {e.situacion === "en_curso" ? "Seguir" : "Empezar"}
                  </Link>
                </>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className={s.fiesta}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/gata.webp" alt="" />
          <h2>No tienes nada pendiente</h2>
          <Link className={s.boton} href="/juegos">
            Ir a jugar
          </Link>
        </div>
      )}

      {pasadas.length ? (
        <section className={s.bloque}>
          <h2>Ya pasaron</h2>
          <ul className={s.lista}>
            {pasadas.map((e) => (
              <li key={e.id} data-fila>
                <div>
                  <b>{e.titulo}</b>
                  <span>
                    {e.mejor
                      ? `${e.mejor.aciertos} de ${e.mejor.total}`
                      : "No se entregó"}
                  </span>
                </div>
                {e.mejor ? <Link href={`/evaluaciones/${e.id}?ver=${e.mejor.entregaId}`}>Revisar</Link> : null}
                {e.situacion === "puede_repetir" ? <Link href={`/evaluaciones/${e.id}`}>Otro intento</Link> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Marco>
  );
}

function detalle(e: Evaluacion) {
  return [`${e.preguntas} ${e.preguntas === 1 ? "pregunta" : "preguntas"}`, e.duracionMin ? `${e.duracionMin} minutos` : null]
    .filter(Boolean)
    .join(", ");
}
