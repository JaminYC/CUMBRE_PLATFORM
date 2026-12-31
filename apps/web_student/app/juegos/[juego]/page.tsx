import { notFound } from "next/navigation";
import { Jugar } from "@/features/infantil/jugar";
import { JUEGOS } from "@/features/infantil/catalogo";
import { requireStudentSession } from "@/lib/server-session";

export default async function JugarPage({ params }: { params: Promise<{ juego: string }> }) {
  await requireStudentSession();
  const { juego: id } = await params;
  const juego = JUEGOS.find((j) => j.id === id);
  if (!juego) notFound();
  return <Jugar id={juego.id} />;
}
