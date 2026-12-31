import { notFound } from "next/navigation";
import { CrearEvaluacion } from "@/features/campus/crear-evaluacion";
import { Resultados } from "@/features/campus/resultados";
import { marcaActual } from "@/lib/marca";
import { requireTeacherSession } from "@/lib/server-session";

/** `/exams/nueva` crea; `/exams/<id>` muestra los resultados. */
export default async function EvaluacionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTeacherSession(["assessment:write"]);
  if (!(await marcaActual()).funcionalidades.evaluaciones) notFound();
  const { id } = await params;
  return id === "nueva" ? <CrearEvaluacion /> : <Resultados id={id} />;
}
