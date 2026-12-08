# Jenkins y entornos MySQL

El Jenkinsfile compartido ejecuta CI en contenedores y despliega según la rama real del checkout. Los jobs usan el repositorio y el Script Path Jenkinsfile. Configura cafe-nube-test con */test y cafe-nube-prod con */prod. Activa GitHub hook trigger for GITScm polling en ambos jobs.

## Requisitos de la EC2

El agente que ejecuta cada job debe controlar Docker en el host de destino. Restringe ambos jobs a ese agente en Jenkins. Instala Docker Compose v2 con --wait, Bash, flock y coreutils. Los contenedores CI ejecutan con el UID de Jenkins para conservar permisos del workspace. Cada job necesita Pipeline, Git, Credentials Binding y Timestamper. El agente debe poder descargar las imágenes Maven, Node, MySQL y Python de las pruebas. Antes del despliegue se ejecuta Integracion MySQL en un proyecto desechable con credenciales aleatorias; no usa datos de test/prod.

Configura RELEASE_ROOT como variable de nodo con una ruta absoluta privada, persistente y escribible por Jenkins, fuera del workspace. Restringe esa carpeta a Jenkins, pues conserva archivos .env y respaldos. Configura retención de releases, imágenes y respaldos conservando la versión activa y la anterior.

Crea dos Secret file con los IDs cafe-nube-test-env y cafe-nube-prod-env. Cada uno incluye las variables de .env.example. MYSQL_ROOT_PASSWORD y DB_PASSWORD son secretos distintos. JWT_SECRET y credenciales de administrador deben ser propios de cada entorno. Las contraseñas de MySQL se aplican al inicializar el volumen.

Incluye explícitamente HTTP_PORT, VITE_BASE_PATH, VITE_API_BASE y CORS_ORIGINS en cada credencial. El puerto de testing y sus rutas públicas deben acordarse con el administrador del proxy. Producción utiliza 3003, /pro-3/, /pro-3-api y https://victorbrito.duckdns.org. Configura BIND_ADDRESS según el acceso desde el proxy y API_DOCS=false. El nombre de base puede ser cafeteria en ambos entornos porque los contenedores y volúmenes son independientes.

## Despliegue y recuperación

Las imágenes se etiquetan con entorno, SHA y número de ejecución. Se construyen y prueban antes de reemplazar servicios. Los proyectos son cafe-nube-test y cafe-nube-prod. Cada uno crea su propio volumen mysql_datos. El script bloquea despliegues concurrentes y comprueba que los puertos de releases registradas difieran.

Tras el primer despliegue MySQL, cada actualización detiene las escrituras de la aplicación y respalda MySQL antes de cambiar servicios. Usa --wait y comprueba el menú interno. Si falla, intenta recuperar las imágenes, el Compose y las variables de la release anterior. El job se marca fallido incluso si la recuperación funciona. En el primer fallo se detiene la aplicación nueva y se conserva el volumen.

Las migraciones futuras deben ser compatibles con el binario anterior. MySQL puede confirmar DDL parcialmente, por lo que un fallo de migración requiere revisar su estado y restaurar el respaldo en una base separada antes de volver a servir tráfico. Un rollback entre PostgreSQL y MySQL requiere la transición manual descrita en migracion-mysql.md.

Para verificar primero en test, revisa y publica la rama de trabajo a test cuando esté autorizada. Comprueba CI, Deploy testing, /api/menu interno, la URL pública y una compra. Después promueve ese código probado a prod. La aprobación de publicación y del primer cambio de base está pendiente.

## Recuperar una release MySQL anterior manualmente

Usa el mismo agente y el bloqueo de despliegue; pausa los jobs durante una recuperación manual. Selecciona una carpeta de release conocida y revisa antes si sus migraciones son compatibles con el esquema actual. El procedimiento siguiente no restaura la base:

```bash
export RELEASE_ROOT=/ruta/privada/configurada/en/jenkins
target=test  # prod solo para una recuperación de producción autorizada
previous=/ruta/absoluta/de/la/release/anterior
exec 9>"$RELEASE_ROOT/cafe-nube.lock"
flock -n 9 || exit 1
export IMAGE_TAG="$(cat "$previous/sha")"
docker compose -p "cafe-nube-$target" --env-file "$previous/.env" -f "$previous/docker-compose.yml" up -d --no-build --wait --wait-timeout 240
# Solo después de comprobar salud y datos:
ln -s "$previous" "$RELEASE_ROOT/$target/.recovered"
mv -Tf "$RELEASE_ROOT/$target/.recovered" "$RELEASE_ROOT/$target/current"
```

Si el esquema no es compatible, conserva la aplicación detenida. Restaura `pre-deploy.sql` en una base separada y verifica los datos antes de dirigir la aplicación a ella; no sobrescribas el volumen activo ni ejecutes `down -v`. Este paso requiere coordinación con el responsable de los datos.

## Promover cambios después de su aprobación

`main` se conserva como referencia estable y `develop` como integración sin despliegue automático. Esta corrección se prepara en `feature/mysql-testing`, creada desde `origin/prod`. Revisa el diff y confirma los cambios en esa rama antes de promoverlos. Los siguientes comandos son para ejecutarse después de la autorización, con el árbol limpio:

```bash
git fetch origin
git switch test
git pull --ff-only origin test
git merge --no-ff feature/mysql-testing
git push origin test
```

El push debe disparar `cafe-nube-test`. Verifica Backend CI, Frontend CI, Integracion MySQL y Deploy testing; visita la URL acordada y crea un pedido. Si falla, conserva `prod` sin cambios. Solo después de aprobar testing y terminar el respaldo/ensayo de datos y la preparación del primer corte:

```bash
git switch prod
git pull --ff-only origin prod
git merge --no-ff test
git push origin prod
```

El segundo push dispara `cafe-nube-prod`. Ningún comando de esta guía ha sido ejecutado como parte de la corrección local.

Configuración actual: test y prod usan el servidor compartido spendly-mysql:3306 en la red externa app-net (ENV_DOCKER_NETWORK=spendly-net en EC2). Cada proyecto usa su nombre Compose como esquema y usuario, con DB_PASSWORD de su credencial. Docker Compose de despliegue administra solo frontend y backend. compose.local.yml conserva MySQL 8.0 aislado para desarrollo y CI.
