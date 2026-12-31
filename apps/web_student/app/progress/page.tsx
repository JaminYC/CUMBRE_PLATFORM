import { Avance } from "@/features/infantil/avance";
import { ProgressView } from "@/features/progress/progress-view";
import { requireStudentSession } from "@/lib/server-session";
import { esCampusInfantil } from "@/lib/marca";

export default async function ProgressPage() {
  await requireStudentSession();
  if (await esCampusInfantil()) return <Avance />;
  return <ProgressView />;
}
