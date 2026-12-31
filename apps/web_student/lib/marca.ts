import { headers } from "next/headers";
import { marcaPorHost } from "@cumbre/brands";

export async function esCampusInfantil() {
  return marcaPorHost((await headers()).get("host")).campusAlumno === "infantil";
}
