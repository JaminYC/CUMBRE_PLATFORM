"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireSession } from "@/hooks/use-require-session";
import { campus } from "./api";
import { JUEGOS, type JuegoId } from "./catalogo";
import { Marco } from "./marco";
import { Cargando, Fallo } from "./piezas";
import s from "./campus.module.css";

const SELLO = "campus-gauss-sello";

/** Lo que guardan los juegos en este aparato. */
function leerGuardado() {
  const g: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith("gauss-")) g[k] = localStorage.getItem(k) ?? "";
  }
  return g;
}

/**
 * Deja en el aparato el avance de quien entro.
 *
 * Una tablet la usan varios ninos: sin esto, el segundo seguiria la partida
 * del primero. El sello dice de quien es lo guardado y cual fue su ultima
 * partida enviada; si coincide con la del servidor, lo de aqui es igual o mas
 * nuevo (por ejemplo, una compra hecha al terminar) y se respeta.
 */
function preparar(alumno: string, ultimaId: string | null, guardado: Record<string, string>) {
  if (localStorage.getItem(SELLO) === `${alumno}:${ultimaId}`) return;
  Object.keys(leerGuardado()).forEach((k) => localStorage.removeItem(k));
  Object.entries(guardado).forEach(([k, v]) => localStorage.setItem(k, v));
  localStorage.setItem(SELLO, `${alumno}:${ultimaId}`);
}

export function Jugar({ id }: { id: JuegoId }) {
  const router = useRouter();
  const { session } = useRequireSession();
  const alumno = session?.userId;
  const juego = JUEGOS.find((j) => j.id === id)!;
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [aviso, setAviso] = useState<"guardada" | "sin_guardar" | null>(null);
  const desde = useRef(0);
  const marco = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!alumno) return;
    let vivo = true;
    let puede = true;
    setFallo(false);
    campus
      .juegos()
      .then((d) => {
        try {
          preparar(alumno, d.ultimaId, d.guardado);
        } catch {
          // Sin almacenamiento se juega igual, desde el principio.
        }
      })
      // Sin conexion se juega con lo guardado aqui, pero solo si es suyo: si es
      // de otro nino, su primera partida pisaria el avance de quien entro.
      .catch(() => {
        puede = (localStorage.getItem(SELLO) ?? "").startsWith(`${alumno}:`);
      })
      .finally(() => {
        if (!vivo) return;
        if (!puede) return setFallo(true);
        desde.current = Date.now();
        setListo(true);
      });
    return () => {
      vivo = false;
    };
  }, [alumno, intento]);

  useEffect(() => {
    if (!alumno) return;
    let borrar = 0;
    async function alMensaje(e: MessageEvent) {
      if (e.origin !== location.origin || e.source !== marco.current?.contentWindow) return;
      if (e.data?.tipo === "gauss:salir") return router.push("/juegos");
      if (e.data?.tipo !== "gauss:partida") return;
      const partida = {
        juego: String(e.data.juego),
        nivel: Number(e.data.nivel),
        estrellas: Number(e.data.estrellas),
        duracionSeg: Math.min(3600, Math.round((Date.now() - desde.current) / 1000)),
        guardado: leerGuardado()
      };
      desde.current = Date.now();
      window.clearTimeout(borrar);
      try {
        const { id: nueva } = await campus.partida(partida).catch(() => campus.partida(partida));
        localStorage.setItem(SELLO, `${alumno}:${nueva}`);
        setAviso("guardada");
      } catch {
        setAviso("sin_guardar");
      }
      borrar = window.setTimeout(() => setAviso(null), 3500);
    }
    window.addEventListener("message", alMensaje);
    return () => {
      window.removeEventListener("message", alMensaje);
      window.clearTimeout(borrar);
    };
  }, [alumno, router]);

  return (
    <Marco sinBarra>
      <div className={s.cabina}>
        <button type="button" className={s.volver} onClick={() => router.push("/juegos")}>
          Salir del juego
        </button>
        {listo ? (
          <iframe ref={marco} src={juego.archivo} title={juego.nombre} allow="autoplay; fullscreen" />
        ) : fallo ? (
          <Fallo reintentar={() => setIntento((n) => n + 1)} />
        ) : (
          <Cargando />
        )}
        <p className={s.avisoPartida} role="status" data-visible={aviso ? true : undefined}>
          {aviso === "sin_guardar" ? "No se pudo guardar. Revisa tu internet." : aviso ? "Partida guardada" : ""}
        </p>
      </div>
    </Marco>
  );
}
