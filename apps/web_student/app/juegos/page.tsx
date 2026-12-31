import { Juegos } from "@/features/infantil/juegos";
import { requireStudentSession } from "@/lib/server-session";

export default async function JuegosPage() {
  await requireStudentSession();
  return <Juegos />;
}
