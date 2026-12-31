import { NextResponse, type NextRequest } from "next/server";
import { marcaPorHost } from "@cumbre/brands";

/*
 * Dos cosas que dependen de la institucion y se deciden antes de pintar:
 *
 *   1. Los archivos de los juegos viven en la web publica de la academia. Se
 *      sirven desde aqui para que compartan dominio con el campus: asi pueden
 *      avisar cuando termina una partida y guardan su avance en el mismo sitio.
 *   2. Cada campus tiene sus secciones. La que no es de esta institucion lleva
 *      al inicio, en vez de abrir una pantalla pensada para otra.
 */
const SOLO_INFANTIL = ["/juegos", "/evaluaciones"];
const SOLO_GENERAL = ["/generator", "/learning-path", "/topics", "/classroom", "/join-class"];

const dentroDe = (ruta: string, bases: string[]) =>
  bases.some((b) => ruta === b || ruta.startsWith(`${b}/`));

export function middleware(request: NextRequest) {
  const marca = marcaPorHost(request.headers.get("host"));
  const infantil = marca.campusAlumno === "infantil";
  const { pathname, search } = request.nextUrl;

  if (dentroDe(pathname, infantil ? SOLO_GENERAL : SOLO_INFANTIL)) {
    const inicio = request.nextUrl.clone();
    inicio.pathname = "/dashboard";
    inicio.search = "";
    return NextResponse.redirect(inicio);
  }

  const esArchivo = /^\/(juegos|img)\/.+\.[a-z0-9]+$/i.test(pathname);
  if (infantil && marca.sitioPublico && esArchivo) {
    // La sesion no sale de este dominio.
    const cabeceras = new Headers(request.headers);
    cabeceras.delete("cookie");
    cabeceras.delete("authorization");
    // La variable es para probar en local una version de los juegos sin publicar.
    const origen = process.env.SITIO_PUBLICO_URL || marca.sitioPublico;
    return NextResponse.rewrite(new URL(pathname + search, origen), {
      request: { headers: cabeceras }
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/juegos/:path*",
    "/img/:path*",
    "/evaluaciones/:path*",
    "/generator/:path*",
    "/learning-path/:path*",
    "/topics/:path*",
    "/classroom/:path*",
    "/join-class/:path*"
  ]
};
