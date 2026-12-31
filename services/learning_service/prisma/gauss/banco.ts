import { balanza, barra, filas, forma, monedas, montones, panal, patron, reloj, terreno, type Forma } from "./figuras.js";

/**
 * Banco de matematica para ninos de la Academia Gauss.
 *
 * Cada tema es una funcion que arma una pregunta a partir de numeros al azar
 * con semilla fija: volver a sembrar da exactamente las mismas. Las opciones
 * equivocadas no son relleno: cada una es un error tipico (contar uno de mas,
 * olvidar la llevada, sumar en vez de multiplicar), para que el docente pueda
 * leer que se entendio mal.
 *
 * Parque (4-5) lleva dibujo siempre y numeros chicos. Bodega (6-8) y Mercado
 * (9-11) suben por pasos en el orden de la lista.
 */

export interface Item {
  enunciado: string;
  ok: string;
  /** En orden de preferencia; se usan las primeras distintas entre si. */
  mal: string[];
  solucion: string;
  figura?: string;
}

export interface Azar {
  /** Entero entre a y b, ambos incluidos. */
  n(a: number, b: number): number;
  de<T>(lista: readonly T[]): T;
}

export interface Tema {
  nombre: string;
  armar(z: Azar, i: number): Item;
}

export interface Curso {
  grupo: "Parque" | "Bodega" | "Mercado";
  nombre: string;
  opciones: number;
  temas: Tema[];
}

const t = String;
const soles = (centimos: number) => `S/ ${(centimos / 100).toFixed(2)}`;
const veces = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const mcd = (a: number, b: number): number => (b ? mcd(b, a % b) : a);
/** Vecinos positivos de un numero, los errores de "conte uno de mas". */
const cerca = (n: number, ...extra: number[]) =>
  [...extra, n + 1, n - 1, n + 2, n - 2, n + 3].filter((x) => x >= 0 && x !== n).map(t);

const NINOS = ["Lucía", "Mateo", "Valeria", "Diego", "Camila", "Joaquín", "Rosa", "Andrés"] as const;

