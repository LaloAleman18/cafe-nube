import { describe, expect, it } from "vitest";
import { adjust, money, next } from "./model";
describe("Carrito", () => {
  it("preserva el carrito previo y elimina al llegar a cero", () => {
    const cart = { 1: 1 };
    expect(adjust(cart, 1, -1)).toEqual({});
    expect(cart).toEqual({ 1: 1 });
  });
  it("limita unidades a 99", () =>
    expect(adjust({ 2: 99 }, 2, 1)).toEqual({ 2: 99 }));
  it("conserva los centavos", () => expect(money(49.5)).toContain("49.50"));
});
it("los estados finales no ofrecen acciones", () => {
  expect(next.CANCELLED).toEqual([]);
  expect(next.DELIVERED).toEqual([]);
});
