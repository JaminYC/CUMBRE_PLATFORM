import { describe, expect, it } from "vitest";
import { CURSOS, armarTema } from "../prisma/gauss/banco.js";

const todas = CURSOS.flatMap((c) => c.temas.flatMap((t) => armarTema(c, t, 20).map((p) => ({ c, t, p }))));

const signo = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** Vuelve a resolver la cuenta leyendo el enunciado, sin usar el generador. */
function resolver(tema: string, e: string): string | null {
  const n = (e.match(/\d+/g) ?? []).map(Number);
  const directa = e.match(/^¿Cuánto es (\d+) ([+−×]) (\d+)\?$/);
  if (directa) {
    const [a, b] = [Number(directa[1]), Number(directa[3])];
    return String(directa[2] === "+" ? a + b : directa[2] === "−" ? a - b : a * b);
  }
  const cuenta = e.match(/^¿Cuánto es (.+)\?$/)?.[1] ?? e.match(/^Si (.+), ¿cuánto vale x\?$/)?.[1];
  if (cuenta) {
    const js = cuenta.replace(/×/g, "*").replace(/−/g, "-").replace(/²/g, "**2").replace(/³/g, "**3").replace(/(\d)x/g, "$1*x");
    if (!js.includes("=")) return signo(Number(new Function(`return ${js}`)()));
    // Ecuacion: se prueba cada numero y solo uno puede cumplirla.
    const vale = new Function("x", `return ${js.replace("=", "===")}`);
    const x = Array.from({ length: 101 }, (_, k) => k - 50).filter((k) => vale(k));
    return x.length === 1 ? signo(x[0]!) : "no tiene una sola respuesta";
  }
  switch (tema) {
    case "Números negativos":
      return `${signo(n[0]! - n[1]!)} °C`;
    case "Proporciones":
      return `S/ ${(n[1]! / n[0]!) * n[2]!}`;
    case "Qué porcentaje es":
      return `${(n[1]! / n[0]!) * 100} %`;
    case "Probabilidad":
      return `${n[0]}/${n[0]! + n[1]!}`;
    case "Rectas": {
      const r = e.match(/y = (\d+)x ([+−]) (\d+), .* x = (\d+)/);
      return r && signo(Number(r[1]) * Number(r[4]) + (r[2] === "+" ? 1 : -1) * Number(r[3]));
    }
    case "El vuelto":
      return `S/ ${n[1]! - n[0]!}`;
    case "Repartir":
      return String(n[0]! / n[1]!);
    case "Filas iguales":
      return String(n[0]! * n[1]!);
    case "Problemas de dos pasos":
      return String(n[0]! - n[1]! + n[2]!);
    case "División con lo que sobra":
      return `${Math.floor(n[0]! / n[1]!)} cajas y sobran ${n[0]! % n[1]!}`;
    case "Precios con céntimos":
      return `S/ ${(((n[0]! * 100 + n[1]!) * n[2]!) / 100).toFixed(2)}`;
    case "Descuentos":
      return `S/ ${n[0]! * (1 - n[1]! / 100)}`;
    case "Partes de una cantidad":
      return String((n[0]! * n[1]!) / n[2]!);
    default:
      return null;
  }
}

describe("banco de Gauss", () => {
  it("cada tema trae 20 preguntas y son siempre las mismas", () => {
    for (const c of CURSOS) {
      for (const t of c.temas) {
        const a = armarTema(c, t, 20);
        expect(a, t.nombre).toHaveLength(20);
        expect(armarTema(c, t, 20)).toEqual(a);
      }
    }
  });

  it("las opciones son distintas, sin negativos ni valores rotos", () => {
    for (const { c, t, p } of todas) {
      const o = Object.values(p.alternativas);
      expect(new Set(o).size, `${t.nombre}: ${p.enunciado}`).toBe(c.opciones);
      expect(p.alternativas[p.clave]).toBeDefined();
      expect([...o, p.enunciado, p.solucion].join(" ")).not.toMatch(/NaN|undefined|Infinity|(^|\s|\/ )-\d/);
    }
  });

  it("la clave coincide con resolver el enunciado aparte", () => {
    const con = todas.map((x) => ({ ...x, r: resolver(x.t.nombre, x.p.enunciado) })).filter((x) => x.r);
    expect(con.length).toBeGreaterThan(350);
    for (const { p, r } of con) expect(p.alternativas[p.clave], p.enunciado).toBe(r);
  });

  it("los dibujos del plano coinciden con la clave", () => {
    const del = (tema: string) => todas.filter((x) => x.t.nombre === tema && x.p.imagenUrl);
    const puntos = del("Puntos en el plano");
    const rectas = del("Rectas");
    expect(puntos).toHaveLength(20);
    expect(rectas.length).toBeGreaterThan(5);
    const n = (s: string) => Number(s.replace("−", "-"));
    for (const { p } of puntos) {
      // La primera punta de la estrella queda 11 por encima de su centro.
      const [, x, y] = decodeURIComponent(p.imagenUrl!).match(/stroke-width="3" d="M([\d.]+) ([\d.]+)/)!;
      const ok = p.alternativas[p.clave]!.match(/[−\d]+/g)!.map(n);
      expect([(Number(x) - 160) / 28, (160 - Number(y) - 11) / 28].map(Math.round)).toEqual(ok);
    }
    for (const { p } of rectas) {
      const [x1, y1, x2, y2] = decodeURIComponent(p.imagenUrl!)
        .match(/stroke-width="5" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/)!
        .slice(1)
        .map(Number) as [number, number, number, number];
      const m = (y1 - y2) / (x2 - x1);
      const b = (160 - y1) / 28 - m * ((x1 - 160) / 28);
      const r = p.alternativas[p.clave]!.match(/^y = (−?\d*)x ([+−]) (\d+)$/)!;
      expect(m).toBeCloseTo(r[1] === "" ? 1 : r[1] === "−" ? -1 : n(r[1]!), 1);
      expect(b).toBeCloseTo((r[2] === "+" ? 1 : -1) * Number(r[3]), 1);
    }
  });

  it("los pequenos siempre tienen dibujo", () => {
    for (const { c, p } of todas) if (c.grupo === "Parque") expect(p.imagenUrl).toMatch(/^data:image\/svg/);
  });
});
