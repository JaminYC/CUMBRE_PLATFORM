/**
 * Dibujos de las preguntas de primaria, como SVG en texto.
 *
 * Van dentro de `imagenUrl` como data URI: no hay archivos que publicar aparte
 * ni que se queden sin subir. Son del mismo mundo que los juegos (panal, miel,
 * tinta gruesa sobre crema).
 */
const TINTA = "#17264d";
const MIEL = "#ffb52e";
const AQUA = "#6fd3c4";
const ROJO = "#e2432f";
const CREMA = "#fdf0d2";

function svg(ancho: number, alto: number, dentro: string) {
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho * 2}" height="${alto * 2}"><g stroke="${TINTA}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${dentro}</g></svg>`
    )
  );
}

const hex = (x: number, y: number, r: number, color: string) =>
  `<path fill="${color}" d="M${[0, 1, 2, 3, 4, 5]
    .map((i) => `${(x + r * Math.sin((i * Math.PI) / 3)).toFixed(1)} ${(y - r * Math.cos((i * Math.PI) / 3)).toFixed(1)}`)
    .join("L")}Z"/>`;

const rotulo = (x: number, y: number, t: string, n = 26) =>
  `<text x="${x}" y="${y}" font-family="Verdana,sans-serif" font-weight="700" font-size="${n}" text-anchor="middle" fill="${TINTA}" stroke="none">${t}</text>`;

/** Celdas de un panal: `llenas` con miel y el resto vacias. */
export function panal(total: number, llenas = total, porFila = 5, color = MIEL) {
  const filas = Math.ceil(total / porFila);
  let d = "";
  for (let i = 0; i < total; i++) {
    const f = Math.floor(i / porFila);
    d += hex(28 + (i % porFila) * 44, 30 + f * 50, 22, i < llenas ? color : "#fff");
  }
  return svg(porFila * 44 + 12, filas * 50 + 10, d);
}

/** Dos montones separados, para juntar o comparar. */
export function montones(a: number, b: number) {
  const uno = (n: number, x0: number, c: string) => {
    let d = "";
    for (let i = 0; i < n; i++) d += hex(x0 + (i % 3) * 44, 30 + Math.floor(i / 3) * 50, 22, c);
    return d;
  };
  const alto = Math.max(1, Math.ceil(Math.max(a, b) / 3)) * 50 + 10;
  return svg(320, alto, uno(a, 28, MIEL) + `<path d="M160 6V${alto - 6}" stroke-dasharray="2 12"/>` + uno(b, 206, AQUA));
}

export function filas(f: number, c: number) {
  let d = "";
  for (let i = 0; i < f; i++) for (let j = 0; j < c; j++) d += hex(26 + j * 42, 28 + i * 48, 20, MIEL);
  return svg(c * 42 + 10, f * 48 + 8, d);
}

export type Forma = "círculo" | "cuadrado" | "triángulo" | "rectángulo" | "hexágono" | "pentágono";

function trazo(forma: Forma, x: number, y: number, r: number, color: string) {
  if (forma === "círculo") return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  if (forma === "cuadrado") return `<path fill="${color}" d="M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z"/>`;
  if (forma === "rectángulo")
    return `<path fill="${color}" d="M${x - r * 1.5} ${y - r * 0.7}h${3 * r}v${1.4 * r}h${-3 * r}z"/>`;
  const n = forma === "triángulo" ? 3 : forma === "pentágono" ? 5 : 6;
  return `<path fill="${color}" d="M${Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return `${(x + r * Math.sin(a)).toFixed(1)} ${(y - r * Math.cos(a)).toFixed(1)}`;
  }).join("L")}Z"/>`;
}

export function forma(f: Forma, giro = 0, color = 0) {
  return svg(
    160,
    130,
    `<g transform="rotate(${giro} 80 65)">${trazo(f, 80, 65, 46, [MIEL, AQUA, ROJO, CREMA][color % 4]!)}</g>`
  );
}

const PIEZAS: [Forma, string][] = [
  ["círculo", MIEL],
  ["triángulo", AQUA],
  ["cuadrado", ROJO]
];

/** Una fila de piezas que se repite y termina en un hueco. */
export function patron(serie: number[]) {
  let d = "";
  serie.forEach((p, i) => (d += trazo(PIEZAS[p]![0], 30 + i * 56, 34, 20, PIEZAS[p]![1])));
  const x = 30 + serie.length * 56;
  d += `<path fill="#fff" stroke-dasharray="7 9" d="M${x - 22} 12h44v44h-44z"/>` + rotulo(x, 44, "?");
  return svg(x + 32, 68, d);
}

