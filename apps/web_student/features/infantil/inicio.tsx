"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus, cuando } from "./api";
import { GRUPOS } from "./catalogo";
import { Marco } from "./marco";
import { Cargando, Fallo } from "./piezas";
import s from "./campus.module.css";

export function Inicio() {
  const datos = useAsyncResource(campus.inicio, []);
  const d = datos.data;
  if (!d) {
    return <Marco>{datos.error ? <Fallo reintentar={datos.reload} /> : <Cargando />}</Marco>;
  }

  const escena = GRUPOS.find((g) => g.id === d.grupo)?.imagen ?? "/gauss/clase.webp";
  const urgente = d.pendientes[0];
  const nombre = d.nombre.split(" ")[0];

  return (
    <Marco>
      <section className={s.hola} style={{ backgroundImage: `url(${escena})` }}>
        <div>
          <h1>Hola, {nombre}</h1>
          <p>
            {d.diasSeguidos > 1
              ? `Llevas ${d.diasSeguidos} días seguidos.`
              : d.diasSeguidos === 1
                ? "Hoy vamos con todo."
                : "¿Empezamos?"}
          </p>
          {urgente ? (
            <Link className={s.boton} href={`/evaluaciones/${urgente.id}`}>
              {urgente.situacion === "en_curso" ? "Seguir" : "Empezar"}: {urgente.titulo}
            </Link>
          ) : (
            <Link className={s.boton} href="/practica">
              Practicar
            </Link>
          )}
        </div>
      </section>

      {d.aulas.length === 0 ? <CodigoDeAula alEntrar={datos.reload} /> : null}

      <div className={s.dos}>
        <Link href="/juegos" className={s.puerta}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/estacion.webp" alt="" />
          <b>Juegos</b>
        </Link>
        <Link href="/practica" className={s.puerta}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/clase.webp" alt="" />
          <b>Práctica</b>
        </Link>
      </div>

      {d.pendientes.length > 1 ? (
        <section className={s.bloque}>
          <h2>También te toca</h2>
          <ul className={s.lista}>
            {d.pendientes.slice(1).map((e) => (
              <li key={e.id}>
                <Link href={`/evaluaciones/${e.id}`}>
                  <b>{e.titulo}</b>
                  <span>{e.cierraEn ? `Hasta el ${cuando(e.cierraEn)}` : `${e.preguntas} preguntas`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {d.clases.length ? (
        <section className={s.bloque}>
          <h2>Próximas clases</h2>
          <ul className={s.lista}>
            {d.clases.map((c) => (
              <li key={c.id}>
                <b>{c.titulo}</b>
                <span>{cuando(c.fecha)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {d.avisos.length ? (
        <section className={s.bloque}>
          <h2>Avisos</h2>
          <ul className={s.lista}>
            {d.avisos.map((a) => (
              <li key={a.id}>
                <b>{a.titulo}</b>
                <p>{a.texto}</p>
                <span>{cuando(a.fecha, false)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Marco>
  );
}

function CodigoDeAula({ alEntrar }: { alEntrar: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    setError(false);
    try {
      await campus.unirse(codigo.trim().toUpperCase());
      alEntrar();
    } catch {
      setError(true);
      setOcupado(false);
    }
  }

  return (
    <form className={s.codigo} onSubmit={(e) => void entrar(e)}>
      <label htmlFor="codigo">Escribe el código de tu clase</label>
      <div>
        <input id="codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} autoComplete="off" autoCapitalize="characters" maxLength={20} />
        <button type="submit" className={s.boton} disabled={!codigo.trim() || ocupado}>
          Entrar
        </button>
      </div>
      {error ? <p role="alert">Ese código no existe. Pídele a tu profe que lo revise contigo.</p> : null}
    </form>
  );
}
