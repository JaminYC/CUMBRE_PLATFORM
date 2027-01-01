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
  },
  {
    id: "robots",
    archivo: "/juegos/robots3d.html",
    nombre: "Escuela de Robots",
    texto: "Enséñale a un robot, descubre por qué se equivoca y atrápalo cuando inventa.",
    aprende: "Cómo funciona la inteligencia artificial y por qué revisarla",
    grupos: ["Mercado", "Puerto"],
    imagen: "/gauss/robots.webp"
  },
  {
    id: "cofres",
    archivo: "/juegos/cofres3d.html",
    nombre: "Cofres de la Llama",
    texto: "Equilibra la balanza y descubre qué número esconde cada cofre.",
    aprende: "Ecuaciones, entendiendo por qué funcionan",
    grupos: ["Puerto"],
    imagen: "/gauss/cofres.webp"
  },
  {
    id: "ruta",
    archivo: "/juegos/ruta3d.html",
    nombre: "Ruta Orbital",
    texto: "Traza rectas y parábolas para que la nave recoja los cristales.",
    aprende: "Coordenadas, rectas y parábolas",
    grupos: ["Puerto"],
    imagen: "/gauss/ruta.webp"
  }
] as const;

export type JuegoId = (typeof JUEGOS)[number]["id"];

export const GRUPOS = [
  { id: "Parque", edad: "4 y 5 años", imagen: "/gauss/v-parque.webp" },
  { id: "Bodega", edad: "6 a 8 años", imagen: "/gauss/v-bodega.webp" },
  { id: "Mercado", edad: "9 a 11 años", imagen: "/gauss/v-mercado.webp" },
  { id: "Puerto", edad: "12 años a más", imagen: "/gauss/v-puerto.webp" }
] as const;
