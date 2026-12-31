#!/usr/bin/env bash
#
# Aplica las migraciones a Cloud SQL desde tu maquina.
#
#   ./deploy/gcp/migrar.sh
#
# Cloud SQL no acepta conexiones directas desde internet. Google da un
# proxy que abre un tunel autenticado: se levanta en un puerto local, Prisma
# se conecta ahi como si la base estuviera al lado, y el proxy se encarga
# del resto.
#
# Se corre a mano y no al desplegar: aplicar cambios de esquema mientras hay
# gente conectada es como se pierden datos.

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$RAIZ"

source deploy/gcp/tunel.sh

# Antes de tocar el esquema, una copia. Los respaldos diarios no bastan: el
# ultimo puede ser de ayer. Si no se puede hacer, no se migra.
echo "── respaldo previo ──"
gcloud sql backups create --instance "${INSTANCIA_SQL}" --project "${PROYECTO}" \
  --description "antes de migrar $(date +%F_%H%M)"

echo ""
# tutor-engine entra en la lista aunque no sea un servicio.
#
# Tiene su propio esquema de Prisma —las sesiones y los turnos de conversacion
# del tutor— y se habia quedado fuera. El sintoma no aparecia hasta usar el
# tutor de verdad en produccion:
#
#   The table `public.tutor_turns` does not exist in the current database.
#
# El flujo de GitHub Actions si lo migraba; este guion no. Dos listas de lo
# mismo en dos sitios, y solo una estaba completa.
for SERVICIO in auth-service content-service learning-service tutor-engine; do
  echo "── migrando ${SERVICIO} ──"
  pnpm --filter "@cumbre/${SERVICIO}" db:migrate
done

echo ""
# Se siembran el temario y las rutas de aprendizaje, no las cuentas.
#
# La semilla de auth crea cuentas de demostracion con una clave conocida, y
# una es de direccion. Estuvo en esta lista: por eso al final se revisa si
# siguen activas en produccion.
#
# Son idempotentes: usan upsert sobre IDs fijos y solo borran los registros
# placeholder viejos. No tocan las cuentas de ninguna institucion.
for SERVICIO in learning-service content-service; do
  echo "── sembrando ${SERVICIO} ──"
  pnpm --filter "@cumbre/${SERVICIO}" db:seed
done

echo ""
# El temario oficial de la UNSA y el banco de preguntas.
#
# Van aparte de las semillas de demostracion porque son dato real, y en este
# orden porque las preguntas cuelgan de los temas: sembrarlas antes las
# descarta todas por "tema desconocido" sin dar ningun error.
#
# Estaban SOLO en .github/workflows/production-migrations.yml, que apunta a la
# infraestructura anterior —Supabase, con DATABASE_URL y DIRECT_URL separados
# por el pooler— y que nunca llego a ejecutarse. La misma trampa que ya conto
# el comentario de arriba sobre el tutor: dos listas de lo mismo en dos sitios
# y solo una completa. Aqui la de verdad es esta.
#
# "gauss" es el banco de primaria: temas y preguntas que solo ve esa academia.
for SEMILLA in temario preguntas gauss; do
  echo "── sembrando ${SEMILLA} ──"
  pnpm --filter "@cumbre/learning-service" "db:seed:${SEMILLA}"
done

echo ""
pnpm --filter "@cumbre/auth-service" db:cuentas revisar

echo ""
echo "════════════════════════════════════════════════════════════"
echo " Base lista. Ahora, para publicar los servicios:"
echo ""
echo "   ./deploy/gcp/desplegar.sh"
echo ""
echo " Y para la primera cuenta de una academia:"
echo ""
echo "   ./deploy/gcp/cuentas.sh direccion --institucion gauss \\"
echo "     --correo direccion@ejemplo.pe --nombre \"Nombre Apellido\""
echo "════════════════════════════════════════════════════════════"
