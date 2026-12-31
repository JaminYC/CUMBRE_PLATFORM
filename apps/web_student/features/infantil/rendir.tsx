"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { campus, type Entrega, type Evaluacion } from "./api";
import { Marco } from "./marco";
import { Cargando, Fallo, VistaPregunta } from "./piezas";
import s from "./campus.module.css";

/** Una tarea que cierra en dos dias no necesita reloj; una que cierra ya, si. */
const RELOJ_DESDE = 3 * 3600;

/**
 * Rendir un examen o una tarea, y revisarlo despues.
 *
 * Cada respuesta se guarda al tocarla: si se apaga el celular, al volver sigue
 * donde estaba. El reloj lo lleva el servidor; el de aqui solo lo muestra.
 */
export function Rendir({ evaluacionId, verEntrega }: { evaluacionId: string; verEntrega?: string }) {
  const [ficha, setFicha] = useState<Evaluacion | null>(null);
  const [entrega, setEntrega] = useState<Entrega | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      if (verEntrega) return setEntrega(await campus.entrega(verEntrega));
      const e = (await campus.evaluaciones()).find((x) => x.id === evaluacionId);
      if (!e) throw new Error("Este examen no está en tu lista.");
      // Lo que ya empezo sigue directo: el tiempo esta corriendo.
      if (e.situacion === "en_curso") return setEntrega(await campus.iniciar(evaluacionId));
      setFicha(e);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [evaluacionId, verEntrega]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function empezar() {
    setError(null);
    try {
      setEntrega(await campus.iniciar(evaluacionId));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (entrega?.entregada) return <Resultado entrega={entrega} />;
  if (entrega) return <EnCurso entrega={entrega} alTerminar={setEntrega} />;
  if (error) return <Marco><Fallo mensaje={error} reintentar={() => void cargar()} /></Marco>;
  if (!ficha) return <Marco><Cargando /></Marco>;

  const puede = ficha.situacion === "pendiente" || ficha.situacion === "puede_repetir";
  return (
    <Marco>
      <article className={s.portadilla}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/gauss/buho.webp" alt="" />
        <div>
          <h1>{ficha.titulo}</h1>
          {ficha.instrucciones ? <p>{ficha.instrucciones}</p> : null}
          <ul>
            <li>{ficha.preguntas === 1 ? "Es 1 pregunta." : `Son ${ficha.preguntas} preguntas.`}</li>
            <li>{ficha.duracionMin ? `Tienes ${ficha.duracionMin} minutos desde que empiezas.` : "No hay reloj. Tómate tu tiempo."}</li>
            <li>Puedes cambiar una respuesta antes de entregar.</li>
            {ficha.intentosMax > 1 ? <li>Te quedan {ficha.intentosMax - ficha.intentosHechos} intentos.</li> : null}
          </ul>
          <div className={s.acciones}>
            {puede ? (
              <button type="button" className={s.boton} onClick={() => void empezar()}>
                Empezar
              </button>
            ) : (
              <p>Ahora no se puede empezar.</p>
            )}
            <Link className={s.botonClaro} href="/evaluaciones">
              Volver
            </Link>
          </div>
        </div>
      </article>
    </Marco>
  );
}

function EnCurso({ entrega, alTerminar }: { entrega: Entrega; alTerminar: (e: Entrega) => void }) {
  const [respuestas, setRespuestas] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(entrega.preguntas.map((p) => [p.id, p.respuesta]))
  );
  const [i, setI] = useState(() => Math.max(0, entrega.preguntas.findIndex((p) => !p.respuesta)));
  const [restan, setRestan] = useState(entrega.segundosRestantes);
  const [confirmar, setConfirmar] = useState(false);
  const [sinRed, setSinRed] = useState(false);
  const [entregando, setEntregando] = useState(false);
  // Lo que aun no llego al servidor. Se reintenta solo, y antes de entregar.
  const porEnviar = useRef(new Map<string, string>());
  const cola = useRef<Promise<void>>(Promise.resolve());

  const vaciar = useCallback(() => {
    cola.current = cola.current.then(async () => {
      for (const [id, letra] of [...porEnviar.current]) {
        try {
          await campus.responder(entrega.id, id, letra);
          if (porEnviar.current.get(id) === letra) porEnviar.current.delete(id);
        } catch {
          break;
        }
      }
      setSinRed(porEnviar.current.size > 0);
    });
    return cola.current;
  }, [entrega.id]);

  const entregar = useCallback(async () => {
    setEntregando(true);
    await vaciar();
    try {
      alTerminar(await campus.entregar(entrega.id));
    } catch {
      setSinRed(true);
      setEntregando(false);
    }
  }, [alTerminar, entrega.id, vaciar]);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (porEnviar.current.size) void vaciar();
    }, 4000);
    return () => window.clearInterval(t);
  }, [vaciar]);

  useEffect(() => {
    if (entrega.segundosRestantes === null) return;
    // Contra una hora fija y no restando de uno en uno: con la pantalla
    // apagada los temporizadores se detienen.
    const fin = Date.now() + entrega.segundosRestantes * 1000;
    let hecho = false;
    const t = window.setInterval(() => {
      const quedan = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      setRestan(quedan);
      if (!quedan && !hecho) {
        hecho = true;
        void entregar();
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [entrega.segundosRestantes, entregar]);

  const p = entrega.preguntas[i]!;
  const vacias = entrega.preguntas.filter((x) => !respuestas[x.id]).length;
  const ultima = i === entrega.preguntas.length - 1;
  const ir = (n: number) => {
    setI(n);
    setConfirmar(false);
    window.scrollTo(0, 0);
  };

  return (
    <Marco sinBarra>
      <div className={s.cabecera}>
        <p>{entrega.titulo}</p>
        {restan !== null && restan <= RELOJ_DESDE ? (
          <span className={s.reloj} data-poco={restan <= 60 || undefined} role="timer">
            {restan > 60 ? `Quedan ${Math.ceil(restan / 60)} min` : `Quedan ${restan} s`}
          </span>
        ) : null}
      </div>
      <nav className={s.puntos} aria-label="Preguntas">
        {entrega.preguntas.map((x, k) => (
          <button
            key={x.id}
            type="button"
            aria-current={k === i ? "step" : undefined}
            data-hecha={respuestas[x.id] ? true : undefined}
            aria-label={`Pregunta ${k + 1}${respuestas[x.id] ? ", respondida" : ""}`}
            onClick={() => ir(k)}
          >
            {k + 1}
          </button>
        ))}
      </nav>
      <VistaPregunta
        pregunta={p}
        marcada={respuestas[p.id] ?? null}
        bloqueada={entregando}
        alElegir={(letra) => {
          setRespuestas((r) => ({ ...r, [p.id]: letra }));
          porEnviar.current.set(p.id, letra);
          void vaciar();
        }}
      />
      {sinRed ? (
        <p className={s.nota} role="alert">
          Sin internet. Sigue respondiendo: lo guardamos apenas vuelva.
        </p>
      ) : null}
      {confirmar ? (
        <section className={s.respuesta} role="alertdialog" aria-label="Entregar">
          <div>
            <h2>{vacias ? (vacias === 1 ? "Te falta 1 pregunta" : `Te faltan ${vacias} preguntas`) : "¿Entregamos?"}</h2>
            <div className={s.acciones}>
              {vacias ? (
                <button type="button" className={s.boton} onClick={() => ir(entrega.preguntas.findIndex((x) => !respuestas[x.id]))}>
                  Responderlas
                </button>
              ) : null}
              <button type="button" className={vacias ? s.botonClaro : s.boton} disabled={entregando} onClick={() => void entregar()}>
                {entregando ? "Entregando" : vacias ? "Entregar así" : "Sí, entregar"}
              </button>
              {vacias ? null : (
                <button type="button" className={s.botonClaro} onClick={() => setConfirmar(false)}>
                  Revisar otra vez
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className={s.pasos}>
          <button type="button" className={s.botonClaro} disabled={i === 0} onClick={() => ir(i - 1)}>
            Anterior
          </button>
          {ultima || !vacias ? (
            <button type="button" className={s.boton} onClick={() => setConfirmar(true)}>
              Entregar
            </button>
          ) : null}
          {ultima ? null : (
            <button type="button" className={vacias ? s.boton : s.botonClaro} onClick={() => ir(i + 1)}>
              Siguiente
            </button>
          )}
        </div>
      )}
    </Marco>
  );
}

function Resultado({ entrega }: { entrega: Entrega }) {
  const n = entrega.aciertos ?? 0;
  const parte = entrega.total ? n / entrega.total : 0;
  return (
    <Marco>
      <section className={s.fiesta}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={parte >= 0.6 ? "/gauss/nina.webp" : "/gauss/buho.webp"} alt="" />
        <h1>
          {n} de {entrega.total}
        </h1>
        <p>{parte === 1 ? "¡Todas correctas!" : parte >= 0.6 ? "¡Buen trabajo!" : "Mira abajo cómo salen. Vas a poder."}</p>
        <div className={s.acciones}>
          {entrega.intentosQuedan > 0 ? (
            <a className={s.boton} href={`/evaluaciones/${entrega.evaluacionId}`}>
              Intentar otra vez
            </a>
          ) : null}
          <Link className={entrega.intentosQuedan > 0 ? s.botonClaro : s.boton} href="/evaluaciones">
            Volver a la lista
          </Link>
        </div>
      </section>
      <ol className={s.revision}>
        {entrega.preguntas.map((p, k) => (
          <li key={p.id} data-bien={p.bien || undefined}>
            <h2>
              {k + 1}. {p.enunciado}
            </h2>
            {p.imagenUrl ? (
              <div className={s.figura}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.imagenUrl} alt="Dibujo de la pregunta" />
              </div>
            ) : null}
            <p>
              {p.respuesta ? (
                <>
                  Respondiste <b>{p.alternativas[p.respuesta]}</b>. {p.bien ? "Correcto." : "No es."}
                </>
              ) : (
                "La dejaste sin responder."
              )}
            </p>
            {!p.bien && p.clave ? (
              <p>
                Era <b>{p.alternativas[p.clave]}</b>. {p.solucion}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </Marco>
  );
}
