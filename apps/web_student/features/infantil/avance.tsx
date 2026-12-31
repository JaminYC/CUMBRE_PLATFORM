"use client";

import Link from "next/link";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus } from "./api";
import { JUEGOS } from "./catalogo";
import { Marco } from "./marco";
import { Cargando, Estrellas, Fallo } from "./piezas";
import s from "./campus.module.css";

export function Avance() {
  const datos = useAsyncResource(campus.avance, []);
  const d = datos.data;
  if (!d) {
    return <Marco>{datos.error ? <Fallo reintentar={datos.reload} /> : <Cargando />}</Marco>;
  }
  const { semana } = d;
  // Su grupo, y cualquier otro donde ya haya empezado algo.
  const cursos = d.cursos.filter(
    (c) => c.grupo === d.grupo || c.temas.some((t) => t.estado !== "nuevo")
  );

  return (
    <Marco>
      <h1 className={s.titulo}>Mi avance</h1>
      <dl className={s.semana}>
        <div>
          <dt>{semana.dias === 1 ? "día" : "días"} esta semana</dt>
          <dd>{semana.dias}</dd>
        </div>
        <div>
          <dt>respuestas correctas</dt>
          <dd>{semana.aciertos}</dd>
        </div>
        <div>
          <dt>{semana.partidas === 1 ? "partida" : "partidas"}</dt>
          <dd>{semana.partidas}</dd>
        </div>
      </dl>

      {cursos.map((c) => (
        <section key={c.id} className={s.bloque}>
          <h2>{c.nombre}</h2>
          <ul className={s.panal}>
            {c.temas.map((t) => (
              <li key={t.id} data-estado={t.estado}>
                <svg viewBox="0 0 40 44" aria-hidden="true">
                  <path d="M20 3 36 12.500v19L20 41 4 31.500v-19L20 3Z" />
                </svg>
                <span>{t.nombre}</span>
                <small>{{ nuevo: "Por empezar", en_camino: "En camino", logrado: "Logrado", dominado: "Dominado" }[t.estado]}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {cursos.length === 0 ? (
        <p className={s.vacio}>
          Aún no hay nada aquí. <Link href="/practica">Empieza a practicar</Link>
        </p>
      ) : null}

      {d.juegos.length ? (
        <section className={s.bloque}>
          <h2>Juegos</h2>
          <ul className={s.lista}>
            {d.juegos.map((j) => (
              <li key={j.juego} data-fila>
                <div>
                  <b>{JUEGOS.find((x) => x.id === j.juego)?.nombre ?? j.juego}</b>
                  <span>
                    {j.partidas} {j.partidas === 1 ? "partida" : "partidas"}, nivel {j.nivel}
                  </span>
                </div>
                <Estrellas n={j.estrellas} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {d.notas.length ? (
        <section className={s.bloque}>
          <h2>Exámenes y tareas</h2>
          <ul className={s.lista}>
            {d.notas.map((n) => (
              <li key={n.id} data-fila>
                <div>
                  <b>{n.titulo}</b>
                  <span>
                    {n.aciertos} de {n.total}
                  </span>
                </div>
                <Link href={`/evaluaciones/${n.id}?ver=${n.entregaId}`}>Revisar</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Marco>
  );
}