export const CURSOS: Curso[] = [
  {
    grupo: "Parque",
    nombre: "Números en el parque",
    opciones: 3,
    temas: [
      {
        nombre: "Contar hasta 5",
        armar(z) {
          const n = z.n(1, 5);
          const color = z.de(["#ffb52e", "#6fd3c4", "#e2432f", "#fdf0d2"]);
          return {
            enunciado: "¿Cuántas celdas hay?",
            ok: t(n),
            mal: cerca(n).filter((x) => x !== "0"),
            solucion: `Tócalas una por una: ${Array.from({ length: n }, (_, k) => k + 1).join(", ")}. Hay ${n}.`,
            figura: panal(n, n, z.n(2, 5), color)
          };
        }
      },
      {
        nombre: "Contar hasta 10",
        armar(z) {
          const n = z.n(6, 10);
          const color = z.de(["#ffb52e", "#6fd3c4", "#e2432f", "#fdf0d2"]);
          return {
            enunciado: "¿Cuántas celdas hay?",
            ok: t(n),
            mal: cerca(n),
            solucion: `Tócalas una por una y no te saltes ninguna. Hay ${n}.`,
            figura: panal(n, n, z.n(3, 5), color)
          };
        }
      },
      {
        nombre: "¿Dónde hay más?",
        armar(z, i) {
          const a = z.n(1, 9);
          const iguales = i % 5 === 4;
          let b = iguales ? a : z.n(1, 9);
          if (!iguales && a === b) b = a === 9 ? 8 : a + 1;
          const ok = a === b ? "Hay igual" : a > b ? "En las amarillas" : "En las verdes";
          return {
            enunciado: "¿Dónde hay más?",
            ok,
            mal: ["En las amarillas", "En las verdes", "Hay igual"].filter((x) => x !== ok),
            solucion: `Amarillas: ${a}. Verdes: ${b}. ${a === b ? "Son iguales." : `${Math.max(a, b)} es más que ${Math.min(a, b)}.`}`,
            figura: montones(a, b)
          };
        }
      },
      {
        nombre: "Las figuras",
        armar(z) {
          const todas: Forma[] = ["círculo", "cuadrado", "triángulo", "rectángulo", "hexágono"];
          const f = z.de(todas);
          const lados = { círculo: 0, cuadrado: 4, triángulo: 3, rectángulo: 4, hexágono: 6, pentágono: 5 }[f];
          // Girado a proposito: un cuadrado de punta sigue siendo cuadrado.
          const giro = z.de([0, 15, 45, 90, 120, 200]);
          // Un cuadrado tambien es rectangulo: no pueden competir.
          const otras = todas.filter((x) => x !== f && !(lados === 4 && (x === "cuadrado" || x === "rectángulo")));
          const k = z.n(0, 2);
          return {
            enunciado: "¿Qué figura es?",
            ok: f,
            mal: [...otras.slice(k), ...otras.slice(0, k)],
            solucion: lados
              ? `Cuenta sus lados: tiene ${lados}. Es un ${f}, aunque esté girado.`
              : "No tiene lados rectos ni esquinas. Es un círculo.",
            figura: forma(f, giro, z.n(0, 3))
          };
        }
      },
      {
        nombre: "¿Qué sigue?",
        armar(z) {
          const nombres = ["círculo", "triángulo", "cuadrado"];
          const base = z.de([[0, 1], [1, 2], [2, 0], [0, 1, 2], [2, 1, 0], [0, 0, 1], [1, 1, 2], [0, 1, 1], [2, 2, 0], [2, 0, 0]]);
          const largo = z.n(base.length * 2, base.length * 2 + 2);
          const serie = Array.from({ length: largo }, (_, k) => base[k % base.length]!);
          const sigue = base[largo % base.length]!;
          return {
            enunciado: "¿Qué figura va en el hueco?",
            ok: nombres[sigue]!,
            mal: nombres.filter((_, k) => k !== sigue),
            solucion: `Se repite: ${base.map((k) => nombres[k]).join(", ")}. Ahora toca ${nombres[sigue]}.`,
            figura: patron(serie)
          };
        }
      },
      {
        nombre: "Completa 5",
        armar(z) {
          const n = z.n(0, 5);
          return {
            enunciado: "¿Cuántas celdas faltan llenar?",
            ok: t(5 - n),
            mal: cerca(5 - n, n),
            solucion: `Hay ${n} con miel. Las vacías son ${5 - n}. ${n} y ${5 - n} hacen 5.`,
            figura: panal(5, n, 5, z.de(["#ffb52e", "#6fd3c4", "#e2432f", "#fdc56b"]))
          };
        }
      },
      {
        nombre: "Completa 10",
        armar(z) {
          const n = z.n(1, 9);
          return {
            enunciado: "¿Cuántas celdas faltan llenar?",
            ok: t(10 - n),
            mal: cerca(10 - n, n),
            solucion: `Hay ${n} con miel. Las vacías son ${10 - n}. ${n} y ${10 - n} hacen 10.`,
            figura: panal(10, n, 5, z.de(["#ffb52e", "#6fd3c4", "#e2432f", "#fdc56b"]))
          };
        }
      },
      {
        nombre: "Juntar",
        armar(z) {
          const a = z.n(1, 6);
          const b = z.n(1, Math.min(6, 10 - a));
          return {
            enunciado: "Si las juntas todas, ¿cuántas son?",
            ok: t(a + b),
            mal: cerca(a + b, Math.max(a, b)),
            solucion: `Empieza en ${Math.max(a, b)} y sigue contando ${Math.min(a, b)} más. Son ${a + b}.`,
            figura: montones(a, b)
          };
        }
      }
    ]
  },
  {
    grupo: "Bodega",
    nombre: "Cuentas de la bodega",
    opciones: 4,
    temas: [
      {
        nombre: "Sumas que pasan de 10",
        armar(z) {
          const a = z.n(5, 9);
          const b = z.n(11 - a, 9);
          return {
            enunciado: `¿Cuánto es ${a} + ${b}?`,
            ok: t(a + b),
            mal: cerca(a + b, a + b - 10),
            solucion: `Completa 10: a ${a} le faltan ${10 - a}. Sácalos de ${b} y quedan ${b - (10 - a)}. 10 + ${b - (10 - a)} = ${a + b}.`
          };
        }
      },
      {
        nombre: "Restas hasta 20",
        armar(z) {
          const b = z.n(3, 9);
          const a = z.n(11, 10 + b - 1);
          return {
            enunciado: `¿Cuánto es ${a} − ${b}?`,
            ok: t(a - b),
            // El error de siempre: restar el digito chico del grande.
            mal: cerca(a - b, 10 + (b - (a - 10))),
            solucion: `Baja primero a 10: ${a} − ${a - 10} = 10. Te falta quitar ${b - (a - 10)}. 10 − ${b - (a - 10)} = ${a - b}.`
          };
        }
      },
      {
        nombre: "Decenas y unidades",
        armar(z, i) {
          const d = z.n(1, 9);
          let u = z.n(1, 9);
          if (u === d) u = (u % 9) + 1;
          const n = d * 10 + u;
          return i % 2
            ? {
                enunciado: `Tienes ${veces(d, "caja", "cajas")} de 10 y ${veces(u, "frasco suelto", "frascos sueltos")}. ¿Cuántos frascos son?`,
                ok: t(n),
                mal: [t(u * 10 + d), t(d + u), t(n + 10), t(n + 1)],
                solucion: `${d} ${d === 1 ? "caja de 10 es" : "cajas de 10 son"} ${d * 10}. ${d * 10} + ${u} = ${n}.`
              }
            : {
                enunciado: `En el número ${n}, ¿cuánto vale el ${d}?`,
                ok: t(d * 10),
                mal: [t(d), t(u), t(d * 100), t(n)],
                solucion: `El ${d} está en las decenas: son ${d} grupos de 10, o sea ${d * 10}.`
              };
        }
      },
      {
        nombre: "Pagar con monedas",
        armar(z) {
          const v = Array.from({ length: z.n(3, 4) }, () => z.de([1, 2, 5])).sort((a, b) => b - a);
          const s = v.reduce((a, b) => a + b, 0);
          return {
            enunciado: "¿Cuántos soles hay?",
            ok: `S/ ${s}`,
            mal: cerca(s, v.length).map((x) => `S/ ${x}`),
            solucion: `Empieza por la más grande: ${v.join(" + ")} = ${s}.`,
            figura: monedas(v)
          };
        }
      },
      {
        nombre: "Sumas con llevada",
        armar(z) {
          const u1 = z.n(3, 9);
          const u2 = z.n(11 - u1 > 9 ? 9 : 11 - u1, 9);
          const a = z.n(1, 5) * 10 + u1;
          const b = z.n(1, 3) * 10 + u2;
          return {
            enunciado: `¿Cuánto es ${a} + ${b}?`,
            ok: t(a + b),
            mal: [t(a + b - 10), t(a + b + 10), t(a + b + 1), t(a + b - 1)],
            solucion: `Unidades: ${u1} + ${u2} = ${u1 + u2}. Decenas: ${a - u1} + ${b - u2} = ${a - u1 + b - u2}. En total ${a - u1 + b - u2} + ${u1 + u2} = ${a + b}.`
          };
        }
      },
      {
        nombre: "El vuelto",
        armar(z) {
          const pago = z.de([10, 20, 50]);
          const p = z.n(Math.ceil(pago / 4), pago - 2);
          return {
            enunciado: `${z.de(NINOS)} compra algo de S/ ${p} y paga con S/ ${pago}. ¿Cuánto le dan de vuelto?`,
            ok: `S/ ${pago - p}`,
            mal: [`S/ ${pago - p + 10}`, `S/ ${pago - p + 1}`, `S/ ${pago - p - 1}`, `S/ ${pago + p}`],
            solucion: `Cuenta desde ${p} hasta ${pago}: faltan ${pago - p}. El vuelto es S/ ${pago - p}.`
          };
        }
      },
      {
        nombre: "La hora",
        armar(z) {
          const h = z.n(1, 12);
          const m = z.de([0, 15, 30, 45]);
          const dos = (x: number) => t(x).padStart(2, "0");
          const f = (a: number, b: number) => `${((a + 11) % 12) + 1}:${dos(b)}`;
          return {
            enunciado: "¿Qué hora es?",
            ok: f(h, m),
            mal: [f(m / 5 || 12, (h % 12) * 5), f(h + 1, m), f(h, (m + 30) % 60), f(h - 1, m)],
            solucion: `La aguja corta y gruesa marca la hora: ${h}. La larga marca los minutos: ${m === 0 ? "en punto" : m}. El reloj marca ${f(h, m)}.`,
            figura: reloj(h, m)
          };
        }
      },
      {
        nombre: "Filas iguales",
        armar(z) {
          const f = z.n(2, 5);
          const c = z.n(2, 6);
          return {
            enunciado: `Hay ${f} filas de ${c} celdas. ¿Cuántas celdas son?`,
            ok: t(f * c),
            mal: [t(f + c), t(f * c + c), t(f * c - c), t(f * c + 1)],
            solucion: `Suma ${c}, ${f} veces: ${Array(f).fill(c).join(" + ")} = ${f * c}. También se escribe ${f} × ${c}.`,
            figura: filas(f, c)
          };
        }
      },
      {
        nombre: "Repartir",
        armar(z) {
          const k = z.n(2, 5);
          const c = z.n(2, 6);
          return {
            enunciado: `Repartes ${k * c} panes en ${k} bolsas, todas con igual cantidad. ¿Cuántos van en cada bolsa?`,
            ok: t(c),
            mal: [t(k * c - k), t(c + 1), t(c - 1), t(k * c + k)],
            solucion: `Busca el número que ${k} veces da ${k * c}: ${k} × ${c} = ${k * c}. Van ${c} en cada bolsa.`
          };
        }
      },
      {
        nombre: "Problemas de dos pasos",
        armar(z) {
          const a = z.n(8, 20);
          const b = z.n(3, a - 3);
          const c = z.n(2, 9);
          return {
            enunciado: `En la bodega había ${a} jugos. Se vendieron ${b} y luego llegaron ${c} más. ¿Cuántos hay ahora?`,
            ok: t(a - b + c),
            mal: [t(a + b + c), t(a - b), t(Math.abs(a - b - c)), t(a - b + c + 1)],
            solucion: `Primero se van: ${a} − ${b} = ${a - b}. Después llegan: ${a - b} + ${c} = ${a - b + c}.`
          };
        }
      }
    ]
  },
  {
    grupo: "Mercado",
    nombre: "Retos del mercado",
    opciones: 4,
    temas: [
      {
        nombre: "Tablas de multiplicar",
        armar(z) {
          const a = z.n(3, 9);
          const b = z.n(3, 9);
          return {
            enunciado: `¿Cuánto es ${a} × ${b}?`,
            ok: t(a * b),
            mal: [t(a * b + a), t(a * b - b), t(a + b), t(a * b + 1)],
            solucion: `Parte de una fácil: ${a} × ${b - 1} = ${a * (b - 1)}. Le sumas ${a} más: ${a * b}.`
          };
        }
      },
      {
        nombre: "División con lo que sobra",
        armar(z) {
          const d = z.n(3, 9);
          const q = z.n(3, 9);
          const r = z.n(1, d - 1);
          return {
            enunciado: `Tienes ${d * q + r} mangos y los pones en cajas de ${d}. ¿Cuántas cajas llenas y cuántos sobran?`,
            ok: `${q} cajas y sobran ${r}`,
            mal: [`${q + 1} cajas y sobran ${r}`, `${q} cajas y sobran ${r === 1 ? 2 : r - 1}`, `${q - 1} cajas y sobran ${r}`, `${q + 1} cajas y sobra 0`],
            solucion: `${d} × ${q} = ${d * q}. De ${d * q + r} quedan ${r}, que no alcanzan para otra caja.`
          };
        }
      },
      {
        nombre: "Multiplicar por partes",
        armar(z) {
          const a = z.n(12, 39);
          const b = z.n(3, 8);
          const dec = Math.floor(a / 10) * 10;
          return {
            enunciado: `¿Cuánto es ${a} × ${b}?`,
            ok: t(a * b),
            mal: [t(dec * b + (a - dec)), t(a * b - 10), t(a * b + b), t(a * b + 10)],
            solucion: `Parte el ${a}: ${dec} × ${b} = ${dec * b} y ${a - dec} × ${b} = ${(a - dec) * b}. Juntos: ${a * b}.`
          };
        }
      },
      {
        nombre: "Leer fracciones",
        armar(z) {
          const p = z.n(3, 10);
          const k = z.n(1, p - 1);
          return {
            enunciado: "¿Qué parte de la barra está pintada?",
            ok: `${k}/${p}`,
            mal: [`${k}/${p - k}`, `${p - k}/${p}`, `${p}/${k}`, `${k}/${p + 1}`, `${k + 1}/${p}`],
            solucion: `La barra tiene ${p} partes iguales y ${k === 1 ? "hay 1 pintada" : `hay ${k} pintadas`}: ${k}/${p}.`,
            figura: barra(k, p)
          };
        }
      },
      {
        nombre: "Fracciones que valen lo mismo",
        armar(z) {
          const [a, b] = z.de([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6]] as const);
          const k = z.n(2, 5);
          const cand: [number, number][] = [[a + k, b + k], [a * k, b], [a * k + 1, b * k], [a, b * k], [a * k, b * k + 1]];
          return {
            enunciado: `¿Cuál vale lo mismo que ${a}/${b}?`,
            ok: `${a * k}/${b * k}`,
            mal: cand.filter(([x, y]) => x * b !== y * a).map(([x, y]) => `${x}/${y}`),
            solucion: `Multiplica arriba y abajo por el mismo número: ${a} × ${k} = ${a * k} y ${b} × ${k} = ${b * k}. Queda ${a * k}/${b * k}.`
          };
        }
      },
      {
        nombre: "Precios con céntimos",
        armar(z) {
          const p = z.n(2, 19) * 50 + z.de([0, 20, 30]);
          const c = z.n(2, 6);
          return {
            enunciado: `Un kilo de papa cuesta ${soles(p)}. ¿Cuánto cuestan ${c} kilos?`,
            ok: soles(p * c),
            mal: [soles(p * c + 100), soles(p * c - 50), soles(p + c * 100), soles(p * (c + 1))],
            solucion: `${c} × ${soles(p)}. Los soles: ${c} × ${Math.floor(p / 100)} = ${c * Math.floor(p / 100)}. Los céntimos: ${c} × ${p % 100} = ${c * (p % 100)}. En total ${soles(p * c)}.`
          };
        }
      },
      {
        nombre: "Contorno y superficie",
        armar(z, i) {
          const a = z.n(4, 12);
          const b = z.n(2, a - 1);
          const area = a * b;
          const per = 2 * (a + b);
          return i % 2
            ? {
                enunciado: "Quieres poner una cerca alrededor de este terreno. ¿Cuántos metros necesitas?",
                ok: `${per} m`,
                mal: [`${area} m`, `${a + b} m`, `${per + 2} m`, `${per - 2} m`, `${per + 4} m`],
                solucion: `Se suman los cuatro lados: ${a} + ${b} + ${a} + ${b} = ${per} metros.`,
                figura: terreno(a, b)
              }
            : {
                enunciado: "Quieres sembrar pasto en todo este terreno. ¿Cuántos metros cuadrados son?",
                ok: `${area} m²`,
                mal: [`${per} m²`, `${a + b} m²`, `${area + a} m²`, `${area - b} m²`, `${area + 1} m²`],
                solucion: `Son ${b} filas de ${a} cuadrados: ${b} × ${a} = ${area} metros cuadrados.`,
                figura: terreno(a, b)
              };
        }
      },
      {
        nombre: "La balanza",
        armar(z) {
          const x = z.n(2, 9);
          const c = z.n(1, 12);
          const k = z.de([1, 2, 3]);
          const izq = `${k === 1 ? "x" : `${k}x`} + ${c}`;
          return {
            enunciado: "La balanza está en equilibrio. ¿Cuánto vale x?",
            ok: t(x),
            mal: [...(k > 1 ? [k * x] : [k * x + 2 * c]), k * x + c, x + 1, x - 1, x + 2].filter((v) => v !== x).map(t),
            solucion: `Quita ${c} de los dos lados: ${k === 1 ? "x" : `${k}x`} = ${k * x}.${k > 1 ? ` Reparte ${k * x} entre ${k}: x = ${x}.` : ""}`,
            figura: balanza(izq, t(k * x + c))
          };
        }
      },
      {
        nombre: "Descuentos",
        armar(z) {
          const p = z.n(2, 12) * 20;
          const d = z.de([10, 20, 25, 50]);
          const quita = (p * d) / 100;
          return {
            enunciado: `Una mochila cuesta S/ ${p} y tiene ${d} % de descuento. ¿Cuánto pagas?`,
            ok: `S/ ${p - quita}`,
            mal: [`S/ ${quita}`, `S/ ${p - d}`, `S/ ${p + quita}`, `S/ ${p - quita + 5}`, `S/ ${p - quita - 2}`].filter((x) => !x.includes("-")),
            solucion: `El ${d} % de ${p} es ${quita}. Se lo quitas: ${p} − ${quita} = ${p - quita}.`
          };
        }
      },
      {
        nombre: "Partes de una cantidad",
        armar(z) {
          const b = z.n(3, 8);
          let a = z.n(2, b - 1);
          while (mcd(a, b) !== 1) a -= 1;
          const k = z.n(3, 9);
          return {
            enunciado: `En un salón hay ${b * k} alumnos y ${a}/${b} vinieron hoy. ¿Cuántos vinieron?`,
            ok: t(a * k),
            mal: [t(k), t(b * k - a * k), t(b * k - a), t(a * k + 1), t(a * k + 2)],
            solucion: `Divide ${b * k} entre ${b}: cada parte tiene ${k}. ${a === 1 ? "Tomas 1 parte" : `Tomas ${a} partes`}: ${a} × ${k} = ${a * k}.`
          };
        }
      }
    ]
  }
];

