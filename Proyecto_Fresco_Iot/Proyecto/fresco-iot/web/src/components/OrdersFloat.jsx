import { useState, useEffect, useRef } from "react";
import { collection, onSnapshot, updateDoc, doc, query, orderBy, where } from "firebase/firestore";
import { db } from "../firebase";
import { fmtPrecio } from "../utils/unidades";
import { formatFolio } from "../utils/folio";
import { ESTADOS, SIGUIENTE_ESTADO as SIGUIENTE } from "../utils/adminHelpers";
import { liberarEtiqueta } from "../utils/bodega";

function minutosDesde(ts) {
  if (!ts) return 9999;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return (Date.now() - d.getTime()) / 60000;
}

function fmtHora(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

function esMismoDia(ts, fecha) {
  if (!ts) return false;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.getFullYear()===fecha.getFullYear() && d.getMonth()===fecha.getMonth() && d.getDate()===fecha.getDate();
}

function reproducirAlerta() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 160, 320].forEach(delay => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = 900;
      gain.gain.setValueAtTime(0, ctx.currentTime + delay/1000);
      gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + delay/1000 + 0.05);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + delay/1000 + 0.28);
      osc.start(ctx.currentTime + delay/1000);
      osc.stop(ctx.currentTime + delay/1000 + 0.3);
    });
  } catch { /* sin audio disponible */ }
}

function mostrarNotif(pedido) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const lista = (pedido.productos||[])
    .map(p => `${p.cantidadSolicitada??1} ${p.unidadSolicitada??p.unidad} ${p.nombre}`)
    .join(", ");
  new Notification("Nuevo pedido — FRESCO-IoT", {
    body: `${pedido.clienteNombre}\n${lista}\nTotal: $${Number(pedido.total||0).toFixed(2)} MXN`,
    icon: "https://cdn-icons-png.flaticon.com/512/1046/1046784.png",
    tag: `pedido-${pedido.id}`,
  });
}

