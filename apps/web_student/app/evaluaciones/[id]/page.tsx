import { Rendir } from "@/features/infantil/rendir";
import { requireStudentSession } from "@/lib/server-session";

export default async function RendirPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ver?: string }>;
}) {
  await requireStudentSession();
  return <Rendir evaluacionId={(await params).id} verEntrega={(await searchParams).ver} />;
}
