#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
target=${1:?Indica test o prod}
[[ "$target" == test || "$target" == prod ]] || exit 2
: "${RELEASE_ROOT:?Configura una ruta absoluta privada fuera del workspace}"
: "${ENV_FILE:?Falta la credencial del entorno}"
[[ "$RELEASE_ROOT" = /* && "$IMAGE_TAG" =~ ^$target-[0-9a-f]{40}-[0-9]+$ ]] || exit 2
mkdir -p "$RELEASE_ROOT"
exec 9>"$RELEASE_ROOT/cafe-nube.lock"
flock -n 9 || { echo 'Otro despliegue de Cafe Nube esta activo.' >&2; exit 1; }
root="$RELEASE_ROOT/$target"
mkdir -p "$root"
release=$(mktemp -d "$root/$IMAGE_TAG.XXXXXX")
# Acepta archivos de credenciales creados en Windows sin alterar sus valores.
sed 's/\r$//' "$ENV_FILE" > "$release/.env"
# Nombre fÃƒÂ­sico de la red comÃƒÂºn en la EC2.
grep -q '^ENV_DOCKER_NETWORK=' "$release/.env" || printf '\nENV_DOCKER_NETWORK=spendly-net\n' >> "$release/.env"
chmod 600 "$release/.env"
cp docker-compose.yml "$release/"
printf '%s\n' "$IMAGE_TAG" > "$release/sha"
old=$(readlink -f "$root/current" || true)
stack() {
    local dir=$1
    shift
    IMAGE_TAG="$(cat "$dir/sha")" docker compose -p "cafe-nube-$target" -f "$dir/docker-compose.yml" --env-file "$dir/.env" "$@"
}
# Requiere puerto y prefijos explicitos en ambas credenciales.
for setting in HTTP_PORT VITE_BASE_PATH VITE_API_BASE CORS_ORIGINS; do
    grep -Eq "^$setting=.+$" "$release/.env" || { echo "Falta $setting" >&2; exit 2; }
done
port=$(sed -n 's/^HTTP_PORT=//p' "$release/.env")
[[ "$port" =~ ^[0-9]+$ && "$port" -gt 0 && "$port" -lt 65536 ]] || exit 2
other=prod
[[ "$target" == prod ]] && other=test
if [[ -f "$RELEASE_ROOT/$other/current/.env" ]]; then
    other_port=$(sed -n 's/^HTTP_PORT=//p' "$RELEASE_ROOT/$other/current/.env")
    [[ "$port" != "$other_port" ]] || { echo 'Los entornos necesitan puertos distintos.' >&2; exit 2; }
fi
stack "$release" config -q
rollback() {
    trap - ERR INT TERM
    set +e
    stack "$release" stop frontend backend
    if [[ -f "$old/sha" ]]; then
        if stack "$old" up -d --no-build --wait --wait-timeout 240; then
            echo 'Version anterior recuperada.' >&2
        else
            stack "$old" stop frontend backend
            echo 'Recuperacion fallida. Aplicacion detenida. Revisar el respaldo.' >&2
        fi
    fi
    exit 1
}
trap rollback ERR INT TERM
if [[ -f "$old/sha" ]]; then
    stack "$old" stop frontend backend
    docker run --rm --network "$(sed -n 's/^ENV_DOCKER_NETWORK=//p' "$old/.env" | tail -1)" --env-file "$old/.env" --entrypoint sh mysql:8.0 -ec 'MYSQL_PWD="$DB_PASSWORD" mysqldump --no-tablespaces --set-gtid-purged=OFF --single-transaction -h spendly-mysql -u "$1" "$1"' sh "cafe-nube-$target" > "$release/pre-deploy.sql"
fi
stack "$release" up -d --no-build --wait --wait-timeout 240
stack "$release" exec -T frontend wget -qO /dev/null http://127.0.0.1/api/menu
ln -s "$release" "$root/.next-$$"
mv -Tf "$root/.next-$$" "$root/current"
echo "Entorno saludable: $target"
