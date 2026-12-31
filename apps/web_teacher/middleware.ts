import { NextResponse, type NextRequest } from "next/server";
import { marcaPorHost } from "@cumbre/brands";

/*
 * El campus infantil no usa modulos ni lecciones: lo que el docente armara ahi
 * no lo veria ningun alumno. Esas pantallas llevan al inicio.
 */
export function middleware(request: NextRequest) {
  if (marcaPorHost(request.headers.get("host")).campusAlumno !== "infantil") {
    return NextResponse.next();
  }
  const inicio = request.nextUrl.clone();
  inicio.pathname = "/dashboard";
  inicio.search = "";
  return NextResponse.redirect(inicio);
}

export const config = {
  matcher: ["/materials/:path*", "/module-builder/:path*", "/authoring/:path*"]
};
