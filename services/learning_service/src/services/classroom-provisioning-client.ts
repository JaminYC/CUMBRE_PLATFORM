import { DomainError } from "@cumbre/api-runtime";
import type { AuthSignupResponse } from "@cumbre/schemas";
import type { Logger } from "../utils/logger.js";

export class ClassroomProvisioningClient {
  constructor(
    private readonly authServiceUrl: string,
    private readonly logger: Logger
  ) {}

  async createStudentAccount(input: {
    displayName: string;
    email: string;
    credential: string;
    /** El token del docente: de el sale la institucion de la cuenta nueva. */
    authorization?: string;
  }) {
    /* Antes iba a /auth/signup, que es publico y no sabe quien pide el alta:
       el alumno importado nacia en "cumbre" y no en la academia. */
    const response = await fetch(`${this.authServiceUrl}/auth/users`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(input.authorization ? { authorization: input.authorization } : {})
      },
      body: JSON.stringify({
        email: input.email,
        credential: input.credential,
        displayName: input.displayName,
        requestedRole: "student"
      })
    });

    const payload = (await response.json()) as
      | { success: true; data: Pick<AuthSignupResponse, "user"> }
      | { success: false; error: { code: string; message: string } };

    if (!response.ok || !payload.success) {
      this.logger.error("Failed to provision student account", {
        status: response.status
      });
      if (response.status === 409) {
        throw new DomainError(
          `El correo ${input.email} ya tiene una cuenta. Usa otro o deja la columna vacía.`,
          "CONFLICT",
          409
        );
      }

      throw new Error(
        "Unable to provision the imported student account through auth_service."
      );
    }

    return payload.data.user;
  }
}
