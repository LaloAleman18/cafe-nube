# Café Nube

PWA en español para tomar pedidos de cafetería, recogerlos o consumirlos en mesa. El precio se expresa en MXN. El cobro se realizara en el locaaaaal.

## Arranque local

Requisitos: Git, Docker con contenedores Linux y Docker Compose v2.20 o superior. El generador opcional de configuración requiere Node 20 o superior. Desde la raíz del proyecto, después de clonar:

```sh
node scripts/init-env.mjs
docker compose -f compose.local.yml up -d --build --wait
docker compose -f compose.local.yml ps
```

El primer comando crea un archivo privado `.env`, con claves aleatorias y la cuenta local `admin@cafe.local`. Ejecútalo una sola vez. También puedes copiar `.env.example` y completar los valores a mano. Abre [la aplicación](http://localhost:8080), [Swagger UI](http://localhost:8080/swagger-ui.html) o [el contrato JSON](http://localhost:8080/v3/api-docs). Si cambias `HTTP_PORT`, usa ese puerto en los enlaces y en `CORS_ORIGINS`. Para detener el proyecto conservando pedidos: `docker compose -f compose.local.yml down`. Para volver a abrirlo: `docker compose -f compose.local.yml up -d --wait`.

### Probar los tres roles

1. Agrega un latte y un croissant. El total inicial es $110 MXN. Elige una modalidad y, para consumo en local, indica la mesa si la conoces.
2. Pulsa **Continuar pedido**, crea una cuenta con correo y contraseña de al menos 12 caracteres y confirma el carrito. **Mis pedidos** muestra el folio que devolvió la API.
3. Registra otra cuenta. Entra como administrador con los datos del archivo local, abre **Administrar → Usuarios** y asígnale el rol de empleado.
4. Inicia sesión como empleado. En **Pedidos** cambia el pedido a **En preparación**, **Listo** y **Entregado**. El cliente ve el cambio con **Actualizar**. Desde **Recibido** o **En preparación** se permite **Cancelado**. Entregado y cancelado son finales.
5. En **Administrar** puedes crear, editar y eliminar categorías y productos, ajustar precios e imágenes, ocultar productos y activar o desactivar usuarios. Un producto vendido conserva su referencia histórica y se puede ocultar. El registro público siempre crea clientes.

## Arquitectura y trabajo en paralelo

| Responsable | Archivos | Contrato |
| --- | --- | --- |
| Frontend y PWA | `frontend/src`, `public`, `scripts/sw.mjs` | React y TypeScript consumen JSON en `/api`. El service worker precarga archivos estáticos versionados. |
| Backend, seguridad y datos | `backend/src/main/java/mx/cafenube`, `resources/db/mysql` | Spring Boot 3.5, Java 21, JDBC, Spring Security y Flyway. MySQL 8.0 guarda cuentas, catálogo y pedidos. |
| DevOps e integración | Dockerfiles, Compose y guía de Jenkins | NGINX sirve la PWA y reenvía la API por el mismo origen. Solo se publica el puerto web. |

El nombre se configura con `APP_NAME`; reconstruye el frontend para aplicarlo a la interfaz y al manifiesto. La base conserva el precio y nombre de cada línea al confirmar. El servidor calcula el total y valida disponibilidad, cantidades, rol y propietario. Los cambios de estado se serializan por pedido y la creación es transaccional. El JWT HS256 expira en una hora; la aplicación mantiene el token en la sesión de la pestaña. La API lee el rol y el estado actuales del usuario en cada petición autenticada.

## Variables

| Variable | Uso |
| --- | --- |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base, usuario y contraseña por entorno. MySQL usa los valores al inicializar el volumen. Una rotación posterior exige cambiar también la cuenta dentro de MySQL. |
| `MYSQL_ROOT_PASSWORD` | Clave administrativa de MySQL, distinta de DB_PASSWORD; usada en respaldos, nunca por la aplicación. |
| `DATABASE_URL` | Compose construye la URL JDBC con el servicio interno `db`. Para ejecutar el JAR fuera de Compose, define esta URL junto con las variables de acceso. |
| `JWT_SECRET` | Base64 de al menos 32 bytes aleatorios. Rotar esta clave invalida sesiones. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Alta del administrador inicial. Correo nuevo y contraseña de 12 caracteres o más, máximo 72 bytes. El arranque conserva las cuentas existentes. Tras el alta puedes vaciar ambos campos. |
| `HTTP_PORT`, `BIND_ADDRESS` | Puerto y dirección publicados. Por defecto `8080` y `127.0.0.1`. |
| `APP_NAME`, `CORS_ORIGINS` | Marca compilada y orígenes exactos separados por comas. Incluye esquema y puerto cuando corresponda. |
| `VITE_BASE_PATH`, `VITE_API_BASE` | Prefijos de compilación del frontend. Para el proxy de esta instalación usa `/pro-3/` y `/pro-3-api`, respectivamente. Reconstruye la imagen al cambiarlos. |
| `API_DOCS` | Habilita Swagger y OpenAPI. Usa `false` en producción si el contrato debe permanecer privado. |
| `IMAGE_TAG` | Etiqueta local por omisión. Jenkins fija entorno, SHA y número de ejecución. |
| `DEV_API_ORIGIN` | Destino del proxy de Vite en desarrollo. Por defecto `http://localhost:8080`. |

## Contrato de la API

[Contrato por endpoint y ejemplos](docs/api.md). El esquema ejecutable con tipos y restricciones está en `/v3/api-docs`. Swagger admite autenticación Bearer. La fecha de negocio usa `America/Mexico_City`.

## Desarrollo y pruebas

```sh
cd frontend
npm ci
npm test
npm run build
npm run dev
```

Para desarrollo de interfaz deja el stack en marcha y apunta `DEV_API_ORIGIN` al puerto publicado de NGINX. El service worker se genera en el build de producción. El menú y las operaciones de cuenta y pedidos necesitan red. Al perder conexión aparece el aviso en pantalla y, al recargar sin red tras una visita previa, se abre la página offline. El carrito es temporal y se pierde al recargar. Un reintento en la misma pantalla reutiliza la clave del pedido. El navegador necesita HTTPS o localhost para instalar la PWA.

```sh
cd backend
mvn test
mvn package
```

Maven requiere un JDK 21. En Docker las etapas de construcción ejecutan Vitest y JUnit. En Linux, después de construir las imágenes, `IMAGE_TAG=local bash ci/integration.sh` inicia un stack MySQL desechable y verifica registro, roles, catálogo, pedidos, fechas y reintentos; elimina exclusivamente su propio volumen al terminar. Requiere Bash y Docker, sin Python instalado en el host. El historial devuelve hasta 100 pedidos recientes por filtro.

Si tu equipo usa inspección HTTPS, solicita al administrador de red su certificado raíz público en PEM. Define `BUILD_CA_FILE` con la ruta al PEM y construye con `docker compose -f compose.local.yml -f compose.build-ca.yml build`. Después usa `docker compose -f compose.local.yml up -d --no-build --wait`. El certificado entra únicamente en la etapa de construcción. No se desactiva la validación TLS.

## Ramas y despliegues

[Guía de Jenkins y promoción](docs/jenkins.md). El Jenkinsfile compartido implementa CI y despliegue para test y prod.

## Imágenes del menú

Fotografías servidas como archivos locales. Fuentes: [cafetería](https://images.unsplash.com/photo-1442512595331-e89e73853f31), [latte](https://images.unsplash.com/photo-1541167760496-1628856ab772), [croissant](https://images.unsplash.com/photo-1555507036-ab1f4038808a) y [tostada](https://images.unsplash.com/photo-1525351484163-7529414344d8). El administrador puede usar una imagen HTTPS o una ruta de `/media/`.


## Migración de datos

Consulta [la transición a MySQL](docs/migracion-mysql.md) antes del primer cambio en producción. Define MYSQL_ROOT_PASSWORD además de DB_PASSWORD. El nuevo volumen es mysql_datos.
