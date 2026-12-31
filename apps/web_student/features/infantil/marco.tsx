"use client";

import type { ReactNode } from "react";
import { Dela_Gothic_One, M_PLUS_Rounded_1c } from "next/font/google";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMarca } from "@cumbre/brands/client";
import { IconoExamenes, IconoInicio, IconoPractica, IconoProgreso } from "@cumbre/ui";
import { useAuthSession } from "@/features/auth/auth-session";
import s from "./campus.module.css";

// `preload: false`: estas paginas comparten ruta con el campus general, que no
// usa estas letras y no tiene por que descargarlas.
const titulo = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--tit", preload: false });
const texto = M_PLUS_Rounded_1c({ weight: ["500", "800"], subsets: ["latin"], variable: "--txt", preload: false });

function IconoJuego({ grosor = 1.8 }: { grosor?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 7h10a5 5 0 0 1 5 5.5c-.3 3-1 5.5-3 5.5-1.7 0-2.3-2.5-4-2.500H9C7.3 15.5 6.7 18 5 18c-2 0-2.7-2.5-3-5.500A5 5 0 0 1 7 7Z" />
      <path d="M8 9.800v3.400M6.3 11.500h3.400M15.5 10.600h.01M17.7 12.700h.01" />
    </svg>
  );
}

const SECCIONES = [
  { href: "/dashboard", nombre: "Inicio", Icono: IconoInicio },
  { href: "/juegos", nombre: "Juegos", Icono: IconoJuego },
  { href: "/practica", nombre: "Práctica", Icono: IconoPractica },
  { href: "/evaluaciones", nombre: "Exámenes", Icono: IconoExamenes },
  { href: "/progress", nombre: "Mi avance", Icono: IconoProgreso }
];

export function Marco({
  children,
  sinBarra = false
}: {
  children: ReactNode;
  /** Durante un examen no hay menu: un toque sin querer no debe sacarlo. */
  sinBarra?: boolean;
}) {
  const ruta = usePathname();
  const marca = useMarca();
  const { signOut } = useAuthSession();

  return (
    <div className={`${s.mundo} ${titulo.variable} ${texto.variable}`} data-sin-barra={sinBarra || undefined}>
      {sinBarra ? null : (
        <header className={s.barra}>
          <Link href="/dashboard" className={s.logo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/gauss/cara.png" alt="" />
            <span>{marca.nombreCorto}</span>
          </Link>
          <nav className={s.menu} aria-label="Secciones">
            {SECCIONES.map(({ href, nombre, Icono }) => {
              const activo = ruta === href || ruta.startsWith(`${href}/`);
              return (
                <Link key={href} href={href} aria-current={activo ? "page" : undefined}>
                  <Icono grosor={2} />
                  <span>{nombre}</span>
                </Link>
              );
            })}
          </nav>
          <button type="button" className={s.salir} onClick={() => void signOut().then(() => location.assign("/login"))}>
            Salir
          </button>
        </header>
      )}
      <main className={s.cuerpo}>{children}</main>
    </div>
  );
}
