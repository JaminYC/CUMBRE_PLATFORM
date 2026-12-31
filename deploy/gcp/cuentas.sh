#!/usr/bin/env bash
#
# Cuentas de una institucion en la base de produccion.
#
#   ./deploy/gcp/cuentas.sh revisar
#   ./deploy/gcp/cuentas.sh direccion --institucion gauss --correo x@y.pe --nombre "Nombre Apellido"
#   ./deploy/gcp/cuentas.sh cerrar-demos

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

source deploy/gcp/tunel.sh

pnpm --filter "@cumbre/auth-service" db:cuentas "$@"
