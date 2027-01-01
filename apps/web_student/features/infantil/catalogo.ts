/** Los juegos publicados. `archivo` vive en la web publica de la academia. */
export const JUEGOS = [
  {
    id: "estacion",
    archivo: "/juegos/estacion3d.html",
    nombre: "Estación Panal",
    texto: "Arma celdas en filas para que ninguna abeja se quede fuera.",
    aprende: "Multiplicar como filas iguales",
    grupos: ["Bodega", "Mercado"],
    imagen: "/gauss/estacion.webp"
  },
  {
    id: "mercado",
    archivo: "/juegos/mercado3d.html",
    nombre: "Mercado Orbital",
    texto: "Carga cajas de 10, vuela al asteroide y equilibra la balanza.",
    aprende: "Decenas y sumas que valen lo mismo",
    grupos: ["Bodega", "Mercado"],
    imagen: "/gauss/mercado-juego.webp"
  },
  {
    id: "defensa",
    archivo: "/juegos/defensa3d.html",
    nombre: "Defensa Orbital",
    texto: "Dispara al meteorito que trae la respuesta y salva el panal.",
    aprende: "Sumas, restas, tablas y divisiones sin contar",
    grupos: ["Bodega", "Mercado"],
    imagen: "/gauss/defensa.webp"
  },
  {
    id: "pizzeria",
    archivo: "/juegos/pizzeria3d.html",
    nombre: "Pizzería de la Gata",
    texto: "Corta y reparte las pizzas: cada cliente pide su fracción.",
    aprende: "Fracciones: partirlas, compararlas y juntarlas",
    grupos: ["Bodega", "Mercado"],
    imagen: "/gauss/pizzeria.webp"
  },
  {
    id: "bodega",
    archivo: "/juegos/bodega.html",
    nombre: "La caja de la bodega",
    texto: "Busca productos que sumen justo lo que tiene el cliente.",
    aprende: "Sumar hasta un número exacto",
    grupos: ["Parque", "Bodega"],
    imagen: "/gauss/v-bodega.webp"
  }
] as const;

export type JuegoId = (typeof JUEGOS)[number]["id"];

export const GRUPOS = [
  { id: "Parque", edad: "4 y 5 años", imagen: "/gauss/v-parque.webp" },
  { id: "Bodega", edad: "6 a 8 años", imagen: "/gauss/v-bodega.webp" },
  { id: "Mercado", edad: "9 a 11 años", imagen: "/gauss/v-mercado.webp" }
] as const;
