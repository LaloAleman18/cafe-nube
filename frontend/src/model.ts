export const brand = import.meta.env.VITE_APP_NAME || "Café Nube";
const API_BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/$/, "");
export const money = (n: number) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);
export type Role = "ADMIN" | "EMPLOYEE" | "CUSTOMER";
export type Session = { email: string; role: Role; token: string };
export type Product = {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  image: string;
  available: boolean;
};
export type Category = { id: number; name: string };
export type Menu = { categories: Category[]; products: Product[] };
export const states = {
  RECEIVED: "Recibido",
  PREPARING: "En preparación",
  READY: "Listo",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};
export type Status = keyof typeof states;
export const next: Record<Status, Status[]> = {
  RECEIVED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};
export type Receipt = {
  id: number;
  status: Status;
  mode: "PICKUP" | "DINE_IN";
  tableNumber: number | null;
  createdAt: string;
  total: number;
  items: { productId: number; name: string; price: number; quantity: number }[];
};
export type Cart = Record<number, number>;
export function adjust(cart: Cart, id: number, change: number): Cart {
  const result = { ...cart };
  const qty = Math.max(0, Math.min(99, (cart[id] || 0) + change));
  if (qty) result[id] = qty;
  else delete result[id];
  return result;
}
export async function api<T>(
  path: string,
  session?: Session | null,
  method = "GET",
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_BASE + "/" + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(session ? { Authorization: "Bearer " + session.token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Error("Sin conexión. Comprueba tu red antes de volver a intentar.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && session)
      window.dispatchEvent(new Event("session-expired"));
    throw Error(
      data.message ||
        {
          401: "Vuelve a iniciar sesión.",
          403: "Tu cuenta no tiene permiso para esta acción.",
        }[response.status] ||
        "No se pudo completar la operación.",
    );
  }
  const raw = await response.text();
  return (raw ? JSON.parse(raw) : undefined) as T;
}
