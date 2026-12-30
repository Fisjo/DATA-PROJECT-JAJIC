#!/usr/bin/env bash
# Deja la base de datos local lista para trabajar: reinicia el esquema, carga los datos ficticios
# y genera los PDFs de relleno en el bucket. Se puede ejecutar siempre que quieras volver al punto de partida.
#
# Uso (desde cualquier carpeta, en Git Bash, macOS o Linux):   bash db/cargar.sh
# ATENCIÓN: borra TODOS los datos de la base de datos local y los vuelve a crear. Solo desarrollo y demo.
# Si hay profes que no son ficticias, avisa y pide confirmación antes de borrar.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ -f .env ]; then set -a; . ./.env; set +a; fi
DB_USER="${POSTGRES_USER:-profes}"
DB_NAME="${POSTGRES_DB:-profes}"

if ! docker info >/dev/null 2>&1; then
    echo "Docker no está en marcha. Ábrelo y vuelve a ejecutar este script." >&2
    exit 1
fi

echo "▶ Levantando Postgres y el almacenamiento S3..."
docker compose up -d postgres s3 s3-init

echo "▶ Esperando a Postgres..."
for _ in $(seq 1 60); do
    docker compose exec -T postgres pg_isready -U "$DB_USER" -d "$DB_NAME" -q && break
    sleep 1
done
docker compose exec -T postgres pg_isready -U "$DB_USER" -d "$DB_NAME" -q || { echo "Postgres no responde" >&2; exit 1; }

psql() { docker compose exec -T -e PGOPTIONS="-c client_min_messages=warning" postgres psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -q "$@"; }

# Las profes ficticias tienen código F001, F002…; cualquier otra se ha dado de alta a mano o es real.
no_ficticias=0
hay_tabla=$(psql -At -c "SELECT to_regclass('public.profe') IS NOT NULL" </dev/null)
if [ "$hay_tabla" = "t" ]; then
    no_ficticias=$(psql -At -c "SELECT count(*) FROM profe WHERE codigo !~ '^F[0-9]{3}\$'" </dev/null)
fi
if [ "$no_ficticias" -gt 0 ]; then
    echo
    echo "⚠ ATENCIÓN: hay $no_ficticias profe(s) que no son ficticias en la base de datos."
    echo "  Si continúas se borrarán para siempre, con su progreso, sus documentos y sus PDFs del bucket."
    respuesta=""
    read -r -p "  Escribe BORRAR para borrarlo todo igualmente (cualquier otra cosa cancela): " respuesta || true
    if [ "$respuesta" != "BORRAR" ]; then
        echo "Cancelado: no se ha borrado nada." >&2
        exit 1
    fi
fi

echo "▶ Reiniciando el esquema (se borran los datos locales)..."
psql -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

for f in 00_schema.sql 01_referencia.sql 02_profes.sql 03_actividad.sql 04_ciudades.sql; do
    echo "▶ Ejecutando $f"
    psql < "db/$f"
done

echo "▶ Generando los PDFs de relleno en el bucket..."
docker compose run --rm --build pdfs

echo
echo "✔ Base de datos lista:"
psql -At -F ' · ' -c "SELECT 'profes: ' || (SELECT count(*) FROM profe), 'documentos: ' || (SELECT count(*) FROM documento), 'eventos: ' || (SELECT count(*) FROM evento), 'interacciones: ' || (SELECT count(*) FROM interaccion)"
echo "  Postgres:  localhost:${POSTGRES_PORT:-5432}  base ${DB_NAME}  usuario ${DB_USER}"
echo "  Consola S3: http://localhost:${S3_CONSOLE_PORT:-9001}/rustfs/console/  bucket ${S3_BUCKET:-documentos}"