export default function OrdersFloat() {
  const [abierto, setAbierto]     = useState(false);
  const [pedidos, setPedidos]     = useState([]);
  const [filtro, setFiltro]       = useState("hoy"); // "hoy" | "pendientes" | "todos"
  const [nuevosIds, setNuevosIds] = useState(new Set());
  const idsRef         = useRef(null);
  const primeraCarga   = useRef(true);
  const hoy            = new Date();

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    // Solo los ultimos 30 dias: este panel es operativo (hoy/activos).
    // El historial completo vive en el panel Admin con "Cargar 30 dias mas".
    const corte = new Date();
    corte.setDate(corte.getDate() - 29);
    corte.setHours(0, 0, 0, 0);
    const q = query(
      collection(db,"pedidos"),
      where("creadoEn", ">=", corte),
      orderBy("creadoEn","desc")
    );
    return onSnapshot(q, snap => {
      const lista = snap.docs.map(d => ({ id:d.id, ...d.data() }));
      setPedidos(lista);

      if (primeraCarga.current) {
        idsRef.current = new Set(lista.map(p => p.id));
        primeraCarga.current = false;
        return;
      }
      const nuevos = lista.filter(p => !idsRef.current.has(p.id));
      if (nuevos.length > 0) {
        nuevos.forEach(p => { reproducirAlerta(); mostrarNotif(p); });
        setNuevosIds(prev => {
          const next = new Set(prev);
          nuevos.forEach(p => next.add(p.id));
          return next;
        });
        idsRef.current = new Set(lista.map(p => p.id));
        // Abrir panel automáticamente cuando llega pedido nuevo
        setAbierto(true);
      }
    });
  }, []);

  const avanzar = async (pedido) => {
    const sig = SIGUIENTE[pedido.estado];
    if (!sig) return;
    await updateDoc(doc(db,"pedidos",pedido.id), { estado: sig });
    if (sig === "entregado") await liberarEtiqueta(pedido.etiquetaUid);
  };

  const cancelar = (pedido) => {
    if (window.confirm("¿Cancelar este pedido?"))
      updateDoc(doc(db,"pedidos",pedido.id), { estado:"cancelado" })
        .then(() => liberarEtiqueta(pedido.etiquetaUid));
  };

  const limpiarNuevo = (id) => {
    setNuevosIds(prev => { const n = new Set(prev); n.delete(id); return n; });
  };

  // Filtrar pedidos según pestaña
  const visible = pedidos.filter(p => {
    if (filtro === "hoy")        return esMismoDia(p.creadoEn, hoy);
    if (filtro === "pendientes") return p.estado === "pendiente" || p.estado === "preparando";
    return true;
  });

  const pendCount   = pedidos.filter(p => p.estado === "pendiente").length;
  const nuevosCount = pedidos.filter(p => minutosDesde(p.creadoEn) < 10).length;
  const totalBadge  = pendCount + nuevosCount;

  return (
    <>
      {/* ── Overlay ── */}
      {abierto && (
        <div
          onClick={() => setAbierto(false)}
          style={{
            position:"fixed", inset:0, background:"rgba(0,0,0,.35)",
            zIndex:900, backdropFilter:"blur(2px)",
          }}
        />
      )}

      {/* ── Panel lateral ── */}
      <div style={{
        position: "fixed", top: 0, right: 0, bottom: 0,
        width: "min(420px, 100vw)",
        background: "#fff",
        borderLeft: "1px solid #f5ddc8",
        boxShadow: "-8px 0 40px rgba(0,0,0,.15)",
        zIndex: 901,
        display: "flex", flexDirection: "column",
        transform: abierto ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.35s cubic-bezier(0.16,1,0.3,1)",
      }}>

        {/* Header panel */}
        <div style={{
          background: "linear-gradient(135deg,#0f7b6c,#16a34a)",
          padding: "18px 20px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexShrink: 0,
        }}>
          <div>
            <div style={{ color:"#fff", fontWeight:800, fontSize:"16px", fontFamily:"'Space Mono',monospace" }}>
              Pedidos
            </div>
            <div style={{ color:"rgba(255,255,255,.75)", fontSize:"11px", letterSpacing:"1.5px", textTransform:"uppercase" }}>
              {visible.length} {filtro === "hoy" ? "hoy" : filtro === "pendientes" ? "activos" : "total"}
            </div>
          </div>
          <button onClick={() => setAbierto(false)} style={{
            background:"rgba(255,255,255,.2)", border:"none", borderRadius:"8px",
            color:"#fff", width:"34px", height:"34px", fontSize:"16px", cursor:"pointer",
            display:"flex", alignItems:"center", justifyContent:"center",
          }}>✕</button>
        </div>

        {/* Filtros */}
        <div style={{
          display:"flex", borderBottom:"1px solid #f5ddc8",
          background:"#fff8f3", flexShrink:0,
        }}>
          {[
            { key:"hoy",        label:"Hoy" },
            { key:"pendientes", label:"Activos" },
            { key:"todos",      label:"30 dias" },
          ].map(f => (
            <button key={f.key} onClick={() => setFiltro(f.key)} style={{
              flex:1, padding:"10px 8px", border:"none",
              background:"transparent",
              borderBottom: filtro===f.key ? "2px solid #f97316" : "2px solid transparent",
              color: filtro===f.key ? "#f97316" : "#9c7a5a",
              fontWeight: filtro===f.key ? 700 : 500,
              fontSize:"12px", cursor:"pointer", transition:"all .2s",
              fontFamily:"inherit",
            }}>{f.label}</button>
          ))}
        </div>

        {/* Lista de pedidos */}
        <div style={{ flex:1, overflowY:"auto", padding:"12px" }}>
          {visible.length === 0 ? (
            <div style={{ textAlign:"center", padding:"48px 20px", color:"#9c7a5a" }}>
              <div style={{ fontSize:"32px", marginBottom:"10px" }}></div>
              <p style={{ fontSize:"14px" }}>
                {filtro==="pendientes" ? "Sin pedidos activos" : "Sin pedidos hoy"}
              </p>
            </div>
          ) : (
            visible.map(pedido => {
              const est    = ESTADOS[pedido.estado] || ESTADOS.pendiente;
              const sig    = SIGUIENTE[pedido.estado];
              const esNuevo = nuevosIds.has(pedido.id) || minutosDesde(pedido.creadoEn) < 10;

              return (
                <div key={pedido.id}
                  onClick={() => esNuevo && limpiarNuevo(pedido.id)}
                  style={{
                    background: esNuevo ? "linear-gradient(135deg,#fff7ed,#fff)" : "#fff",
                    border: `1px solid ${esNuevo ? "#f97316" : "#f5ddc8"}`,
                    borderLeft: `4px solid ${esNuevo ? "#f97316" : est.color}`,
                    borderRadius:"12px", padding:"14px",
                    marginBottom:"10px",
                    animation: esNuevo ? "pulsoCard 2s ease-in-out infinite" : "none",
                  }}
                >
                  {/* Cabecera del pedido */}
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"8px" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                      <span style={{ fontFamily:"'Space Mono',monospace", fontSize:"12px", fontWeight:700, color:"#1c1008" }}>
                        #{formatFolio(pedido)}
                      </span>
                      {esNuevo && (
                        <span style={{
                          background:"#f97316", color:"#fff", fontSize:"9px", fontWeight:800,
                          padding:"2px 7px", borderRadius:"100px", letterSpacing:"1px",
                          animation:"blinky 1s ease-in-out infinite",
                        }}>NUEVO</span>
                      )}
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:"6px" }}>
                      <span style={{ fontSize:"11px", color:"#9c7a5a" }}>{fmtHora(pedido.creadoEn)}</span>
                      <span style={{
                        padding:"2px 9px", borderRadius:"100px", fontSize:"11px", fontWeight:700,
                        color: est.color, background: est.bg,
                      }}>{est.label}</span>
                    </div>
                  </div>

                  {/* Cliente */}
                  <div style={{ marginBottom:"8px" }}>
                    <div style={{ fontSize:"14px", fontWeight:700, color:"#1c1008" }}>
                      {pedido.clienteNombre}
                    </div>
                    <div style={{ fontSize:"12px", color:"#9c7a5a" }}>{pedido.clienteTelefono}</div>
                    <div style={{ fontSize:"11px", color:"#9c7a5a", marginTop:"2px" }}>{pedido.clienteDireccion}</div>
                  </div>

                  {/* Productos */}
                  <div style={{
                    background:"#f9f9f9", borderRadius:"8px", padding:"8px 10px",
                    marginBottom:"10px", fontSize:"12px", color:"#374151",
                  }}>
                    {(pedido.productos||[]).map((item,i) => (
                      <div key={i} style={{ display:"flex", justifyContent:"space-between", padding:"2px 0" }}>
                        <span style={{ flex:1 }}>{item.nombre}</span>
                        <span style={{ color:"#0f7b6c", fontWeight:700, marginRight:"8px" }}>
                          {item.cantidadSolicitada??1} {item.unidadSolicitada??item.unidad}
                        </span>
                        <span style={{ color:"#f97316", fontWeight:700 }}>
                          {fmtPrecio(item.precioLinea??item.precio*(item.cantidadSolicitada??1)*(item.factor??1))}
                        </span>
                      </div>
                    ))}
                    {pedido.requiereFactura && (
                      <div style={{ marginTop:"4px", fontSize:"11px", color:"#b45309",
                        background:"#fef3c7", borderRadius:"4px", padding:"2px 6px", display:"inline-block" }}>
                        Requiere factura · RFC: {pedido.facturacion?.rfc}
                      </div>
                    )}
                  </div>

                  {/* Total + acciones */}
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                    <span style={{ fontSize:"15px", fontWeight:800, color:"#1c1008" }}>
                      {fmtPrecio(pedido.total)}
                    </span>
                    <div style={{ display:"flex", gap:"6px" }}>
                      {sig && (
                        <button onClick={()=>avanzar(pedido)} style={{
                          padding:"6px 12px", border:"none", borderRadius:"8px",
                          background: ESTADOS[sig].color, color:"#fff",
                          fontSize:"12px", fontWeight:700, cursor:"pointer",
                          transition:"opacity .2s",
                        }}>→ {ESTADOS[sig].label}</button>
                      )}
                      {pedido.estado!=="cancelado"&&pedido.estado!=="entregado"&&(
                        <button onClick={()=>cancelar(pedido)} style={{
                          padding:"6px 10px", background:"rgba(239,68,68,.1)",
                          border:"1px solid rgba(239,68,68,.3)", borderRadius:"8px",
                          color:"#dc2626", fontSize:"12px", cursor:"pointer",
                        }}>✕</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── Botón flotante ── */}
      <button
        onClick={() => setAbierto(o => !o)}
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 899,
          width: "62px", height: "62px",
          borderRadius: "50%",
          background: "linear-gradient(135deg, #0f7b6c, #16a34a)",
          border: "none",
          color: "#fff",
          fontSize: "26px",
          cursor: "pointer",
          boxShadow: "0 6px 24px rgba(15,123,108,.45), 0 2px 8px rgba(0,0,0,.15)",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "transform .2s, box-shadow .2s",
        }}
        onMouseEnter={e => e.currentTarget.style.transform = "scale(1.08)"}
        onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
        title="Ver pedidos"
      >
       
        {totalBadge > 0 && (
          <span style={{
            position: "absolute", top: "-4px", right: "-4px",
            minWidth: "22px", height: "22px",
            background: "#ef4444", color: "#fff",
            borderRadius: "100px", fontSize: "11px", fontWeight: 800,
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "0 5px",
            border: "2px solid #fff",
            animation: nuevosCount > 0 ? "blinky 1s ease-in-out infinite" : "none",
          }}>
            {totalBadge}
          </span>
        )}
      </button>

      {/* ── Animaciones ── */}
      <style>{`
        @keyframes blinky {
          0%,100% { opacity:1; }
          50%      { opacity:0.45; }
        }
        @keyframes pulsoCard {
          0%,100% { box-shadow:0 0 0 0 rgba(249,115,22,0); }
          50%     { box-shadow:0 0 0 4px rgba(249,115,22,.2); }
        }
      `}</style>
    </>
  );
}
