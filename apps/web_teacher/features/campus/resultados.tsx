"use client";

import { AppShell } from "@/components/app-shell";
import { ErrorPanel, LoadingPanel } from "@/components/ui";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { campus } from "./api";
import s from "./campus.module.css";

const ESTADO = { entregada: "Entregó", en_curso: "Lo está haciendo", sin_empezar: "No empezó" };

export function Resultados({ id }: { id: string }) {
  const datos = useAsyncResource(() => campus.resultados(id), [id]);
  const d = datos.data;
  const migas = [{ label: "Exámenes y tareas", href: "/exams" }, { label: "Resultados" }];
  if (!d) {
    return (
      <AppShell title="Resultados" breadcrumbs={migas}>
        {datos.error ? <ErrorPanel message={datos.error} onRetry={datos.reload} /> : <LoadingPanel message="Cargando resultados" />}
      </AppShell>
    );
  }

  return (
    <AppShell
      title={d.titulo}
      breadcrumbs={migas}
      headerActions={
        <button type="button" className="button button--ghost" onClick={datos.reload}>
          Actualizar
        </button>
      }
    >
      <div className={s.marcoTabla}>
        <table className={s.tabla}>
          <thead>
            <tr>
              <th>Alumno</th>
              <th>Estado</th>
              <th className={s.num}>Aciertos</th>
              <th className={s.num}>Nota</th>
              <th className={s.num}>Minutos</th>
              <th className={s.num}>Intentos</th>
            </tr>
          </thead>
          <tbody>
            {d.alumnos.map((a) => (
              <tr key={a.id}>
                <th scope="row">{a.nombre}</th>
                <td>{ESTADO[a.estado]}</td>
                <td data-t="Aciertos" className={s.num}>{a.aciertos === null ? "" : `${a.aciertos} de ${a.total}`}</td>
                <td data-t="Nota" className={s.num}>{a.nota ?? ""}</td>
                <td data-t="Minutos" className={s.num}>{a.minutos ?? ""}</td>
                <td data-t="Intentos" className={s.num}>{a.intentos || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className={s.seccion}>
        <h3>Pregunta por pregunta</h3>
        <p className={s.pie}>Del primer intento. Cada opción equivocada es un error típico.</p>
        <ol className={s.preguntas}>
          {d.preguntas.map((p) => (
            <li key={p.id}>
              {p.imagenUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.imagenUrl} alt="" />
              ) : null}
              <div>
                <p>{p.enunciado}</p>
                <ul className={s.marcas}>
                  {Object.entries(p.alternativas).map(([letra, texto]) => (
                    <li key={letra} data-clave={letra === p.clave || undefined}>
                      <span>{texto}</span>
                      <i style={{ width: `${p.respondieron ? ((p.marcas[letra] ?? 0) / p.respondieron) * 100 : 0}%` }} />
                      <b>{p.marcas[letra] ?? 0}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </AppShell>
  );
}