/** Azar con semilla: la misma clave da siempre la misma secuencia. */
export function azar(clave: string): Azar {
  let s = [...clave].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const n = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  return { n, de: (lista) => lista[n(0, lista.length - 1)]! };
}

export interface PreguntaArmada {
  clave: string;
  enunciado: string;
  alternativas: Record<string, string>;
  solucion: string;
  imagenUrl: string | null;
  /** Texto que la identifica, para darle siempre el mismo id. */
  huella: string;
}

export function armarTema(curso: Curso, tema: Tema, cuantas: number): PreguntaArmada[] {
  const z = azar(`${curso.grupo}:${tema.nombre}`);
  const vistas = new Set<string>();
  const salida: PreguntaArmada[] = [];
  for (let i = 0; salida.length < cuantas && i < cuantas * 30; i++) {
    const q = tema.armar(z, i);
    const huella = [q.enunciado, q.ok, q.figura ?? ""].join("|");
    if (vistas.has(huella)) continue;
    const mal = [...new Set(q.mal)].filter((m) => m !== q.ok).slice(0, curso.opciones - 1);
    if (mal.length < curso.opciones - 1) continue;
    vistas.add(huella);
    const puesto = z.n(0, curso.opciones - 1);
    const lista = [...mal];
    lista.splice(puesto, 0, q.ok);
    salida.push({
      clave: "ABCD"[puesto]!,
      enunciado: q.enunciado,
      alternativas: Object.fromEntries(lista.map((x, k) => ["ABCD"[k]!, x])),
      solucion: q.solucion,
      imagenUrl: q.figura ?? null,
      huella
    });
  }
  return salida;
}
