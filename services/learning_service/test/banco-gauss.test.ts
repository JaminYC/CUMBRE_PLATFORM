import { describe, expect, it } from "vitest";
import { CURSOS, armarTema } from "../prisma/gauss/banco.js";

const todas = CURSOS.flatMap((c) => c.temas.flatMap((t) => armarTema(c, t, 20).map((p) => ({ c, t, p }))));

/** Vuelve a resolver la cuenta leyendo el enunciado, sin usar el generador. */
function resolver(tema: string, e: string): string | null {
  const n = (e.match(/\d+/g) ?? []).map(Number);
  const directa = e.match(/^¿Cuánto es (\d+) ([+−×]) (\d+)\?$/);
  if (directa) {
    const [a, b] = [Number(directa[1]), Number(directa[3])];
    return String(directa[2] === "+" ? a + b : directa[2] === "−" ? a - b : a * b);
  }
  switch (tema) {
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
    expect(con.length).toBeGreaterThan(200);
    for (const { p, r } of con) expect(p.alternativas[p.clave], p.enunciado).toBe(r);
  });

  it("los pequenos siempre tienen dibujo", () => {
    for (const { c, p } of todas) if (c.grupo === "Parque") expect(p.imagenUrl).toMatch(/^data:image\/svg/);
  });
});
