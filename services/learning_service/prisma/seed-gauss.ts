/**
 * Siembra el banco de matematica para ninos de la Academia Gauss.
 *
 * Se puede correr las veces que haga falta: los ids salen del contenido, asi
 * que no duplica, y el avance de los alumnos sigue apuntando a sus temas. Una
 * pregunta que deja de estar en el banco se apaga, no se borra: hay intentos
 * que la nombran.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/index.js";
import { CURSOS, armarTema } from "./gauss/banco.js";

const prisma = new PrismaClient();
const FUENTE = "Academia Gauss";
const POR_TEMA = 20;
const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

function uuidDe(clave: string): string {
  const h = createHash("sha1").update(`gauss:${clave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function main() {
  let total = 0;
  for (const [i, curso] of CURSOS.entries()) {
    const asignaturaId = uuidDe(`curso:${curso.grupo}`);
    // Orden alto: si algun dia una institucion usa los dos bancos, van al final.
    const datos = { eje: curso.grupo, nombre: curso.nombre, orden: 1000 + i, instituciones: ["gauss"] };
    await prisma.asignaturaRecord.upsert({
      where: { id: asignaturaId },
      update: datos,
      create: { id: asignaturaId, ...datos }
    });

    for (const [k, tema] of curso.temas.entries()) {
      const temaId = uuidDe(`tema:${curso.grupo}:${tema.nombre}`);
      const deTema = { asignaturaId, romano: ROMANOS[k]!, nombre: tema.nombre, orden: k + 1 };
      const preguntas = armarTema(curso, tema, POR_TEMA).map((p) => ({
        id: uuidDe(`pregunta:${temaId}:${p.huella}`),
        temaId,
        enunciado: p.enunciado,
        alternativas: p.alternativas,
        claveCorrecta: p.clave,
        solucion: p.solucion,
        imagenUrl: p.imagenUrl,
        fuente: FUENTE
      }));
      const ids = preguntas.map((p) => p.id);
      await prisma.$transaction([
        prisma.temaRecord.upsert({ where: { id: temaId }, update: deTema, create: { id: temaId, ...deTema } }),
        prisma.preguntaRecord.updateMany({
          where: { temaId, fuente: FUENTE, id: { notIn: ids } },
          data: { activa: false }
        }),
        prisma.preguntaRecord.createMany({ data: preguntas, skipDuplicates: true })
      ]);
      total += preguntas.length;
      console.log(`  ${curso.grupo} / ${tema.nombre}: ${preguntas.length}`);
    }
  }
  console.log(`Sembrado: ${total} preguntas.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
