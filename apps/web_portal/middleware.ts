import { NextResponse, type NextRequest } from "next/server";
import { marcaPorHost } from "@cumbre/brands";

/*
 * Sirve la web pública de una institución en la raíz de su propio dominio.
 *
 * Solo actúa si la marca declara `sitioPublico`; para CUMBRE y Bryce deja
 * pasar la petición tal como llegó. El acceso, las cuentas y la API no están
 * en el `matcher`, así que nunca pasan por aquí.
 */
export function middleware(request: NextRequest) {
  const { sitioPublico } = marcaPorHost(request.headers.get("host"));
  if (!sitioPublico) return NextResponse.next();

  const { pathname, search } = request.nextUrl;

  // Las páginas usan rutas relativas: sin el archivo al final, los enlaces de
  // `/juegos` apuntarían a la raíz.
  if (pathname === "/juegos") {
    const destino = request.nextUrl.clone();
    destino.pathname = "/juegos/index.html";
    return NextResponse.redirect(destino);
  }

  // La cookie de sesión vale para todo el dominio: no debe salir de aquí.
  const cabeceras = new Headers(request.headers);
  cabeceras.delete("cookie");
  cabeceras.delete("authorization");

  return NextResponse.rewrite(new URL(pathname + search, sitioPublico), {
    request: { headers: cabeceras }
  });
}

export const config = {
  matcher: ["/", "/index.html", "/juegos/:path*", "/img/:path*"]
};
