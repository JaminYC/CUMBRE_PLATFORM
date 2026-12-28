import Link from "next/link";
import type { PortalRoleTarget } from "@/lib/role-targets";
import type { Marca } from "@cumbre/brands";

/*
 * Portada «puerta»: lo mínimo para una institución cuyos alumnos entran con
 * una cuenta que les entrega la academia.
 *
 * No vende ni explica la plataforma: dice quién eres, cómo se entra y a quién
 * pedir la cuenta. La eligen las marcas con `landing: "puerta"` (por ahora,
 * las academias de niños). Los colores salen de los tokens de la marca vía las
 * variables CSS que inyecta el layout.
 */

const pasos = [
  {
    n: "01",
    titulo: "Recibe tu usuario",
    texto:
      "Al inscribir a tu hijo o hija, la academia le crea su cuenta y te la entrega."
  },
  {
    n: "02",
    titulo: "Entra con tu clave",
    texto:
      "Un solo acceso para alumnos, docentes y dirección: el campus te lleva a tu espacio."
  },
  {
    n: "03",
    titulo: "Pide ayuda si la necesitas",
    texto:
      "Si olvidaste la clave o no llegó la cuenta, escríbele a la academia y te generan una nueva."
  }
];

export function LandingPuerta({
  activeTarget,
  marca
}: {
  activeTarget: PortalRoleTarget | null;
  marca: Marca;
}) {
  return (
    <div className="pg">
      <style>{`
        .pg{min-height:100vh;background:linear-gradient(var(--paper-top),var(--paper));color:var(--ink);font-family:inherit}
        .pg a{color:inherit}
        .pg-nav{display:flex;align-items:center;justify-content:space-between;padding:14px max(20px,calc(50vw - 520px))}
        .pg-brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:20px;text-decoration:none}
        .pg-brand img{width:44px;height:44px}
        .pg-btn{display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(135deg,var(--mint-strong),var(--mint-alt));color:#fff!important;font-weight:600;font-size:17px;text-decoration:none;box-shadow:0 4px 0 rgba(23,38,77,.25)}
        .pg-btn:active{transform:translateY(3px);box-shadow:none}
        .pg-hero{max-width:1040px;margin:0 auto;padding:56px 20px 40px;display:grid;grid-template-columns:1.2fr .8fr;gap:32px;align-items:center}
        .pg-hero h1{font-size:clamp(36px,6vw,68px);line-height:1.05;font-weight:800;letter-spacing:-.01em}
        .pg-hero h1 em{font-style:normal;color:var(--accent-text)}
        .pg-hero p{margin:18px 0 26px;font-size:20px;line-height:1.5;color:var(--ink-muted);max-width:520px}
        .pg-stage{background:var(--mint);border-radius:32px;padding:24px;display:grid;place-items:center;aspect-ratio:1}
        .pg-stage img{width:78%;height:auto}
        .pg-pasos{max-width:1040px;margin:0 auto;padding:24px 20px 56px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
        .pg-paso{background:var(--paper-strong);border:2px solid var(--border);border-radius:24px;padding:24px;box-shadow:var(--shadow)}
        .pg-paso b{font-size:40px;color:var(--accent);line-height:1}
        .pg-paso h2{font-size:22px;margin:10px 0 6px}
        .pg-paso p{font-size:17px;line-height:1.45;color:var(--ink-muted)}
        .pg-foot{max-width:1040px;margin:0 auto;padding:0 20px 40px;font-size:14px;color:var(--ink-muted);line-height:1.6}
        @media(max-width:800px){.pg-hero{grid-template-columns:1fr}.pg-stage{max-width:320px;margin:0 auto;width:100%}.pg-pasos{grid-template-columns:1fr}}
      `}</style>

      <header className="pg-nav">
        <Link href="/" className="pg-brand" aria-label={marca.nombre}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={marca.logo.marca} alt="" draggable={false} />
          {marca.nombre}
        </Link>
        <Link className="pg-btn" href="/login">
          {activeTarget ? "Continuar" : "Iniciar sesión"}
        </Link>
      </header>

      <section className="pg-hero">
        <div>
          <h1>
            Matemáticas para niños, <em>jugando.</em>
          </h1>
          <p>
            Este es el campus de la {marca.nombre}. Entra con el usuario y la
            clave que te dio la academia.
          </p>
          {activeTarget ? (
            <a className="pg-btn" href={activeTarget.dashboardUrl}>
              Continuar a {activeTarget.label.toLowerCase()}
            </a>
          ) : (
            <Link className="pg-btn" href="/login">
              Entrar al campus
            </Link>
          )}
        </div>
        <div className="pg-stage" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={marca.logo.principal} alt="" draggable={false} />
        </div>
      </section>

      <section className="pg-pasos" aria-label="Cómo entrar">
        {pasos.map((p) => (
          <div className="pg-paso" key={p.n}>
            <b>{p.n}</b>
            <h2>{p.titulo}</h2>
            <p>{p.texto}</p>
          </div>
        ))}
      </section>

      <footer className="pg-foot">
        <p>
          {marca.nombre}
          {marca.contacto?.pie ? ` — ${marca.contacto.pie}` : ""}. Las cuentas
          de los alumnos menores de edad se crean con la autorización de sus
          familias.
        </p>
      </footer>
    </div>
  );
}
