import { Evaluaciones } from "@/features/campus/evaluaciones";
import { TeacherExamsWorkspace } from "@/features/exams/teacher-exams-workspace";
import { marcaActual } from "@/lib/marca";
import { requireTeacherSession } from "@/lib/server-session";

export default async function ExamsPage() {
  await requireTeacherSession(["assessment:write"]);
  if ((await marcaActual()).funcionalidades.evaluaciones) return <Evaluaciones />;
  return <TeacherExamsWorkspace />;
}
