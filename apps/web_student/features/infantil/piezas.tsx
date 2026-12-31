"use client";

import { useEffect, useState } from "react";
import type { Pregunta } from "./api";
import s from "./campus.module.css";

export function Cargando() {
  // Una espera corta con aviso se ve como un parpadeo.
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), 250);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className={s.cargando} role="status">
      {visible ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/abeja.webp" alt="" />
          Cargando
        </>
      ) : null}
    </div>
  );
}

export function Fallo({ mensaje, reintentar }: { mensaje?: string; reintentar?: () => void }) {
  return (
    <div className={s.fallo} role="alert">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/gauss/perro.webp" alt="" />
      <h2>No pudimos cargar esto</h2>
      <p>{mensaje ?? "Revisa tu internet y prueba otra vez."}</p>
      {reintentar ? (
        <button type="button" className={s.boton} onClick={reintentar}>
          Probar otra vez
        </button>
      ) : null}
    </div>
  );
}

export function Estrellas({ n, de = 3 }: { n: number; de?: number }) {
  return (
    <span className={s.estrellas} role="img" aria-label={`${n} de ${de} estrellas`}>
      {Array.from({ length: de }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" data-llena={i < n || undefined} aria-hidden="true">
          <path d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.600L12 17.500l-5.9 3.2 1.2-6.600L2.5 9.500l6.6-.9L12 2.500Z" />
        </svg>
      ))}
    </span>
  );
}

/** La racha como panal: tres celdas que se llenan de miel. */
export function Racha({ n }: { n: number }) {
  const llenas = Math.min(n, 3);
  return (
    <span className={s.racha} role="img" aria-label={`${llenas} de 3 seguidas`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 40 44" data-llena={i < llenas || undefined} aria-hidden="true">
          <path d="M20 3 36 12.500v19L20 41 4 31.500v-19L20 3Z" />
        </svg>
      ))}
    </span>
  );
}

/** Pone en palabras lo que una voz leeria mal. */
function hablado(t: string) {
  return t
    .replace(/S\/ (\d+)\.(\d\d)/g, (_, a, b) => `${a} soles${b === "00" ? "" : ` con ${Number(b)}`}`)
    .replace(/S\/ (\d+)/g, "$1 soles")
    .replace(/(\d+)\/(\d+)/g, "$1 sobre $2")
    .replace(/×/g, "por")
    .replace(/−/g, "menos")
    .replace(/ m²/g, " metros cuadrados")
    .replace(/(\d) m\b/g, "$1 metros")
    .replace(/ %/g, " por ciento");
}

export function leer(...partes: string[]) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const voz = new SpeechSynthesisUtterance(partes.map(hablado).join(". "));
  voz.lang = "es-PE";
  voz.rate = 0.9;
  speechSynthesis.speak(voz);
}

export function VistaPregunta({
  pregunta,
  marcada,
  clave,
  bloqueada = false,
  alElegir
}: {
  pregunta: Pregunta;
  marcada: string | null;
  /** Solo cuando ya se puede mostrar la correcta. */
  clave?: string;
  bloqueada?: boolean;
  alElegir: (letra: string) => void;
}) {
  const opciones = Object.entries(pregunta.alternativas).sort(([a], [b]) => a.localeCompare(b));
  // Las opciones cortas van en cuadricula; una frase necesita la fila entera.
  const cortas = opciones.every(([, t]) => t.length <= 12);
  useEffect(() => () => window.speechSynthesis?.cancel(), [pregunta.id]);

  return (
    <div className={s.pregunta}>
      <div className={s.enunciado}>
        <h2>{pregunta.enunciado}</h2>
        <button
          type="button"
          className={s.oir}
          aria-label="Escuchar la pregunta"
          onClick={() => leer(pregunta.enunciado, ...opciones.map(([, t]) => t))}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500H4ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />
          </svg>
        </button>
      </div>
      {pregunta.imagenUrl ? (
        <div className={s.figura}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pregunta.imagenUrl} alt="Dibujo de la pregunta" draggable={false} />
        </div>
      ) : null}
      <div className={s.opciones} data-cortas={cortas || undefined} data-n={opciones.length}>
        {opciones.map(([letra, t]) => (
          <button
            key={letra}
            type="button"
            disabled={bloqueada}
            aria-pressed={marcada === letra}
            data-estado={
              clave ? (letra === clave ? "bien" : letra === marcada ? "mal" : undefined) : marcada === letra ? "marcada" : undefined
            }
            onClick={() => alElegir(letra)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
