import type { UserRole } from "@cumbre/types";
import { ForbiddenError, UnauthorizedError } from "./errors.js";
import type { AuthenticatedRequestActor } from "./http.js";

/** Quien hace la peticion, con su institucion ya resuelta. */
export interface InstitutionActor {
  userId: string;
  tenant: string;
  roles: UserRole[];
  displayName?: string;
}

/**
 * Saca al actor de la sesion y exige que traiga institucion.
 *
 * Si falta, se corta. Seguir con un valor por defecto pondria a esa persona a
 * leer los datos de otra academia, que es justo lo que se quiere evitar.
 */
export function requireInstitutionActor(
  auth: AuthenticatedRequestActor | null
): InstitutionActor {
  if (!auth?.userId) {
    throw new UnauthorizedError();
  }

  if (!auth.tenant) {
    throw new ForbiddenError("La sesión no indica a qué institución pertenece.");
  }

  return {
    userId: auth.userId,
    tenant: auth.tenant,
    roles: auth.roles,
    displayName: auth.displayName
  };
}

export function isAdministrator(actor: InstitutionActor): boolean {
  return actor.roles.includes("administrator");
}

export function isStaff(actor: InstitutionActor): boolean {
  return isAdministrator(actor) || actor.roles.includes("teacher");
}
