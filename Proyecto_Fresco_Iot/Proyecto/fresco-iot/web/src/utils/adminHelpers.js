/* ────────────────────────────────────────────────────────────────────
   Constantes y helpers compartidos del panel de administración
──────────────────────────────────────────────────────────────────── */

/* ── Estados de pedido ── */
export const ESTADOS = {
  pendiente:  { label:"Pendiente",  color:"#f97316", bg:"rgba(249,115,22,.12)" },
  preparando: { label:"Preparando", color:"#3b82f6", bg:"rgba(59,130,246,.12)" },
  listo:      { label:"Listo",      color:"#22c55e", bg:"rgba(34,197,94,.12)"  },
  despachado: { label:"Despachado", color:"#8b5cf6", bg:"rgba(139,92,246,.12)" },
  entregado:  { label:"Entregado",  color:"#6b7280", bg:"rgba(107,114,128,.12)"},
  cancelado:  { label:"Cancelado",  color:"#ef4444", bg:"rgba(239,68,68,.12)"  },
};
/* Transiciones manuales. preparando -> listo exige asignar etiqueta NFC;
   listo -> despachado lo hace el ESP32 al pasar la caja por la compuerta. */
export const SIGUIENTE_ESTADO = { pendiente:"preparando", despachado:"entregado" };

export const UNIDADES  = ["kg","pieza","manojo","250g","bolsa","litro","domo","cono"];
export const ESTRELLAS = ["★★★★★","★★★★☆","★★★☆☆","★★☆☆☆","★☆☆☆☆"];
export const EMPTY_FORM = { nombre:"",categoria:"fruta",precio:"",precioOriginal:"",imagen:"",estrellas:"★★★★★",descripcion:"",stock:"",unidad:"kg" };

export function formatFecha(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("es-MX",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
}

export function esMismoDia(ts, fecha) {
  if (!ts) return false;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.getFullYear()===fecha.getFullYear() && d.getMonth()===fecha.getMonth() && d.getDate()===fecha.getDate();
}

/* Cuántos minutos desde que llegó el pedido */
export function minutosDesde(ts) {
  if (!ts) return 9999;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return (Date.now() - d.getTime()) / 60000;
}

/* Reproducir sonido de alerta (tono sintético, sin archivos externos) */
export function reproducirAlerta() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 150, 300].forEach(delay => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0, ctx.currentTime + delay / 1000);
      gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + delay / 1000 + 0.05);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + delay / 1000 + 0.3);
      osc.start(ctx.currentTime + delay / 1000);
      osc.stop(ctx.currentTime + delay / 1000 + 0.35);
    });
  } catch { /* sin audio disponible */ }
}

/* Mostrar notificación del navegador */
export function mostrarNotifNavegador(pedido) {
  if (!("Notification" in window)) return;
  const lista = (pedido.productos || [])
    .map(p => `${p.cantidadSolicitada ?? 1} ${p.unidadSolicitada ?? p.unidad} ${p.nombre}`)
    .join(", ");
  const mostrar = () => {
    new Notification("Nuevo pedido — FRESCO-IoT", {
      body: `${pedido.clienteNombre || "Cliente"}\n${lista}\nTotal: $${Number(pedido.total||0).toFixed(2)} MXN`,
      icon: "https://cdn-icons-png.flaticon.com/512/1046/1046784.png",
      tag:  `pedido-${pedido.id}`,
    });
  };
  if (Notification.permission === "granted") {
    mostrar();
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then(p => { if (p === "granted") mostrar(); });
  }
}
