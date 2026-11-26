/* ────────────────────────────────────────────────────────────────────
   BODEGA IoT — helpers compartidos (Realtime Database)
   Contrato con el firmware del ESP32 (firmware/fresco_iot):
     dispositivos/{id}/estado        ESP32 -> app   telemetria en vivo
     dispositivos/{id}/control       app -> ESP32   umbrales, modo, comandos
     dispositivos/{id}/ultimaLectura ESP32 -> app   UID leido en modo asignacion
     etiquetas/{UID}                 app asigna, ESP32 marca "en_ruta"
     despachos, rechazos, alertas    ESP32 -> app   bitacoras
──────────────────────────────────────────────────────────────────── */
import { ref, get, update, serverTimestamp } from "firebase/database";
import { doc, updateDoc, serverTimestamp as fsTimestamp } from "firebase/firestore";
import { rtdb, db } from "../firebase";
import { formatFolio } from "./folio";

export const DEVICE_ID = import.meta.env.VITE_DEVICE_ID || "fresco-01";
export const ONLINE_MS = 30000; // el ESP32 publica estado cada 10 s

export const rutaDispositivo = (sub = "") =>
  `dispositivos/${DEVICE_ID}${sub ? "/" + sub : ""}`;

export const normalizarUid = (s = "") => s.replace(/[^0-9a-f]/gi, "").toUpperCase();

export function setModoDispositivo(modo) {
  return update(ref(rtdb, rutaDispositivo("control")), { modo });
}

/* Deja la etiqueta disponible para otra caja. Nunca lanza: liberar es best-effort. */
export async function liberarEtiqueta(uid) {
  if (!uid) return;
  try {
    await update(ref(rtdb, `etiquetas/${uid}`), {
      estado: "libre", pedidoId: null, folio: null, liberadaTs: serverTimestamp(),
    });
  } catch (e) {
    console.warn("No se pudo liberar la etiqueta", uid, e);
  }
}

/* Devuelve null si la etiqueta se puede usar para este pedido, o un mensaje de error. */
export async function validarEtiqueta(uid, pedido) {
  const snap = await get(ref(rtdb, `etiquetas/${uid}`));
  const et = snap.val();
  if (!et || et.estado === "libre") return null;
  if (et.pedidoId === pedido.id) return null;
  return `La etiqueta ya esta en uso por el pedido #${et.folio || et.pedidoId}.`;
}

/* Vincula etiqueta y pedido. RTDB primero; si Firestore falla por rol dispositivo, respalda en RTDB. */
export async function asignarEtiqueta(uid, pedido) {
  const error = await validarEtiqueta(uid, pedido);
  if (error) throw new Error(error);

  await update(ref(rtdb, `etiquetas/${uid}`), {
    estado: "asignada",
    pedidoId: pedido.id,
    folio: formatFolio(pedido),
    asignadaTs: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, "pedidos", pedido.id), { estado: "listo", etiquetaUid: uid });
  } catch {
    await update(ref(rtdb, rutaDispositivo(`pedidos_estado/${pedido.id}`)), {
      estado: "listo",
      etiquetaUid: uid,
    });
  }
  if (pedido.etiquetaUid && pedido.etiquetaUid !== uid) await liberarEtiqueta(pedido.etiquetaUid);
}

/* Respaldo si el hardware falla durante una prueba: despacha sin pasar por la compuerta. */
export async function despacharManual(pedido) {
  try {
    await updateDoc(doc(db, "pedidos", pedido.id), {
      estado: "despachado", despachadoEn: fsTimestamp(), despachoManual: true,
    });
  } catch {
    await update(ref(rtdb, rutaDispositivo(`pedidos_estado/${pedido.id}`)), {
      estado: "despachado", despachoManual: true,
    });
  }
  if (pedido.etiquetaUid) {
    await update(ref(rtdb, `etiquetas/${pedido.etiquetaUid}`), {
      estado: "en_ruta", despachadoTs: serverTimestamp(),
    }).catch(() => {});
  }
}
