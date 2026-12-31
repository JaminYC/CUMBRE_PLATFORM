import { errorResponse, fetchBackendData, successResponse } from "@/lib/backend-http";

/**
 * Paso hacia las rutas `/campus/docente` de learning_service, con el token de
 * la sesion. Quien puede ver que lo decide el servicio, no este archivo.
 */
type Contexto = { params: Promise<{ ruta: string[] }> };

async function pasar(contexto: Contexto, init?: RequestInit) {
  try {
    const { ruta } = await contexto.params;
    const camino = ruta.map(encodeURIComponent).join("/");
    return successResponse(await fetchBackendData<unknown>("learning", `/campus/docente/${camino}`, init));
  } catch (error) {
    return errorResponse(error);
  }
}

export function GET(_: Request, contexto: Contexto) {
  return pasar(contexto);
}

export async function POST(request: Request, contexto: Contexto) {
  return pasar(contexto, { method: "POST", body: (await request.text()) || "{}" });
}

export function DELETE(_: Request, contexto: Contexto) {
  return pasar(contexto, { method: "DELETE" });
}
