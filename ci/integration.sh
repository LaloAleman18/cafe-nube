#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
: "${IMAGE_TAG:?Primero construye las imagenes con IMAGE_TAG}"
config=$(mktemp)
project="cafe-nube-ci-$$-$(date +%s)"
compose() { docker compose -p "$project" --env-file "$config" -f docker-compose.yml "$@"; }
cleanup() {
    local result=$?
    trap - EXIT
    compose down -v --remove-orphans >/dev/null || true
    rm -f "$config"
    exit "$result"
}
trap cleanup EXIT
secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
export ADMIN_EMAIL=smoke@example.invalid ADMIN_PASSWORD="$(secret)"
# Variables aisladas: nunca usar cuentas o bases de test/prod en este stack.
export DB_NAME=cafeteria DB_USER=cafeteria DB_PASSWORD="$(secret)" MYSQL_ROOT_PASSWORD="$(secret)"
export JWT_SECRET="$(secret)" HTTP_PORT=0 BIND_ADDRESS=127.0.0.1
export CORS_ORIGINS=http://localhost API_DOCS=false VITE_BASE_PATH=/ VITE_API_BASE=/api
compose up -d --no-build --wait --wait-timeout 240
docker run --rm --network "${project}_default" \
    -e ADMIN_EMAIL -e ADMIN_PASSWORD -v "$PWD/scripts:/checks:ro" \
    python:3.12-alpine python /checks/smoke.py http://frontend
