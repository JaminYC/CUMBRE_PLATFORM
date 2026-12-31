import { Evaluaciones } from "@/features/infantil/evaluaciones";
import { requireStudentSession } from "@/lib/server-session";

export default async function EvaluacionesPage() {
  await requireStudentSession();
  return <Evaluaciones />;
}
