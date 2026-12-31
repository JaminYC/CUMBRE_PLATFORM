import type { Marca } from "./types";

/**
 * Las instituciones que atiende la plataforma.
 *
 * Sumar una academia o un colegio se hace aquí: una entrada, sus colores y
 * sus logos. No se copian aplicaciones, no se crean proyectos nuevos en
 * Vercel, no se levanta otro servidor. Un solo despliegue las sirve a todas.
 */

/** CUMBRE, la marca propia. Es la que se usa cuando el dominio no coincide. */
export const CUMBRE: Marca = {
  id: "cumbre",
  nombre: "CUMBRE",
  nombreCorto: "CUMBRE",
  descripcion:
    "Plataforma de aprendizaje con rutas de estudio, seguimiento y aulas.",
  logo: {
    // Ruta unica en todas las aplicaciones: `public/brand/`. Antes cada app
    // guardaba sus logos donde caia, y una ruta que existia en una faltaba
    // en otra.
    principal: "/brand/cumbre.png",
    marca: "/brand/cumbre.png"
  },
  portal: {
    produccion: "https://cumbre.teamvastoria.com",
    local: "http://localhost:3005"
  },
  tokens: {
    paper: "#f6f0e4",
    paperStrong: "#fffaf1",
    ink: "#22323b",
    inkMuted: "#5a6c75",
    mint: "#c9ebe5",
    mintStrong: "#0d7a71",
    sun: "#f2c88e",
    sand: "#ead8bf",
    error: "#b24f4f",
    border: "rgba(34, 50, 59, 0.12)",
    shadow: "0 24px 60px rgba(34, 50, 59, 0.1)",
    paperTop: "#fcf8f0",
    mintAlt: "#18a68f",
    accent: "#f2c88e",
    accentText: "#a37020",
    cargaGradiente: ["#0d1f28", "#122c38", "#0d4c48"]
  },
  permiteRegistroPublico: true,
  landing: "producto",
  funcionalidades: {
    yarinet: true,
    evaluaciones: false
  },
  campusAlumno: "general"
};

/** Academia Preuniversitaria Bryce — Arequipa. */
export const BRYCE: Marca = {
  id: "bryce",
  nombre: "Academia Bryce",
  nombreCorto: "Bryce",
  descripcion:
    "Campus virtual de la Academia Preuniversitaria Bryce. Un solo acceso para estudiantes, docentes y administración.",
  logo: {
    principal: "/brand/bryce.png",
    marca: "/brand/bryce-marca.svg"
  },
  // Mientras la academia no apunte un subdominio propio hacia nosotros, su
  // portal vive aislado bajo teamvastoria.com. El dia que llegue
  // campus.academiabryce.com solo cambia esta linea: los dos dominios ya estan
  // reconocidos mas abajo.
  portal: {
    produccion: "https://bryce.teamvastoria.com",
    local: "http://bryce.localhost:3005"
  },
  // Colores muestreados de los pixeles del logo oficial, no estimados.
  tokens: {
    paper: "#f4f7fc",
    paperStrong: "#ffffff",
    ink: "#16233d",
    inkMuted: "#5a6782",
    mint: "#dce6f7",
    mintStrong: "#193f8e",
    sun: "#ffd9bf",
    sand: "#e8eef9",
    error: "#c0392b",
    border: "rgba(22, 35, 61, 0.12)",
    shadow: "0 24px 60px rgba(13, 44, 99, 0.12)",
    paperTop: "#ffffff",
    mintAlt: "#2a5cc4",
    accent: "#ff7a33",
    accentText: "#c74e12",
    cargaGradiente: ["#0d2c63", "#14356f", "#193f8e"]
  },
  // Las cuentas de Bryce las crea Dirección desde su panel.
  permiteRegistroPublico: false,
  landing: "editorial",
  ilustraciones: {
    login: "/illustrations/illo-login-bryce.svg"
  },
  funcionalidades: {
    yarinet: false,
    evaluaciones: false
  },
  campusAlumno: "general",
  contacto: {
    direccion: "Santa Marta 209 (frente a la comisaría), Cercado — Arequipa",
    telefonos: ["940 161 725", "054 263701"],
    central: "(054) 223334",
    whatsapp: ["959 744 594", "948 000 103"],
    correo: "academia@bryce.edu.pe",
    horario: "Lunes a sábado, 7:00 a. m. — 8:00 p. m.",
    webPublica: "https://academiabryce.com",
    pie: "Grupo Bryce, Arequipa"
  }
};

