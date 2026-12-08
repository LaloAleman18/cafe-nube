# Transición de PostgreSQL a MySQL

El motor nuevo es MySQL 8.4. Flyway carga db/mysql. Las migraciones históricas PostgreSQL permanecen en db/migration como referencia. Sus checksums y su tabla flyway_schema_history pertenecen a PostgreSQL y no se copian al destino MySQL.

## Antes de producción

Confirma si deben conservarse usuarios y pedidos. Identifica el proyecto y volumen PostgreSQL existentes mediante docker inspect, y registra el commit desplegado. Conserva el volumen original. El Compose nuevo usa mysql_datos y los jobs crean proyectos nuevos cafe-nube-test y cafe-nube-prod.

En una ventana acordada detén los servicios frontend y backend antiguos para impedir escrituras y toma un respaldo completo de PostgreSQL con pg_dump -Fc. Guarda el dump de forma privada y comprueba su restauración mediante pg_restore en una base PostgreSQL temporal. Comprueba las cinco tablas y sus conteos en la restauración. No uses down -v sobre el proyecto antiguo.

Crea MySQL con el Compose nuevo en un puerto libre. Para inicializar el esquema sin cuentas de bootstrap deja ADMIN_EMAIL y ADMIN_PASSWORD vacíos en este paso. Después del arranque de Flyway detén frontend y backend del destino antes de importar. El importador acepta solo destinos sin cuentas ni pedidos y reemplaza el catálogo de demostración en una transacción.

## Importación verificada

En un entorno Python aislado instala psycopg[binary], PyMySQL y cryptography (autenticación MySQL). Configura PG_DSN, MYSQL_HOST, MYSQL_PORT, DB_NAME, DB_USER y DB_PASSWORD mediante variables privadas. Conecta el importador desde una máquina o contenedor con acceso a las dos bases. Evita exponer sus puertos a Internet.

Ejecuta primero:
 
    python scripts/migrate-postgres.py

Revisa los conteos. Luego:
 
    python scripts/migrate-postgres.py --apply

Se conservan IDs, hashes BCrypt, UUID de reintento, importes, estados y fechas convertidas a UTC. Se compara cada fila del destino contra el snapshot de origen antes de confirmar. Un error revierte la importación. El origen se abre en modo solo lectura. Tras importar, la cuenta administrativa existente mantiene su contraseña. Arranca la aplicación MySQL y comprueba login, historial, totales y creación de un pedido antes de cambiar el proxy.

## Reversión del primer cambio

Antes de aceptar escrituras en MySQL puedes restaurar el tráfico a la versión PostgreSQL y su volumen original. Si MySQL ya recibió pedidos, primero detén escrituras, respalda ambos motores y reconcilia esos cambios antes de volver a PostgreSQL. El script de despliegue solo recupera automáticamente releases registradas del mismo entorno MySQL.

El primer corte desde el proyecto antiguo cafe-nube requiere coordinar su parada y liberar el puerto 3003. La prueba del job test debe usar un puerto libre independiente. Conserva la configuración e imágenes PostgreSQL anteriores para la reversión.

## Respaldo y restauración de ensayo

Ejemplo para ejecutar en Bash en el host que tiene los contenedores. Sustituye las variables por nombres verificados con `docker ps` y protege el directorio de respaldo:

```bash
umask 077
PG_CONTAINER=nombre_verificado_del_contenedor_postgres
RESTORE_CONTAINER=contenedor_postgres_temporal
docker exec "$PG_CONTAINER" sh -ec 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > postgres-before-mysql.dump
test -s postgres-before-mysql.dump
docker cp postgres-before-mysql.dump "$RESTORE_CONTAINER:/tmp/source.dump"
docker exec "$RESTORE_CONTAINER" sh -ec 'pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB" /tmp/source.dump'
```

La base de restauración debe estar vacía. Usa esa copia restaurada como `PG_DSN` para ensayar el importador y revisa cuentas, catálogo y pedidos antes del corte real. No copies `.env`, dumps o hashes de usuarios al repositorio.

Flyway se fija en 11.15.0 para reconocer MySQL 8.4; la versión heredada de Spring Boot 3.5 emitía una advertencia de compatibilidad. Referencia: https://github.com/flyway/flyway/issues/4168.
