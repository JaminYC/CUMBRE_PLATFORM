"use client";

import Link from "next/link";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus } from "./api";
import { JUEGOS } from "./catalogo";
import { Marco } from "./marco";
import { Cargando, Estrellas, Fallo } from "./piezas";
import s from "./campus.module.css";

/** Tope recomendado de pantalla por dia para estas edades. Avisa, no bloquea. */
const DESCANSO_MIN = 20;

export function Juegos() {
  const datos = useAsyncResource(campus.juegos, []);
  const d = datos.data;
  if (!d) {
    return <Marco>{datos.error ? <Fallo reintentar={datos.reload} /> : <Cargando />}</Marco>;
  }
  const de = (id: string) => d.juegos.find((j) => j.juego === id);

  return (
    <Marco>
      <h1 className={s.titulo}>¿A qué jugamos?</h1>
      {d.minutosHoy >= DESCANSO_MIN ? (
        <p className={s.descanso}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/perro.webp" alt="" />
          Ya llevas {d.minutosHoy} minutos hoy. ¿Y si juegas un rato lejos de la pantalla?
        </p>
      ) : null}
      <div className={s.juegos}>
        {JUEGOS.map((j) => {
          const r = de(j.id);
          return (
            <Link key={j.id} href={`/juegos/${j.id}`} className={s.juego}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={j.imagen} alt="" />
              <div>
                <h2>{j.nombre}</h2>
                <p>{j.texto}</p>
                <Estrellas n={r?.estrellas ?? 0} />
              </div>
            </Link>
          );
        })}
      </div>
    </Marco>
  );
}
