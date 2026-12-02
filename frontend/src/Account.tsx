import { useState } from "react";
import { api, type Session } from "./model";
export function Account({ onSession }: { onSession: (s: Session) => void }) {
  const [signup, setSignup] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="panel account">
      <span className="eyebrow">MI CUENTA</span>
      <h1>{signup ? "Crea tu cuenta" : "Bienvenido de vuelta"}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          setBusy(true);
          setError("");
          try {
            onSession(
              await api<Session>(
                "auth/" + (signup ? "register" : "login"),
                null,
                "POST",
                data,
              ),
            );
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Correo electrónico
          <input
            type="email"
            name="email"
            autoComplete="email"
            maxLength={200}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 12 : 1}
            maxLength={72}
            required
          />
        </label>
        {signup && <small>Usa al menos 12 caracteres.</small>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {signup ? "Registrarme" : "Iniciar sesión"}
        </button>
      </form>
      <button
        className="link"
        onClick={() => {
          setSignup(!signup);
          setError("");
        }}
      >
        {signup ? "Ya tengo una cuenta" : "Crear una cuenta"}
      </button>
    </section>
  );
}
