import { Practica } from "@/features/infantil/practica";
import { PracticaWorkspace } from "@/features/practica/practica-workspace";
import { requireStudentSession } from "@/lib/server-session";
import { esCampusInfantil } from "@/lib/marca";

export default async function PracticaPage() {
  await requireStudentSession();
  if (await esCampusInfantil()) return <Practica />;
  return <PracticaWorkspace />;
}
