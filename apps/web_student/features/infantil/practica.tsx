"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus, type Curso, type EstadoTema, type Evaluada, type Servida } from "./api";
import { GRUPOS } from "./catalogo";
import { Marco } from "./marco";
import { Cargando, Fallo, Racha, VistaPregunta } from "./piezas";
import s from "./campus.module.css";

const ESTADO: Record<EstadoTema, string> = {
  nuevo: "",
  en_camino: "En camino",
  logrado: "Logrado",
  dominado: "Dominado"
};

type Eleccion = { curso: Curso; tema?: { id: string; nombre: string } };

export function Practica() {
  const datos = useAsyncResource(campus.avance, []);
  const [grupo, setGrupo] = useState<string | null>(null);
  const [eleccion, setEleccion] = useState<Eleccion | null>(null);
  const d = datos.data;

  if (eleccion) {
    return (
      <Preguntas
        {...eleccion}
        alSalir={() => {
          setEleccion(null);
          datos.reload();
        }}
      />
    );
  }
  if (!d) {
    return <Marco>{datos.error ? <Fallo reintentar={datos.reload} /> : <Cargando />}</Marco>;
  }

  const actual = grupo ?? d.grupo ?? d.cursos[0]?.grupo;
  const curso = d.cursos.find((c) => c.grupo === actual);
  const siguiente = curso?.temas.find((t) => t.estado === "nuevo" || t.estado === "en_camino");

  return (
    <Marco>
      <h1 className={s.titulo}>Práctica</h1>
      <div className={s.grupos} role="group" aria-label="Grupo">
        {GRUPOS.filter((g) => d.cursos.some((c) => c.grupo === g.id)).map((g) => (
          <button key={g.id} type="button" aria-pressed={g.id === actual} onClick={() => setGrupo(g.id)}>
            <b>{g.id}</b>
            <span>{g.edad}</span>
          </button>
        ))}
      </div>
      {curso ? (
        <>
          <button
            type="button"
            className={s.seguir}
            style={{ backgroundImage: `url(${GRUPOS.find((g) => g.id === actual)?.imagen})` }}
            onClick={() => setEleccion(siguiente ? { curso } : { curso, tema: curso.temas.at(-1) })}
          >
            <span>
              <small>{siguiente ? "Te toca" : "Terminaste todos los temas"}</small>
              <b>{siguiente ? siguiente.nombre : "Repasar"}</b>
            </span>
            <i className={s.boton}>Empezar</i>
          </button>
          <ol className={s.camino}>
            {curso.temas.map((t) => (
              <li key={t.id} data-estado={t.estado}>
                <button type="button" onClick={() => setEleccion({ curso, tema: t })}>
                  <svg viewBox="0 0 40 44" aria-hidden="true">
                    <path d="M20 3 36 12.500v19L20 41 4 31.500v-19L20 3Z" />
                  </svg>
                  <span>
                    <b>{t.nombre}</b>
                    {ESTADO[t.estado] ? <small>{ESTADO[t.estado]}</small> : null}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className={s.vacio}>Todavía no hay preguntas para practicar.</p>
      )}
    </Marco>
  );
}

function Preguntas({ curso, tema, alSalir }: Eleccion & { alSalir: () => void }) {
  const [servida, setServida] = useState<Servida | null>(null);
  const [marcada, setMarcada] = useState<string | null>(null);
  const [evaluada, setEvaluada] = useState<Evaluada | null>(null);
  const [error, setError] = useState(false);
  const inicio = useRef(0);
  const enviando = useRef(false);

  const traer = useCallback(async () => {
    setError(false);
    setServida(null);
    setMarcada(null);
    setEvaluada(null);
    try {
      setServida(await campus.siguiente(curso.id, tema?.id));
      inicio.current = Date.now();
      window.scrollTo(0, 0);
    } catch {
      setError(true);
    }
  }, [curso.id, tema?.id]);

  useEffect(() => {
    void traer();
  }, [traer]);

  async function responder(letra: string) {
    if (!servida?.pregunta || evaluada || enviando.current) return;
    enviando.current = true;
    setMarcada(letra);
    try {
      setEvaluada(
        await campus.practicar(servida.pregunta.id, letra, Date.now() - inicio.current, tema ? "foco" : "secuencial")
      );
    } catch {
      // La marca se quita: asi se ve que no llego y puede tocar otra vez.
      setMarcada(null);
      setError(true);
    } finally {
      enviando.current = false;
    }
  }

  const bien = evaluada?.resultado === "correcta";
  const racha = evaluada?.progreso.rachaActual ?? servida?.progreso?.rachaActual ?? 0;

  return (
    <Marco>
      <div className={s.cabecera}>
        <button type="button" className={s.volver} onClick={alSalir}>
          Temas
        </button>
        <p>{servida?.tema?.nombre ?? tema?.nombre ?? curso.nombre}</p>
        <Racha n={racha} />
      </div>

      {error && !servida ? <Fallo reintentar={() => void traer()} /> : null}
      {!servida && !error ? <Cargando /> : null}
      {servida && !servida.pregunta ? (
        <div className={s.fiesta}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gauss/buho.webp" alt="" />
          <h2>{servida.estado === "asignatura_completa" ? "Terminaste todos los temas" : "Este tema aún no tiene preguntas"}</h2>
          <button type="button" className={s.boton} onClick={alSalir}>
            Ver temas
          </button>
        </div>
      ) : null}

      {servida?.pregunta ? (
        <>
          <VistaPregunta
            pregunta={servida.pregunta}
            marcada={marcada}
            clave={evaluada?.claveCorrecta}
            bloqueada={Boolean(marcada)}
            alElegir={(l) => void responder(l)}
          />
          {error ? (
            <p className={s.nota} role="alert">
              No se envió. Revisa tu internet y toca otra vez.
            </p>
          ) : null}
          {evaluada ? (
            <section className={s.respuesta} data-bien={bien || undefined} aria-live="polite">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={evaluada.evento === "tema_superado" ? "/gauss/nina.webp" : bien ? "/gauss/gata.webp" : "/gauss/buho.webp"} alt="" />
              <div>
                <h2>
                  {evaluada.evento === "tema_superado"
                    ? `¡Lograste ${servida.tema?.nombre}!`
                    : bien
                      ? "¡Muy bien!"
                      : evaluada.evento === "atasco"
                        ? "Este tema está difícil"
                        : "Casi. Mira cómo sale"}
                </h2>
                {!bien && evaluada.solucion ? <p>{evaluada.solucion}</p> : null}
                {evaluada.evento === "atasco" ? <p>Pídele a tu profe o a alguien en casa que lo vea contigo.</p> : null}
                <div className={s.acciones}>
                  <button type="button" className={s.boton} autoFocus onClick={() => void traer()}>
                    {evaluada.evento === "tema_superado" && !tema ? "Siguiente tema" : "Siguiente"}
                  </button>
                  {evaluada.evento !== "ninguno" ? (
                    <button type="button" className={s.botonClaro} onClick={alSalir}>
                      Elegir otro tema
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </Marco>
  );
}
