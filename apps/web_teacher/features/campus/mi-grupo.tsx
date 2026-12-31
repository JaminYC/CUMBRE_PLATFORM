"use client";

import { Fragment, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorPanel, LoadingPanel } from "@/components/ui";
import { fetchTeacherClassrooms } from "@/services/client/teacher-api";
import { campus, fecha, type AlumnoDelGrupo, type Asistencia, type AvanceDelAula } from "./api";
import s from "./campus.module.css";

const ASISTENCIA: { id: Asistencia; nombre: string }[] = [
  { id: "presente", nombre: "Vino" },
  { id: "tarde", nombre: "Tarde" },
  { id: "falta", nombre: "Faltó" }
];

export function MiGrupo() {
  const [aulas, setAulas] = useState<{ id: string; nombre: string }[] | null>(null);
  const [aulaId, setAulaId] = useState<string | null>(null);
  const [datos, setDatos] = useState<AvanceDelAula | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    fetchTeacherClassrooms()
      .then((r) => {
        const lista = r.items.map((i) => ({ id: i.classroom.id, nombre: i.classroom.name }));
        setAulas(lista);
        setAulaId((a) => a ?? lista[0]?.id ?? null);
      })
      .catch((e: Error) => setError(e.message));
  }, [vuelta]);

  useEffect(() => {
    if (!aulaId) return;
    let vivo = true;
    campus
      .avance(aulaId)
      .then((d) => vivo && setDatos(d))
      .catch((e: Error) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [aulaId, vuelta]);

  async function marcar(alumno: AlumnoDelGrupo, estado: Asistencia) {
    if (!aulaId) return;
    const nuevo = alumno.asistenciaHoy === estado ? null : estado;
    const poner = (valor: Asistencia | null) =>
      setDatos(
        (d) => d && { ...d, alumnos: d.alumnos.map((a) => (a.id === alumno.id ? { ...a, asistenciaHoy: valor } : a)) }
      );
    poner(nuevo);
    setAviso(null);
    try {
      await campus.asistencia(aulaId, alumno.id, nuevo);
    } catch {
      poner(alumno.asistenciaHoy);
      setAviso(`No se guardó la asistencia de ${alumno.nombre}. Prueba otra vez.`);
    }
  }

  const recargar = () => {
    setError(null);
    setVuelta((v) => v + 1);
  };

  if (error) {
    return (
      <AppShell title="Mi grupo">
        <ErrorPanel message={error} onRetry={recargar} />
      </AppShell>
    );
  }
  if (aulas && !aulas.length) {
    return (
      <AppShell title="Mi grupo">
        <EmptyState title="Todavía no tienes un aula" description="Crea una y agrega a tus alumnos para ver aquí cómo van." />
        <Link className="button" href="/classrooms">
          Crear aula
        </Link>
      </AppShell>
    );
  }
  if (!datos || datos.aula.id !== aulaId) {
    return (
      <AppShell title="Mi grupo">
        <LoadingPanel message="Cargando tu grupo" />
      </AppShell>
    );
  }

  return (
    <AppShell
      title={datos.aula.nombre}
      description="Lo de esta semana, desde el lunes."
      headerActions={
        aulas && aulas.length > 1 ? (
          <label className="field">
            <span>Aula</span>
            <select value={aulaId ?? ""} onChange={(e) => setAulaId(e.target.value)}>
              {aulas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : null
      }
    >
      {aviso ? (
        <p className={s.error} role="alert">
          {aviso}
        </p>
      ) : null}
      {datos.alumnos.length ? (
        <div className={s.marcoTabla}>
          <table className={s.tabla}>
            <thead>
              <tr>
                <th>Alumno</th>
                <th>Hoy</th>
                <th className={s.num}>Días</th>
                <th className={s.num}>Minutos</th>
                <th className={s.num}>Aciertos</th>
                <th>Necesita ayuda en</th>
                <th>Padres</th>
              </tr>
            </thead>
            <tbody>
              {datos.alumnos.map((a) => (
                <Fragment key={a.id}>
                  <tr>
                    <th scope="row">
                      {a.nombre}
                      {a.pendientes.length ? <small>Le falta: {a.pendientes.join(", ")}</small> : null}
                    </th>
                    <td>
                      <span className={s.asistencia} role="group" aria-label={`Asistencia de ${a.nombre}`}>
                        {ASISTENCIA.map((x) => (
                          <button
                            key={x.id}
                            type="button"
                            data-tipo={x.id}
                            aria-pressed={a.asistenciaHoy === x.id}
                            onClick={() => void marcar(a, x.id)}
                          >
                            {x.nombre}
                          </button>
                        ))}
                      </span>
                    </td>
                    <td data-t="Días" className={s.num}>{a.semana.dias}</td>
                    <td data-t="Minutos" className={s.num}>{a.semana.minutos}</td>
                    <td data-t="Aciertos" className={s.num}>{a.semana.preguntas ? `${a.semana.aciertos} de ${a.semana.preguntas}` : "0"}</td>
                    <td data-t="Necesita ayuda en">{a.leCuesta.join(", ")}</td>
                    <td>
                      <button
                        type="button"
                        className={s.enlace}
                        aria-expanded={abierto === a.id}
                        onClick={() => setAbierto(abierto === a.id ? null : a.id)}
                      >
                        {abierto === a.id ? "Cerrar" : "Mensaje"}
                      </button>
                    </td>
                  </tr>
                  {abierto === a.id ? (
                    <tr>
                      <td colSpan={7}>
                        <Mensaje alumno={a} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="Esta aula no tiene alumnos" description="Agrégalos desde Aulas." />
      )}

      <Avisos datos={datos} alCambiar={recargar} />
    </AppShell>
  );
}

/** Resumen para la familia. Se puede editar antes de enviarlo. */
function mensajePara(a: AlumnoDelGrupo) {
  const nombre = a.nombre.split(" ")[0];
  const { dias, minutos, preguntas, aciertos, partidas } = a.semana;
  const lineas = [`Hola. Así le fue a ${nombre} esta semana en Academia Gauss:`];
  if (a.asistenciaSemana.clases) {
    lineas.push(`Vino a ${a.asistenciaSemana.vino} de ${a.asistenciaSemana.clases} ${a.asistenciaSemana.clases === 1 ? "clase" : "clases"}.`);
  }
  if (dias) {
    lineas.push(
      `Entró al campus ${dias} ${dias === 1 ? "día" : "días"}${minutos ? `, ${minutos} ${minutos === 1 ? "minuto" : "minutos"} en total` : ""}.` +
        (preguntas ? ` Acertó ${aciertos} de ${preguntas} preguntas.` : "") +
        (partidas ? ` Terminó ${partidas} ${partidas === 1 ? "partida" : "partidas"}.` : "")
    );
  } else {
    lineas.push("No entró al campus esta semana.");
  }
  if (a.logradosSemana.length) lineas.push(`Ya domina: ${a.logradosSemana.join(", ")}.`);
  for (const n of a.notas) lineas.push(`${n.titulo}: ${n.aciertos} de ${n.total}.`);
  if (a.leCuesta.length) lineas.push(`Le está costando: ${a.leCuesta.join(", ")}. En casa ayuda practicarlo 10 minutos.`);
  if (a.pendientes.length) lineas.push(`Tiene pendiente: ${a.pendientes.join(", ")}.`);
  return lineas.join("\n");
}

function Mensaje({ alumno }: { alumno: AlumnoDelGrupo }) {
  const [texto, setTexto] = useState(() => mensajePara(alumno));
  const [copiado, setCopiado] = useState(false);
  return (
    <div className={s.mensaje}>
      <label className="field">
        <span>Mensaje para la familia de {alumno.nombre}</span>
        <textarea rows={7} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <div className={s.fila}>
        <a className="button" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
          Enviar por WhatsApp
        </a>
        <button
          type="button"
          className="button button--ghost"
          onClick={() =>
            void navigator.clipboard.writeText(texto).then(() => {
              setCopiado(true);
              window.setTimeout(() => setCopiado(false), 2000);
            })
          }
        >
          {copiado ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

function Avisos({ datos, alCambiar }: { datos: AvanceDelAula; alCambiar: () => void }) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function publicar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await campus.avisar(datos.aula.id, titulo, texto);
      setTitulo("");
      setTexto("");
      alCambiar();
    } catch (x) {
      setError((x as Error).message);
    }
  }

  return (
    <section className={s.seccion}>
      <h3>Avisos</h3>
      <form className={s.aviso} onSubmit={(e) => void publicar(e)}>
        <label className="field">
          <span>Título</span>
          <input value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label className="field">
          <span>Mensaje para los alumnos</span>
          <textarea rows={3} value={texto} maxLength={1000} onChange={(e) => setTexto(e.target.value)} />
        </label>
        {error ? (
          <p className={s.error} role="alert">
            {error}
          </p>
        ) : null}
        <button className="button" type="submit" disabled={!titulo.trim() || !texto.trim()}>
          Publicar aviso
        </button>
      </form>
      {datos.avisos.length ? (
        <ul className={s.avisos}>
          {datos.avisos.map((a) => (
            <li key={a.id}>
              <div>
                <b>{a.titulo}</b>
                <p>{a.texto}</p>
                <small>{fecha(a.fecha)}</small>
              </div>
              <button type="button" className={s.enlace} onClick={() => void campus.borrarAviso(a.id).then(alCambiar, (x: Error) => setError(x.message))}>
                Borrar
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
