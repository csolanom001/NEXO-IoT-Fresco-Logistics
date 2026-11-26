/**
 * Tests de formatFolio — el identificador que ve el cliente y que
 * el admin usa para buscar pedidos. Un folio mal formateado rompe
 * la busqueda y la impresion de tickets.
 *
 * getSiguienteFolio requiere Firestore real (transaccion), por eso
 * aqui se mockea el modulo de firebase: solo se prueba la parte pura.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  runTransaction: vi.fn(),
}));

import { formatFolio } from "../folio.js";

describe("formatFolio", () => {
  it("folio numerico se muestra con 8 digitos", () => {
    expect(formatFolio({ folio: 36 })).toBe("00000036");
    expect(formatFolio({ folio: 1 })).toBe("00000001");
    expect(formatFolio({ folio: 12345678 })).toBe("12345678");
  });

  it("folio guardado como string tambien funciona", () => {
    expect(formatFolio({ folio: "36" })).toBe("00000036");
  });

  it("pedido viejo sin folio usa el id corto en mayusculas", () => {
    expect(formatFolio({ id: "abcdef1234567890" })).toBe("ABCDEF12");
  });

  it("folio no numerico cae al id (no truena)", () => {
    expect(formatFolio({ folio: "x", id: "abcdef1234567890" })).toBe("ABCDEF12");
  });

  it("pedido nulo o vacio devuelve cadena vacia (no truena)", () => {
    expect(formatFolio(null)).toBe("");
    expect(formatFolio({})).toBe("");
  });
});