export function monedas(valores: number[]) {
  const d = valores
    .map((v, i) => {
      const r = v >= 5 ? 32 : v >= 2 ? 28 : 24;
      return `<circle cx="${40 + i * 74}" cy="42" r="${r}" fill="${v >= 2 ? MIEL : CREMA}"/>${rotulo(40 + i * 74, 51, String(v))}`;
    })
    .join("");
  return svg(valores.length * 74 + 8, 84, d);
}

export function reloj(hora: number, minuto: number) {
  const punta = (a: number, l: number) =>
    `${(90 + l * Math.sin((a * Math.PI) / 180)).toFixed(1)} ${(90 - l * Math.cos((a * Math.PI) / 180)).toFixed(1)}`;
  let d = `<circle cx="90" cy="90" r="82" fill="#fff"/>`;
  for (let i = 1; i <= 12; i++) {
    const [x, y] = punta(i * 30, 64).split(" ").map(Number);
    d += rotulo(x!, y! + 7, String(i), 19);
  }
  d += `<path stroke-width="8" d="M90 90L${punta((hora % 12) * 30 + minuto / 2, 34)}"/>`;
  d += `<path stroke="${ROJO}" stroke-width="5" d="M90 90L${punta(minuto * 6, 50)}"/><circle cx="90" cy="90" r="5" fill="${TINTA}"/>`;
  return svg(180, 180, d);
}

export function barra(pintadas: number, partes: number) {
  const w = 280 / partes;
  let d = "";
  for (let i = 0; i < partes; i++) d += `<path fill="${i < pintadas ? MIEL : "#fff"}" d="M${10 + i * w} 10h${w}v60h${-w}z"/>`;
  return svg(300, 80, d);
}

export function terreno(largo: number, ancho: number) {
  const k = Math.min(210 / largo, 120 / ancho);
  const [w, h] = [largo * k, ancho * k];
  return svg(
    w + 90,
    h + 50,
    `<path fill="${AQUA}" d="M10 10h${w}v${h}h${-w}z"/>${rotulo(10 + w / 2, h + 40, `${largo} m`, 20)}${rotulo(w + 50, h / 2 + 17, `${ancho} m`, 20)}`
  );
}

/** Plano de -5 a 5 con una estrella en un punto o con la recta y = mx + b. */
export function plano(que: { punto: [number, number] } | { recta: [number, number] }) {
  const p = (v: number) => 160 + v * 28;
  const q = (v: number) => 160 - v * 28;
  let d = `<path fill="#fff" d="M6 6h308v308h-308z"/><path stroke="#c3cbe0" stroke-width="1.5" d="`;
  for (let i = -5; i <= 5; i++) d += `M${p(i)} 12V308M12 ${q(i)}H308`;
  d += `"/><path d="M160 12V308M12 160H308"/>`;
  for (let i = -5; i <= 5; i++) {
    const n = i < 0 ? `−${-i}` : String(i);
    if (i) d += rotulo(p(i), 178, n, 14) + rotulo(149, q(i) + 5, n, 13);
  }
  if ("punto" in que) {
    const [x, y] = que.punto;
    const puntas = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 5 : 11;
      return `${(p(x) + r * Math.sin((i * Math.PI) / 5)).toFixed(1)} ${(q(y) - r * Math.cos((i * Math.PI) / 5)).toFixed(1)}`;
    });
    d += `<path fill="${MIEL}" stroke-width="3" d="M${puntas.join("L")}Z"/>`;
  } else {
    const [m, b] = que.recta;
    const corte = [(-5 - b) / m, (5 - b) / m].sort((a, c) => a - c);
    const x1 = Math.max(-5, corte[0]!);
    const x2 = Math.min(5, corte[1]!);
    d += `<path stroke="${ROJO}" stroke-width="5" d="M${p(x1).toFixed(1)} ${q(m * x1 + b).toFixed(1)}L${p(x2).toFixed(1)} ${q(m * x2 + b).toFixed(1)}"/>`;
  }
  return svg(320, 320, d);
}

/** Balanza en equilibrio: cajas con x a la izquierda y un numero a la derecha. */
export function balanza(izquierda: string, derecha: string) {
  return svg(
    320,
    150,
    `<path fill="none" d="M60 70L160 40L260 70M160 40V130M110 132H210"/><path fill="${MIEL}" d="M14 72h112v34H14z"/><path fill="${AQUA}" d="M206 72h100v34H206z"/>${rotulo(70, 97, izquierda, 20)}${rotulo(256, 97, derecha, 20)}`
  );
}
