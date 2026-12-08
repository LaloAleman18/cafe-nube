# Verificación local — 7 de diciembre de 2026

Base: `origin/prod`, commit `03383d3a33fe37f562dae0739f04e033a67b5e00`. Rama de trabajo: `feature/mysql-testing`. No se modificaron main ni las ramas remotas. No se publicó ni se desplegó en EC2.

## Resultados

- Backend: `mvn clean verify` en el Dockerfile; 2 pruebas JUnit aprobadas y JAR generado.
- Frontend: 4 pruebas Vitest aprobadas, TypeScript y build Vite correctos en Docker.
- MySQL 8.4 real: Flyway 11.15.0 aplica las tres migraciones en un volumen vacío. También valida el esquema existente al reiniciar; servicios saludables.
- `scripts/smoke.py`: menú, registro y login, autorización, propiedad, catálogo, importes, creación y reintento del pedido, filtros por estado y fecha, transiciones, rollback de un pedido inválido y desactivación de usuarios.
- `ci/integration.sh`: stack independiente, credenciales aleatorias y MySQL real. Ejecutado desde Windows con una adaptación externa únicamente de rutas temporales; elimina su propio volumen al finalizar.
- Importador: ensayo entre PostgreSQL y MySQL reales con datos sintéticos (1 cuenta, 3 categorías, 9 productos, 1 pedido y 1 línea). Dry-run y copia verificada fila por fila correctos, conservación de microsegundos/UTC, IDs y hashes; siguiente ID válido y rechazo de destino con cuentas existentes. No se utilizaron datos de producción.
- `ci/test-deploy.sh`: Docker simulado en Linux; despliegue de ambos entornos, respaldo, recuperación tras fallo, rechazo de puerto duplicado, rechazo de entorno no permitido y credenciales con finales de línea Windows.
- `git diff --check` sin errores. `.env` está ignorado; los secretos locales no aparecen en los archivos de cambio.

## Pendiente fuera del repositorio

No se ha ejecutado este Jenkinsfile en el Jenkins compartido. Confirmar agente Linux, plugins, Docker Compose, permisos y recursos para los dos entornos más el stack temporal de CI. Configurar RELEASE_ROOT privado, cafe-nube-test-env, cafe-nube-prod-env (incluido MYSQL_ROOT_PASSWORD), puerto y URL/rutas de testing y proxy. Confirmar los datos a conservar y ensayar la restauración del respaldo real antes del primer corte PostgreSQL → MySQL.

El rollback automático restaura imágenes y configuración de la release MySQL anterior; no revierte DDL ni convierte datos de MySQL a PostgreSQL. Las guías de Jenkins y migración describen la recuperación manual y la coordinación del primer corte.
