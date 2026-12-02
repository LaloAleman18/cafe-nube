import { useEffect, useState } from "react";
import {
  api,
  money,
  states,
  next,
  type Status,
  type Receipt,
  type Session,
} from "./model";
export function History({ session }: { session: Session }) {
  const [orders, setOrders] = useState<Receipt[]>([]),
    [status, setStatus] = useState(""),
    [date, setDate] = useState(""),
    [revision, refresh] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const p = new URLSearchParams();
    if (status) p.set("status", status);
    if (date) p.set("date", date);
    setLoading(true);
    setError("");
    api<Receipt[]>("orders?" + p, session)
      .then((v) => {
        if (active) setOrders(v);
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
  }, [session, status, date, revision]);
  return (
    <section>
      <h1>
        {session.role === "CUSTOMER" ? "Mis pedidos" : "Pedidos del local"}
      </h1>
      <div className="filters">
        <label>
          Estado
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(states).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button onClick={() => refresh((n) => n + 1)}>Actualizar</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p>Cargando pedidos…</p>
      ) : !error && !orders.length ? (
        <p className="panel">No hay pedidos con estos filtros.</p>
      ) : (
        orders.map((o) => (
          <article key={o.id} className="panel receipt">
            <div className="spread">
              <h2>Pedido #{o.id}</h2>
              <strong className="chip">{states[o.status]}</strong>
            </div>
            <small>
              {new Date(o.createdAt).toLocaleString("es-MX", {
                timeZone: "America/Mexico_City",
              })}{" "}
              · {o.mode === "PICKUP" ? "Para recoger" : "En local"}{" "}
              {o.tableNumber && " · Mesa " + o.tableNumber}
            </small>
            {o.items.map((i) => (
              <p key={i.productId}>
                {i.quantity} × {i.name} <b>{money(i.quantity * i.price)}</b>
              </p>
            ))}
            <strong>Total {money(o.total)} MXN</strong>
            {session.role !== "CUSTOMER" && (
              <div className="actions">
                {next[o.status].map((s) => (
                  <button
                    key={s}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api(
                          "orders/" + o.id + "/status",
                          session,
                          "PATCH",
                          { status: s as Status },
                        );
                        refresh((n) => n + 1);
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {states[s]}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}
