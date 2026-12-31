import { headers } from "next/headers";
import { marcaPorHost } from "@cumbre/brands";

export async function marcaActual() {
  return marcaPorHost((await headers()).get("host"));
}
