"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorPanel, LoadingPanel } from "@/components/ui";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { fetchTeacherClassrooms } from "@/services/client/teacher-api";
import { campus, type Pregunta } from "./api";
import s from "./campus.module.css";

type Elegida = Pregunta & { temaId: string };

export function CrearEvaluacion() {
  const router = useRouter();
  const datos = useAsyncResource(async () => {
    const [aulas, banco] = await Promise.all([fetchTeacherClassrooms(), campus.banco()]);
    return { aulas: aulas.items.map((i) => i.classroom), banco };
  }, []);
  const [f, setF] = useState({
    classroomId: "",
    tipo: "examen",
    titulo: "",
    instrucciones: "",
    abreEn: "",
    cierraEn: "",
    duracionMin: "20",
    intentosMax: "1"
  });
  const [curso, setCurso] = useState("");
  const [tema, setTema] = useState("");
  const [cantidad, setCantidad] = useState("5");
  const [preguntas, setPreguntas] = useState<Elegida[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const migas = [{ label: "Exámenes y tareas", href: "/exams" }, { label: "Crear" }];
  if (!datos.data) {
    return (
      <AppShell title="Crear" breadcrumbs={migas}>
        {datos.error ? <ErrorPanel message={datos.error} onRetry={datos.reload} /> : <LoadingPanel message="Cargando el banco de preguntas" />}
      </AppShell>
    );
  }
  const { aulas, banco } = datos.data;
  const aulaId = f.classroomId || aulas[0]?.id || "";
  // Al elegir el aula, el banco se abre en su grupo.
  const deSuGrupo = banco.find((c) => aulas.find((a) => a.id === aulaId)?.gradeLevel.includes(c.grupo));
  const elegido = banco.find((c) => c.id === curso) ?? deSuGrupo ?? banco[0];
  const temaId = elegido?.temas.some((t) => t.id === tema) ? tema : (elegido?.temas[0]?.id ?? "");
  const poner = (campo: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [campo]: e.target.value }));

  async function intentar(accion: () => Promise<void>) {
    setError(null);
    setOcupado(true);
    try {
      await accion();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const agregar = () =>
    intentar(async () => {
      const nuevas = await campus.sortear(temaId, Number(cantidad), preguntas.map((p) => p.id));
      if (!nuevas.length) throw new Error("Ya usaste todas las preguntas de este tema.");
      setPreguntas((x) => [...x, ...nuevas.map((p) => ({ ...p, temaId }))]);
    });

  const cambiar = (p: Elegida) =>
    intentar(async () => {
      const [otra] = await campus.sortear(p.temaId, 1, preguntas.map((x) => x.id));
      if (!otra) throw new Error("No quedan más preguntas de ese tema.");
      setPreguntas((x) => x.map((y) => (y.id === p.id ? { ...otra, temaId: p.temaId } : y)));
    });

  const guardar = (publicar: boolean) =>
    intentar(async () => {
      const iso = (v: string) => (v ? new Date(v).toISOString() : undefined);
      const { id } = await campus.crear({
        classroomId: aulaId,
        tipo: f.tipo,
        titulo: f.titulo,
        instrucciones: f.instrucciones.trim() || undefined,
        abreEn: iso(f.abreEn),
        cierraEn: iso(f.cierraEn),
        duracionMin: f.tipo === "examen" && f.duracionMin ? Number(f.duracionMin) : undefined,
        intentosMax: Number(f.intentosMax),
        preguntaIds: preguntas.map((p) => p.id)
      });
      if (publicar) await campus.estado(id, "publicada");
      router.push("/exams");
    });

  if (!aulas.length) {
    return (
      <AppShell title="Crear" breadcrumbs={migas}>
        <EmptyState title="Primero necesitas un aula" description="Créala en Aulas y agrega a tus alumnos." />
      </AppShell>
    );
  }

  const listo = f.titulo.trim() && preguntas.length > 0 && !ocupado;

  return (
    <AppShell title="Crear examen o tarea" breadcrumbs={migas}>
      <div className={s.crear}>
        <section className={s.panel}>
          <div className={s.tipo} role="group" aria-label="Tipo">
            {(["examen", "tarea"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={f.tipo === t}
                onClick={() => setF((x) => ({ ...x, tipo: t, intentosMax: t === "examen" ? "1" : "3" }))}
              >
                <b>{t === "examen" ? "Examen" : "Tarea"}</b>
                <span>{t === "examen" ? "Con tiempo, un intento" : "Sin reloj, varios intentos"}</span>
              </button>
            ))}
          </div>
          <label className="field">
            <span>Aula</span>
            <select value={aulaId} onChange={poner("classroomId")}>
              {aulas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Título</span>
            <input value={f.titulo} maxLength={120} onChange={poner("titulo")} />
          </label>
          <label className="field">
            <span>Indicaciones (opcional)</span>
            <textarea rows={2} value={f.instrucciones} maxLength={600} onChange={poner("instrucciones")} />
          </label>
          <div className={s.par}>
            {f.tipo === "examen" ? (
              <label className="field">
                <span>Minutos (vacío = sin límite)</span>
                <input type="number" min={1} max={240} value={f.duracionMin} onChange={poner("duracionMin")} />
              </label>
            ) : null}
            <label className="field">
              <span>Intentos</span>
              <input type="number" min={1} max={10} value={f.intentosMax} onChange={poner("intentosMax")} />
            </label>
            <label className="field">
              <span>Se abre (opcional)</span>
              <input type="datetime-local" value={f.abreEn} onChange={poner("abreEn")} />
            </label>
            <label className="field">
              <span>Se cierra (opcional)</span>
              <input type="datetime-local" value={f.cierraEn} onChange={poner("cierraEn")} />
            </label>
          </div>
        </section>

        <section className={s.panel}>
          <h3>{preguntas.length ? `${preguntas.length} ${preguntas.length === 1 ? "pregunta" : "preguntas"}` : "Preguntas"}</h3>
          <div className={s.sorteo}>
            <label className="field">
              <span>Grupo</span>
              <select value={elegido?.id ?? ""} onChange={(e) => setCurso(e.target.value)}>
                {banco.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.grupo}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Tema</span>
              <select value={temaId} onChange={(e) => setTema(e.target.value)}>
                {elegido?.temas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cuántas</span>
              <input type="number" min={1} max={20} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </label>
            <button type="button" className="button button--ghost" disabled={ocupado || !temaId} onClick={() => void agregar()}>
              Agregar
            </button>
          </div>
          <ol className={s.preguntas}>
            {preguntas.map((p) => (
              <li key={p.id}>
                {p.imagenUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imagenUrl} alt="" />
                ) : null}
                <div>
                  <p>{p.enunciado}</p>
                  <small>Respuesta: {p.alternativas[p.clave]}</small>
                </div>
                <span className={s.fila}>
                  <button type="button" className={s.enlace} disabled={ocupado} onClick={() => void cambiar(p)}>
                    Cambiar
                  </button>
                  <button type="button" className={s.enlace} onClick={() => setPreguntas((x) => x.filter((y) => y.id !== p.id))}>
                    Quitar
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {error ? (
        <p className={s.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={s.fila}>
        <button type="button" className="button" disabled={!listo} onClick={() => void guardar(true)}>
          Publicar
        </button>
        <button type="button" className="button button--ghost" disabled={!listo} onClick={() => void guardar(false)}>
          Guardar borrador
        </button>
      </div>
    </AppShell>
  );
}
