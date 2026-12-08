import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  brand,
  api,
  adjust,
  money,
  type Menu,
  type Session,
  type Cart,
  type Receipt,
} from "./model";
import { Icon } from "./Icons";
import { Account } from "./Account";
import { History } from "./History";
import { Admin } from "./Admin";
import "./style.css";
function App() {
  const [session, setSession] = useState<Session | null>(() => {
      try {
        return JSON.parse(sessionStorage.getItem("session") || "null");
      } catch {
        return null;
      }
    }),
    [page, go] = useState("menu");
  const [menu, setMenu] = useState<Menu>({ products: [], categories: [] }),
    [category, filter] = useState(0),
    [search, setSearch] = useState(""),
    [cart, setCart] = useState<Cart>({});
  const [mode, setMode] = useState("PICKUP"),
    [table, setTable] = useState(""),
    [revision, reload] = useState(0),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(navigator.onLine);
  const attempt = useRef({ signature: "", key: "" }),
    sending = useRef(false);
  useEffect(() => {
    const network = () => setOnline(navigator.onLine);
    const expired = () => {
      setSession(null);
      sessionStorage.removeItem("session");
      go("account");
      setNotice("Tu sesión terminó. Inicia sesión de nuevo.");
    };
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    window.addEventListener("session-expired", expired);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("session-expired", expired);
    };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api<Menu>("menu")
      .then((m) => {
        if (active) setMenu(m);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision, online]);
  const visible = menu.products.filter(
    (p) =>
      (!category || p.categoryId === category) &&
      p.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const lines = menu.products.filter((p) => cart[p.id]),
    count = lines.reduce((n, p) => n + cart[p.id], 0),
    total = lines.reduce((n, p) => n + cart[p.id] * p.price, 0);
  const add = (id: number, n: number) => setCart((c) => adjust(c, id, n));
  async function checkout() {
    if (!session) {
      go("account");
      return;
    }
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    const data = {
      mode,
      tableNumber: mode === "DINE_IN" && table ? Number(table) : null,
      items: lines.map((p) => ({ productId: p.id, quantity: cart[p.id] })),
    };
    try {
      const signature = JSON.stringify([session.email, data]);
      if (attempt.current.signature !== signature)
        attempt.current = { signature, key: crypto.randomUUID() };
      const order = await api<Receipt>("orders", session, "POST", {
        ...data,
        requestId: attempt.current.key,
      });
      attempt.current = { signature: "", key: "" };
      setCart({});
      setNotice("Pedido #" + order.id + " recibido.");
      go("orders");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  const navigate = (v: string) => {
    go(v);
    setNotice("");
    setError("");
  };
  return (
    <>
      <header>
        <div className="top">
          <button className="wordmark" onClick={() => navigate("menu")}>
            <span className="logo">
              <Icon name="brand" size={29} />
            </span>
            {brand}
          </button>
          <nav>
            <button
              className={page === "menu" ? "selected" : ""}
              onClick={() => navigate("menu")}
            >
              <Icon name="cup" />
              Menú
            </button>
            <button
              className={page === "orders" ? "selected" : ""}
              onClick={() => navigate(session ? "orders" : "account")}
            >
              <Icon name="history" />
              {session && session.role !== "CUSTOMER"
                ? "Pedidos"
                : "Mis pedidos"}
            </button>
            {session?.role === "ADMIN" && (
              <button onClick={() => navigate("admin")}>Administrar</button>
            )}
          </nav>
          <button
            className="login"
            onClick={() => {
              if (session) {
                setSession(null);
                sessionStorage.removeItem("session");
                setCart({});
                navigate("menu");
              } else navigate("account");
            }}
          >
            <Icon name="user" />
            {session ? "Salir" : "Iniciar sesión"}
          </button>
        </div>
      </header>
      <main>
        {!online && (
          <p role="alert">Sin conexión. Tu carrito sigue en esta pantalla.</p>
        )}
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button onClick={() => reload((n) => n + 1)}>Recargar menú</button>
          </p>
        )}
        {page === "account" ? (
          <Account
            onSession={(s) => {
              setSession(s);
              sessionStorage.setItem("session", JSON.stringify(s));
              navigate(s.role === "CUSTOMER" ? "menu" : "orders");
            }}
          />
        ) : page === "orders" && session ? (
          <History session={session} />
        ) : page === "admin" && session?.role === "ADMIN" ? (
          <Admin session={session} changed={() => reload((n) => n + 1)} />
        ) : (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">
                  <i /> CAFETERÍA DE BARRIO
                </span>
                <h1>El menú de la casa</h1>
                <p>Café, pan recién horneado y algo para comer.</p>
              </div>
            </section>
            <div className="layout">
              <section>
                <div className="spread heading">
                  <h2>Nuestra carta</h2>
                  <label className="search">
                    <Icon name="search" size={16} />
                    <input
                      aria-label="Buscar producto"
                      placeholder="Buscar producto"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                </div>
                <div className="tabs">
                  {[{ id: 0, name: "Todo" }, ...menu.categories].map((c) => (
                    <button
                      key={c.id}
                      className={category === c.id ? "active" : ""}
                      onClick={() => filter(c.id)}
                    >
                      {!c.id && <Icon name="grid" size={14} />} {c.name}
                    </button>
                  ))}
                </div>
                <div className="cards">
                  {visible.map((p) => (
                    <article className="product" key={p.id}>
                      {p.image ? (
                        <img src={p.image.startsWith("/media/") ? import.meta.env.BASE_URL + p.image.slice(1) : p.image} alt={p.name} />
                      ) : (
                        <div className="placeholder">
                          <Icon name="cup" size={42} />
                        </div>
                      )}
                      <div className="product-body">
                        <small className="eyebrow">
                          {
                            menu.categories.find((c) => c.id === p.categoryId)
                              ?.name
                          }
                        </small>
                        <h3>{p.name}</h3>
                        <p>{p.description}</p>
                        <div className="spread">
                          <strong>
                            {money(p.price)} <small>MXN</small>
                          </strong>
                          <button
                            className="round"
                            aria-label={"Agregar " + p.name}
                            disabled={
                              busy ||
                              Boolean(session && session.role !== "CUSTOMER")
                            }
                            onClick={() => add(p.id, 1)}
                          >
                            <Icon name="plus" size={17} />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                {!visible.length && (
                  <p>
                    {loading
                      ? "Cargando menú…"
                      : "No hay productos que mostrar."}
                  </p>
                )}
              </section>
              <aside className="panel basket">
                <div className="spread">
                  <h2>
                    <Icon name="bag" /> Tu pedido
                  </h2>
                  <span className="count">{count}</span>
                </div>
                {!lines.length ? (
                  <div className="empty">
                    <span>
                      <Icon name="bag" size={30} />
                    </span>
                    <b>Tu carrito está vacío</b>
                    <small>Agrega algo de nuestra carta.</small>
                  </div>
                ) : (
                  lines.map((p) => (
                    <div className="line" key={p.id}>
                      <b>{p.name}</b>
                      <div className="spread">
                        <span>
                          <button
                            disabled={busy}
                            aria-label={"Quitar " + p.name}
                            onClick={() => add(p.id, -1)}
                          >
                            −
                          </button>{" "}
                          {cart[p.id]}{" "}
                          <button
                            disabled={busy}
                            aria-label={"Sumar " + p.name}
                            onClick={() => add(p.id, 1)}
                          >
                            +
                          </button>
                        </span>
                        {money(cart[p.id] * p.price)}
                      </div>
                    </div>
                  ))
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void checkout();
                  }}
                >
                  <label>Modalidad</label>
                  <div className="mode">
                    {[
                      ["PICKUP", "bag", "Para recoger"],
                      ["DINE_IN", "local", "En local"],
                    ].map(([k, icon, v]) => (
                      <button
                        type="button"
                        key={k}
                        disabled={busy}
                        className={mode === k ? "chosen" : ""}
                        onClick={() => setMode(k)}
                      >
                        <Icon name={icon} size={15} />
                        {v}
                      </button>
                    ))}
                  </div>
                  {mode === "DINE_IN" && (
                    <label>
                      Mesa (opcional)
                      <input
                        type="number"
                        min="1"
                        max="999"
                        value={table}
                        onChange={(e) => setTable(e.target.value)}
                      />
                    </label>
                  )}
                  <div className="spread total">
                    <b>Total</b>
                    <strong>
                      {money(total)} <small>MXN</small>
                    </strong>
                  </div>
                  <button
                    className="primary checkout"
                    disabled={
                      !count ||
                      !online ||
                      busy ||
                      Boolean(session && session.role !== "CUSTOMER")
                    }
                  >
                    {busy
                      ? "Enviando…"
                      : session
                        ? "Confirmar pedido"
                        : "Continuar pedido"}
                    <Icon name="arrow" size={16} />
                  </button>
                </form>
              </aside>
            </div>
          </>
        )}
      </main>
      <footer>
        {brand} <span>Precios en pesos mexicanos</span>
      </footer>
    </>
  );
}
document.title = brand;
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    })
    .catch(() => {});
