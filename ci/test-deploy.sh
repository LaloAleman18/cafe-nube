#!/usr/bin/env bash
# Prueba de orquestacion: Docker simulado; no accede a servicios reales.
set -Eeuo pipefail
script=$(cd "$(dirname "$0")" && pwd)/deploy.sh
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/mock"
cat > "$tmp/mock/docker" <<'MOCK'
#!/usr/bin/env bash
set -eu
printf '%s %s\n' "$IMAGE_TAG" "$*" >> "$CALLS"
if [[ " $* " == *' up '* && "$IMAGE_TAG" == "${FAIL_TAG:-}" ]]; then exit 1; fi
if [[ " $* " == *' exec '* || " $* " == *' mysqldump '* ]]; then echo 'synthetic backup'; fi
MOCK
chmod +x "$tmp/mock/docker"
export PATH="$tmp/mock:$PATH" CALLS="$tmp/calls" RELEASE_ROOT="$tmp/releases" ENV_FILE="$tmp/env"
[[ "$(command -v docker)" == "$tmp/mock/docker" ]]
printf 'HTTP_PORT=3100\r\nVITE_BASE_PATH=/\r\nVITE_API_BASE=/api\r\nCORS_ORIGINS=http://localhost:3100\r\n' > "$ENV_FILE"
cd "$tmp"
touch docker-compose.yml
sha=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
export IMAGE_TAG="test-$sha-1"
bash "$script" test
old=$(readlink -f "$RELEASE_ROOT/test/current")
[[ -f "$old/sha" ]]
export IMAGE_TAG="test-$sha-2" FAIL_TAG="test-$sha-2"
if bash "$script" test; then echo 'Debio fallar' >&2; exit 1; fi
[[ "$(readlink -f "$RELEASE_ROOT/test/current")" == "$old" ]]
grep -q "test-$sha-1.*up -d --no-build --wait" "$CALLS"
grep -q 'synthetic backup' "$RELEASE_ROOT"/test/test-*-2.*/pre-deploy.sql
unset FAIL_TAG
export IMAGE_TAG="prod-$sha-1"
if bash "$script" prod; then echo 'No rechazo el puerto compartido' >&2; exit 1; fi
printf 'HTTP_PORT=3101\nVITE_BASE_PATH=/\nVITE_API_BASE=/api\nCORS_ORIGINS=http://localhost:3101\n' > "$ENV_FILE"
bash "$script" prod
grep -q 'cafe-nube-prod' "$CALLS"
grep -q 'cafe-nube-test' "$CALLS"
if bash "$script" develop; then echo 'No rechazo la rama' >&2; exit 1; fi
echo 'OK: entornos separados, backup, fallo, rollback y rechazo de puerto compartido'
