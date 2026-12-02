# Contrato HTTP

Base `/api`. Los cuerpos son JSON. Para rutas protegidas envía `Authorization: Bearer <token>`. En Swagger, usa **Authorize** con el token obtenido en el login.

| Método y ruta | Acceso | Entrada y respuesta |
| --- | --- | --- |
| POST /auth/register | Público | `{email,password}` → 201 con `{token,email,role}`. |
| POST /auth/login | Público | Mismo cuerpo → sesión. |
| GET /menu | Público | `{categories,products}` con productos disponibles. Categoría: id y name. Producto: id, categoryId, name, description, image, price y available. |
| GET /admin/menu | ADMIN | Catálogo completo con productos ocultos. |
| POST /admin/categories, PUT o DELETE /admin/categories/{id} | ADMIN | Crear o editar con `{"name":"Bebidas"}`. DELETE sin cuerpo. |
| POST /admin/products, PUT o DELETE /admin/products/{id} | ADMIN | Para crear o editar, usar los campos del producto excepto id. |
| GET /admin/users | ADMIN | Arreglo de `{id,email,role,active}`. |
| PATCH /admin/users/{id} | ADMIN | `{"role":"EMPLOYEE","active":true}`. El administrador conserva su propio acceso. |
| POST /orders | CUSTOMER | Cuerpo de ejemplo debajo → 201 con recibo. |
| GET /orders | Autenticado | CUSTOMER ve sus pedidos. EMPLOYEE y ADMIN ven todos. Filtros opcionales `?status=READY&date=2026-12-01`. |
| PATCH /orders/{id}/status | EMPLOYEE, ADMIN | `{"status":"PREPARING"}` → recibo actualizado. |

### Crear un pedido

```json
{
  "requestId": "9d5e1fbe-19d8-43ad-baf6-b7af8cbb0cc9",
  "mode": "DINE_IN",
  "tableNumber": 4,
  "items": [{"productId": 1, "quantity": 2}]
}
```

Genera una UUID distinta por intención de compra. Si se interrumpe la conexión, reenvía la misma UUID y cuerpo. El servidor devuelve el recibo existente para esa cuenta y clave. La modalidad `PICKUP` requiere mesa nula u omitida. En `DINE_IN` es opcional entre 1 y 999. Máximo 50 productos distintos y 99 unidades por producto.

El recibo contiene `id, mode, tableNumber, status, createdAt, items, total`. Cada línea contiene `productId, name, price, quantity`. El precio es unitario en MXN. Solo se considera recibido al obtener la confirmación del servidor.

### Errores

400 para datos inválidos, 401 para credenciales inválidas o sesión caducada, 403 para permisos insuficientes, 404 para recursos ausentes y 409 para duplicados, referencias activas, productos indisponibles o transiciones inválidas. Los errores de negocio incluyen `message` en español. El frontend también traduce las respuestas de Spring Security sin cuerpo.

