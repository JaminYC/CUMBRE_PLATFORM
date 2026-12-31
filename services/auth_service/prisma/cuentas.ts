import "dotenv/config";
import { randomInt, randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { PrismaClient } from "../src/generated/prisma/index.js";
import { hashCredential } from "../src/utils/credentials.js";

/**
 * Cuentas de una institucion, desde la consola.
 *
 *   revisar
 *       Cuantas cuentas hay por institucion y si siguen vivas las de demostracion.
 *   direccion --institucion gauss --correo x@y.pe --nombre "Nombre Apellido"
 *       Crea la primera cuenta de direccion. Las demas se crean desde su panel.
 *   cerrar-demos
 *       Suspende las cuentas de demostracion, que tienen una clave conocida.
 */
const INSTITUCIONES = ["cumbre", "bryce", "gauss"];
const DEMOS = ["student@example.com", "teacher@example.com", "admin@example.com"];

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } }
});

/** Sin 0/O ni 1/l/I: se va a dictar o a copiar a mano. */
function claveNueva() {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  const grupo = () =>
    Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join("");
  return [grupo(), grupo(), grupo()].join("-");
}

async function revisar() {
  const grupos = await prisma.authUser.groupBy({
    by: ["tenant", "primaryRole", "status"],
    _count: true,
    orderBy: [{ tenant: "asc" }, { primaryRole: "asc" }]
  });

  console.log("Cuentas por institución:");
  for (const g of grupos) {
    console.log(`  ${g.tenant.padEnd(10)} ${g.primaryRole.padEnd(14)} ${g.status.padEnd(10)} ${g._count}`);
  }

  const demos = await prisma.authUser.count({
    where: { email: { in: DEMOS }, status: { not: "suspended" } }
  });

  if (demos > 0) {
    console.log("");
    console.log(`AVISO: ${demos} cuenta(s) de demostración activas con clave conocida.`);
    console.log("Para suspenderlas:  ./deploy/gcp/cuentas.sh cerrar-demos");
  }
}

async function crearDireccion(opciones: {
  institucion?: string;
  correo?: string;
  nombre?: string;
}) {
  const institucion = opciones.institucion?.trim().toLowerCase();
  const correo = opciones.correo?.trim().toLowerCase();
  const nombre = opciones.nombre?.trim();

  if (!institucion || !correo || !nombre) {
    throw new Error("Hacen falta --institucion, --correo y --nombre.");
  }

  if (!INSTITUCIONES.includes(institucion)) {
    throw new Error(`Institución desconocida: ${institucion}. Hay: ${INSTITUCIONES.join(", ")}.`);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw new Error("El correo no parece válido.");
  }

  /* No pisa una cuenta que ya existe: podria ser de otra academia. */
  if (await prisma.authUser.findUnique({ where: { email: correo } })) {
    throw new Error("Ese correo ya tiene una cuenta. No se cambió nada.");
  }

  const clave = claveNueva();
  await prisma.authUser.create({
    data: {
      id: randomUUID(),
      tenant: institucion,
      displayName: nombre,
      email: correo,
      primaryRole: "administrator",
      roles: ["administrator"],
      status: "active",
      locale: "es-PE",
      preferredLanguage: "es",
      timezone: "America/Lima",
      credentialHash: hashCredential(clave)
    }
  });

  console.log(`Dirección de ${institucion} creada.`);
  console.log(`  correo: ${correo}`);
  console.log(`  clave:  ${clave}`);
  console.log("Apúntala ahora: no se vuelve a mostrar.");
}

async function cerrarDemos() {
  const cuentas = await prisma.authUser.findMany({
    where: { email: { in: DEMOS } },
    select: { id: true }
  });
  const ids = cuentas.map((c) => c.id);

  await prisma.$transaction([
    prisma.authUser.updateMany({ where: { id: { in: ids } }, data: { status: "suspended" } }),
    prisma.authSession.updateMany({
      where: { userId: { in: ids }, revokedAt: null },
      data: { revokedAt: new Date() }
    })
  ]);
  console.log(`${ids.length} cuenta(s) de demostración suspendidas.`);
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      institucion: { type: "string" },
      correo: { type: "string" },
      nombre: { type: "string" }
    }
  });

  switch (positionals[0]) {
    case "revisar":
      return revisar();
    case "direccion":
      return crearDireccion(values);
    case "cerrar-demos":
      return cerrarDemos();
    default:
      throw new Error("Orden: revisar | direccion | cerrar-demos");
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