/** Academia Gauss — matemáticas para niños, jugando. */
export const GAUSS: Marca = {
  id: "gauss",
  nombre: "Academia Gauss",
  nombreCorto: "Gauss",
  descripcion:
    "Campus de la Academia Gauss: matemáticas para niños, jugando. Un solo acceso para alumnos, docentes y dirección.",
  logo: {
    // Búho provisional dibujado para el borrador; reemplazar por el arte original.
    principal: "/brand/gauss.svg",
    marca: "/brand/gauss-marca.svg"
  },
  portal: {
    produccion: "https://gauss.teamvastoria.com",
    local: "http://gauss.localhost:3005"
  },
  // Colores tomados del Instagram de la academia (crema, azul marino, cielo y
  // naranja del búho).
  tokens: {
    paper: "#fff6dd",
    paperStrong: "#ffffff",
    ink: "#17264d",
    inkMuted: "#55628a",
    mint: "#dff1fb",
    mintStrong: "#2a6fa8",
    sun: "#ffd23f",
    sand: "#fde8b0",
    error: "#c0392b",
    border: "rgba(23, 38, 77, 0.14)",
    shadow: "0 24px 60px rgba(23, 38, 77, 0.14)",
    paperTop: "#fffdf4",
    mintAlt: "#5aa6d6",
    accent: "#f08a2e",
    accentText: "#b8570a",
    cargaGradiente: ["#17264d", "#1d3a6e", "#2a6fa8"]
  },
  // Los alumnos son menores: la cuenta la crea la academia al inscribirlos,
  // con el consentimiento de la familia. Nada de registro abierto.
  permiteRegistroPublico: false,
  landing: "puerta",
  // Landing y juegos. Fuente: Clientes/Academia Gauss/web, fuera de este repo.
  sitioPublico: "https://academia-gauss-pe.web.app",
  funcionalidades: {
    yarinet: false,
    evaluaciones: true
  },
  campusAlumno: "infantil"
};

export const MARCAS: Marca[] = [CUMBRE, BRYCE, GAUSS];

/**
 * Qué dominio pertenece a qué marca.
 *
 * Se compara por sufijo, así que una entrada cubre todos los subdominios de
 * una institución: `academiabryce.com` vale para `campus.`, `alumno.`,
 * `docente.` y `direccion.`. Sumar una academia son una o dos líneas.
 */
const DOMINIOS: Array<{ sufijo: string; marca: Marca }> = [
  { sufijo: "academiabryce.com", marca: BRYCE },
  { sufijo: "bryce.edu.pe", marca: BRYCE },
  /* Bajo nuestro dominio, para poder lanzar sin esperar a que el cliente
     delegue el suyo. Cuando firmen se agrega el suyo y este puede quedarse:
     una institución puede tener varios dominios. */
  { sufijo: "bryce.teamvastoria.com", marca: BRYCE },
  // Para probar en local sin tocar el DNS: cualquier host que empiece por
  // "bryce." — por ejemplo bryce.localhost:3100.
  { sufijo: "bryce.localhost", marca: BRYCE },
  { sufijo: "gauss.teamvastoria.com", marca: GAUSS },
  { sufijo: "gauss.localhost", marca: GAUSS }
];

/**
 * Resuelve la marca a partir del host de la petición.
 *
 * Si el dominio no está registrado devuelve CUMBRE. Ese valor por defecto es
 * deliberado: mientras se migra, cualquier dominio que todavía no se haya
 * dado de alta sigue viéndose exactamente como antes, en vez de quedarse sin
 * colores ni logo.
 */
export function marcaPorHost(host: string | null | undefined): Marca {
  if (!host) return CUMBRE;

  // El host trae el puerto en desarrollo (`bryce.localhost:3100`).
  const limpio = host.split(":")[0].toLowerCase().trim();

  for (const { sufijo, marca } of DOMINIOS) {
    if (limpio === sufijo || limpio.endsWith(`.${sufijo}`)) {
      return marca;
    }
  }

  return CUMBRE;
}

/**
 * La puerta de entrada de una institución.
 *
 * Se usa desde las cuatro aplicaciones: quien llega sin sesión va a su portal,
 * y ese portal tiene que ser el de SU institución. Mandarlo a una variable de
 * entorno global fue el fallo original —un alumno de Bryce acababa en el
 * portal de CUMBRE—, y tenerla repetida en cada aplicación es como se
 * desincronizaron los secretos de sesión.
 *
 * Este es el único sitio del paquete que mira el entorno, y mira solo
 * NODE_ENV: no es configuración de despliegue —eso es lo que se quería sacar
 * de aquí— sino el modo de compilación, que los empaquetadores sustituyen por
 * una constante y que existe siempre, también en el navegador.
 */
export function portalDeMarca(marca: Marca): string {
  return process.env.NODE_ENV === "production"
    ? marca.portal.produccion
    : marca.portal.local;
}

/** Busca por identificador. Útil para el backend y los scripts. */
export function marcaPorId(id: string): Marca | undefined {
  return MARCAS.find((m) => m.id === id);
}
