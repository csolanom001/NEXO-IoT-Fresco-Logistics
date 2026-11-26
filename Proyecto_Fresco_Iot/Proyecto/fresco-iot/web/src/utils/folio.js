import { doc, runTransaction } from "firebase/firestore";
import { db } from "../firebase";

/**
 * Devuelve el siguiente folio secuencial (entero) de forma atómica.
 * Usa un documento contador en Firestore: contadores/pedidos { ultimo: N }.
 * Si dos pedidos se crean al mismo tiempo, la transacción evita folios repetidos.
 * Lanza error si no se puede; el llamador decide si continúa sin folio.
 */
export async function getSiguienteFolio() {
  const ref = doc(db, "contadores", "pedidos");
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const actual = snap.exists() ? (snap.data().ultimo || 0) : 0;
    const siguiente = actual + 1;
    tx.set(ref, { ultimo: siguiente }, { merge: true });
    return siguiente;
  });
}

/**
 * Identificador visible del pedido.
 * Si tiene folio secuencial -> 8 dígitos con ceros (00000001).
 * Si es un pedido viejo sin folio -> se usa el id corto de Firestore (compatibilidad).
 */
export function formatFolio(pedido) {
  const f = pedido?.folio;
  if (f !== undefined && f !== null && Number.isFinite(Number(f))) {
    return String(Number(f)).padStart(8, "0");
  }
  return (pedido?.id || "").slice(0, 8).toUpperCase();
}
