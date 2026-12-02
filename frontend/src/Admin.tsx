import { useEffect, useState } from "react";
import { api, type Menu, type Product, type Session, type Role } from "./model";
type User = { id: number; email: string; role: Role; active: boolean };
const blank = {
  id: 0,
  categoryId: 0,
  name: "",
  description: "",
  image: "",
  price: 0,
  available: true,
};
export function Admin({
  session,
  changed,
}: {
  session: Session;
  changed: () => void;
}) {
  const [menu, setMenu] = useState<Menu>({ products: [], categories: [] }),
    [users, setUsers] = useState<User[]>([]),
    [p, edit] = useState<Product>(blank),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rev, reload] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([
      api<Menu>("admin/menu", session),
      api<User[]>("admin/users", session),
    ])
      .then(([m, u]) => {
        if (active) {
          setMenu(m);
          setUsers(u);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [session, rev]);
  async function save(path: string, method: string, data?: unknown) {
    setBusy(true);
    setError("");
    try {
      await api("admin/" + path, session, method, data);
      reload((n) => n + 1);
      changed();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>Administración</h1>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        <div className="admin-grid">
          <section className="panel">
            <h2>Productos</h2>
            <label>
              Seleccionar producto
              <select
                value={p.id}
                onChange={(e) =>
                  edit(
                    menu.products.find((x) => x.id === +e.target.value) ||
                      blank,
                  )
                }
              >
                <option value={0}>Nuevo producto</option>
                {menu.products.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const { id, ...rest } = p;
                if (
                  await save(
                    "products" + (id ? "/" + id : ""),
                    id ? "PUT" : "POST",
                    rest,
                  )
                )
                  edit(blank);
              }}
            >
              <label>
                Nombre
                <input
                  required
                  maxLength={100}
                  value={p.name}
                  onChange={(e) => edit({ ...p, name: e.target.value })}
                />
              </label>
              <label>
                Categoría
                <select
                  required
                  value={p.categoryId || ""}
                  onChange={(e) => edit({ ...p, categoryId: +e.target.value })}
                >
                  <option value="">Elige categoría</option>
                  {menu.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Descripción
                <textarea
                  maxLength={400}
                  value={p.description}
                  onChange={(e) => edit({ ...p, description: e.target.value })}
                />
              </label>
              <label>
                Imagen (HTTPS o /media/)
                <input
                  maxLength={500}
                  value={p.image}
                  onChange={(e) => edit({ ...p, image: e.target.value })}
                />
              </label>
              <label>
                Precio MXN
                <input
                  type="number"
                  required
                  min=".01"
                  step=".01"
                  max="9999999.99"
                  value={p.price || ""}
                  onChange={(e) => edit({ ...p, price: +e.target.value })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={p.available}
                  onChange={(e) => edit({ ...p, available: e.target.checked })}
                />{" "}
                Disponible
              </label>
              <button className="primary">Guardar producto</button>
            </form>
            {!!p.id && (
              <button
                onClick={async () => {
                  if (
                    confirm("¿Eliminar este producto?") &&
                    (await save("products/" + p.id, "DELETE"))
                  )
                    edit(blank);
                }}
              >
                Eliminar producto
              </button>
            )}
          </section>
          <section className="panel">
            <h2>Categorías</h2>
            {[...menu.categories, { id: 0, name: "" }].map((c) => (
              <form
                key={c.id + ":" + c.name}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const name = new FormData(form).get("name");
                  if (
                    await save(
                      "categories" + (c.id ? "/" + c.id : ""),
                      c.id ? "PUT" : "POST",
                      { name },
                    )
                  )
                    form.reset();
                }}
              >
                <label>
                  {c.id ? "Nombre de categoría" : "Nueva categoría"}
                  <input
                    name="name"
                    defaultValue={c.name}
                    maxLength={80}
                    required
                  />
                </label>
                <div className="actions">
                  <button>{c.id ? "Guardar" : "Agregar"}</button>
                  {!!c.id && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("¿Eliminar esta categoría?"))
                          void save("categories/" + c.id, "DELETE");
                      }}
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              </form>
            ))}
          </section>
        </div>
        <section className="panel">
          <h2>Usuarios</h2>
          {users.map((u) => (
            <form
              key={u.id + u.role + u.active}
              className="filters"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void save("users/" + u.id, "PATCH", {
                  role: d.get("role"),
                  active: d.has("active"),
                });
              }}
            >
              <b>{u.email}</b>
              <label>
                Rol
                <select name="role" defaultValue={u.role}>
                  <option value="ADMIN">Administrador</option>
                  <option value="EMPLOYEE">Empleado</option>
                  <option value="CUSTOMER">Cliente</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={u.active}
                />{" "}
                Activo
              </label>
              <button disabled={u.email === session.email}>Guardar</button>
            </form>
          ))}
        </section>
      </fieldset>
    </section>
  );
}
