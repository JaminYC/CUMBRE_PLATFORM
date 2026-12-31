/** Peru no cambia de hora: siempre UTC-5. */
const LIMA_MS = 5 * 3_600_000;

export function diaEnLima(fecha: Date): string {
  return new Date(fecha.getTime() - LIMA_MS).toISOString().slice(0, 10);
}

/** Lunes a las 00:00 de Lima. */
export function inicioDeSemana(fecha: Date): Date {
  const medianoche = new Date(`${diaEnLima(fecha)}T00:00:00Z`);
  const desdeLunes = (medianoche.getUTCDay() + 6) % 7;
  return new Date(medianoche.getTime() - desdeLunes * 86_400_000 + LIMA_MS);
}

/** Dias seguidos hasta hoy. Si hoy todavia no entro, la cuenta de ayer sigue viva. */
export function diasSeguidos(dias: Set<string>, hoy: string): number {
  let dia = new Date(`${hoy}T00:00:00Z`).getTime();
  const texto = () => new Date(dia).toISOString().slice(0, 10);
  if (!dias.has(texto())) dia -= 86_400_000;
  let n = 0;
  while (dias.has(texto())) {
    n += 1;
    dia -= 86_400_000;
  }
  return n;
}
