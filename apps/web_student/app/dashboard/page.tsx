import { Inicio } from "@/features/infantil/inicio";
import { DashboardOverview } from "@/features/dashboard/dashboard-overview";
import { requireStudentSession } from "@/lib/server-session";
import { esCampusInfantil } from "@/lib/marca";

export default async function DashboardPage() {
  await requireStudentSession();
  if (await esCampusInfantil()) return <Inicio />;
  return <DashboardOverview />;
}
