import { TeacherDashboard } from "@/features/dashboard/teacher-dashboard";
import { MiGrupo } from "@/features/campus/mi-grupo";
import { marcaActual } from "@/lib/marca";
import { requireTeacherSession } from "@/lib/server-session";

export default async function DashboardPage() {
  await requireTeacherSession(["analytics:read"]);
  if ((await marcaActual()).campusAlumno === "infantil") return <MiGrupo />;
  return <TeacherDashboard />;
}
