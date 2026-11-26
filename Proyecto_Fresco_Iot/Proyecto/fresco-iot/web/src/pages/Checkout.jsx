import { useState } from "react";
import { collection, addDoc, serverTimestamp, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { getSiguienteFolio } from "../utils/folio";
import styles from "./Checkout.module.css";

/* ─── Anti-duplicado: "firma" de un pedido = productos + cantidades (ordenado) ── */
function firmaProductos(productos) {
  return (productos || [])
    .map(i => `${i.id || i.nombre}|${i.cantidadSolicitada ?? i.cantidad ?? 1}|${i.unidadSolicitada ?? i.unidad ?? ""}`)
    .sort()
    .join("§");
}

/* Busca un pedido idéntico del MISMO cliente, hecho HOY y no cancelado.
   Devuelve el pedido duplicado o null. Si algo falla, devuelve null (deja crear). */
async function buscarPedidoDuplicado(db, pedidoData) {
  const uid = pedidoData.clienteUid;
  if (!uid || uid === "anonimo") return null;
  try {
    // Solo filtro por cliente (no requiere índice compuesto); el resto se evalúa en JS.
    const snap = await getDocs(query(collection(db, "pedidos"), where("clienteUid", "==", uid)));
    const inicioDia = new Date(); inicioDia.setHours(0, 0, 0, 0);
    const firmaNueva = firmaProductos(pedidoData.productos);
    const hit = snap.docs.find(d => {
      const x = d.data();
      if (x.estado === "cancelado") return false;
      const fecha = x.creadoEn?.toDate ? x.creadoEn.toDate() : (x.creadoEn ? new Date(x.creadoEn) : null);
      if (!fecha || fecha < inicioDia) return false; // solo el mismo día
      return firmaProductos(x.productos) === firmaNueva;
    });
    return hit ? { id: hit.id, ...hit.data() } : null;
  } catch (e) {
    console.warn("No se pudo verificar duplicados:", e);
    return null;
  }
}

/* ─── Constantes de negocio ── */
const ZONA_ENTREGA   = "Zona local — te contactamos para coordinar horario";
const METODOS_PAGO   = [
  { val: "efectivo",     label: "Efectivo contra entrega" },
  { val: "transferencia", label: "Transferencia SPEI" },
];

/* ─── Step 1: Envío ── */
function StepEnvio({ data, onChange, onNext }) {
  const [err, setErr] = useState("");
  const validate = () => {
    if (!data.nombre||!data.apellido||!data.email||!data.telefono||!data.calle||!data.ciudad||!data.cp)
      return setErr("Por favor completa todos los campos.");
    if (!/\S+@\S+\.\S+/.test(data.email)) return setErr("Ingresa un correo válido.");
    if (data.cp.replace(/\D/g,"").length < 4) return setErr("Código postal inválido.");
    setErr(""); onNext();
  };
  return (
    <div className={styles.form}>
      {/* Banner zona + pago */}
      <div style={{
        background:"linear-gradient(135deg,#f0fdf4,#dcfce7)",
        border:"1px solid #86efac", borderRadius:"10px",
        padding:"12px 14px", marginBottom:"18px", fontSize:"13px",
      }}>
        <div style={{ fontWeight:700, color:"#15803d", marginBottom:"6px" }}>Zona de entrega</div>
        <div style={{ color:"#166534" }}>{ZONA_ENTREGA}</div>
        <div style={{ marginTop:"8px", fontWeight:700, color:"#15803d" }}>Forma de pago</div>
        <div style={{ display:"flex", gap:"8px", marginTop:"6px", flexWrap:"wrap" }}>
          {METODOS_PAGO.map(m => (
            <label key={m.val} style={{
              display:"flex", alignItems:"center", gap:"6px",
              padding:"6px 12px", borderRadius:"8px", cursor:"pointer",
              border: data.metodoPago===m.val ? "2px solid #16a34a" : "2px solid #bbf7d0",
              background: data.metodoPago===m.val ? "#dcfce7" : "#fff",
              fontWeight: data.metodoPago===m.val ? 700 : 400,
              color:"#166534", fontSize:"13px", transition:"all .15s",
            }}>
              <input type="radio" name="metodoPago" value={m.val}
                checked={data.metodoPago===m.val}
                onChange={()=>onChange("metodoPago",m.val)}
                style={{display:"none"}} />
              {m.label}
            </label>
          ))}
        </div>
      </div>

      <p className={styles.sectionTitle}>Datos de entrega</p>
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label}>Nombre</label>
          <div className={styles.inputWrap}><span className={styles.inputIcon}>◈</span>
            <input className={styles.input} placeholder="Juan" value={data.nombre}
              autoComplete="given-name"
              onChange={e=>onChange("nombre",e.target.value)} /></div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Apellido</label>
          <div className={styles.inputWrap}><span className={styles.inputIcon}>◈</span>
            <input className={styles.input} placeholder="Pérez" value={data.apellido}
              autoComplete="family-name"
              onChange={e=>onChange("apellido",e.target.value)} /></div>
        </div>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>Correo electrónico</label>
        <div className={styles.inputWrap}><span className={styles.inputIcon}>@</span>
          <input className={styles.input} type="email" placeholder="tu@correo.com" value={data.email}
            autoComplete="email"
            onChange={e=>onChange("email",e.target.value)} /></div>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>Teléfono</label>
        <div className={styles.inputWrap}><span className={styles.inputIcon}></span>
          <input className={styles.input} placeholder="55 1234 5678" value={data.telefono}
            autoComplete="tel"
            onChange={e=>onChange("telefono",e.target.value.replace(/\D/g,"").slice(0,10))} /></div>
      </div>
      <div className={styles.field}>
        <label className={styles.label}>Calle y número</label>
        <div className={styles.inputWrap}><span className={styles.inputIcon}>⌂</span>
          <input className={styles.input} placeholder="Av. Insurgentes 123, Col. Roma" value={data.calle}
            autoComplete="street-address"
            onChange={e=>onChange("calle",e.target.value)} /></div>
      </div>
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label}>Ciudad</label>
          <div className={styles.inputWrap}><span className={styles.inputIcon}>◉</span>
            <input className={styles.input} placeholder="Ciudad de México" value={data.ciudad}
              autoComplete="address-level2"
              onChange={e=>onChange("ciudad",e.target.value)} /></div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Código postal</label>
          <div className={styles.inputWrap}><span className={styles.inputIcon}>#</span>
            <input className={styles.input} placeholder="06600" value={data.cp}
              autoComplete="postal-code"
              onChange={e=>onChange("cp",e.target.value.replace(/\D/g,"").slice(0,5))} /></div>
        </div>
      </div>
      {err && <p className={styles.error}>{err}</p>}
      <div className={styles.btnRow}>
        <button className={styles.btnNext} onClick={validate}>Continuar → Confirmar</button>
      </div>
    </div>
  );
}

/* ─── Step 2: Facturación — COMENTADO, pendiente de implementar ── */
/*
function StepFacturacion({ data, onChange, onNext, onBack }) {
  const [err, setErr] = useState("");

  const validate = () => {
    if (data.requiereFactura) {
      if (!data.rfc.trim()) return setErr("El RFC es requerido para factura.");
      if (!data.razonSocial.trim()) return setErr("La Razón Social es requerida.");
      if (!data.usoCFDI) return setErr("Selecciona el Uso de CFDI.");
      if (!data.regimenFiscal) return setErr("Selecciona el Régimen Fiscal.");
    }
    setErr(""); onNext();
  };

  return (
    <div className={styles.form}>
      <p className={styles.sectionTitle}>Datos de facturación</p>
      <label className={styles.facturaToggle}>
        <input type="checkbox" checked={data.requiereFactura}
          onChange={e => onChange("requiereFactura", e.target.checked)}
          className={styles.facturaCheckbox} />
        <span className={styles.facturaToggleLabel}>¿Requieres factura (CFDI)?</span>
      </label>
      {data.requiereFactura && (
        <div className={styles.facturaFields}>
          <div className={styles.field}>
            <label className={styles.label}>RFC *</label>
            <div className={styles.inputWrap}><span className={styles.inputIcon}>◈</span>
              <input className={styles.input} placeholder="XAXX010101000" value={data.rfc}
                onChange={e=>onChange("rfc",e.target.value.toUpperCase().slice(0,13))} /></div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Razón Social *</label>
            <div className={styles.inputWrap}><span className={styles.inputIcon}>◈</span>
              <input className={styles.input} placeholder="Nombre completo o empresa" value={data.razonSocial}
                onChange={e=>onChange("razonSocial",e.target.value)} /></div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Uso de CFDI *</label>
            <div className={styles.inputWrap}>
              <select className={styles.input} value={data.usoCFDI}
                onChange={e=>onChange("usoCFDI",e.target.value)} style={{paddingLeft:"14px"}}>
                <option value="">Selecciona…</option>
                {USOS_CFDI.map(u=><option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Régimen Fiscal *</label>
            <div className={styles.inputWrap}>
              <select className={styles.input} value={data.regimenFiscal}
                onChange={e=>onChange("regimenFiscal",e.target.value)} style={{paddingLeft:"14px"}}>
                <option value="">Selecciona…</option>
                {REGIMENES.map(r=><option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Dirección fiscal</label>
            <div className={styles.inputWrap}><span className={styles.inputIcon}>⌂</span>
              <input className={styles.input} placeholder="Calle, No., Colonia, CP, Ciudad" value={data.direccionFiscal}
                onChange={e=>onChange("direccionFiscal",e.target.value)} /></div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Correo para recibir factura</label>
            <div className={styles.inputWrap}><span className={styles.inputIcon}>@</span>
              <input className={styles.input} type="email" placeholder="factura@empresa.com" value={data.correoFactura}
                onChange={e=>onChange("correoFactura",e.target.value)} /></div>
          </div>
        </div>
      )}
      {!data.requiereFactura && (
        <p className={styles.facturaNote}>Sin factura — puedes activarla marcando la casilla de arriba.</p>
      )}
      {err && <p className={styles.error}>{err}</p>}
      <div className={styles.btnRow}>
        <button className={styles.btnBack} onClick={onBack}>← Volver</button>
        <button className={styles.btnNext} onClick={validate}>Continuar → Confirmar</button>
      </div>
    </div>
  );
}
*/

/* ─── Step 3: Confirmación / Resumen ── */
function StepResumen({ carrito, envio, facturacion, metodoPago, onConfirmar, onBack, loading }) {
  return (
    <div className={styles.form}>
      <p className={styles.sectionTitle}>Resumen del pedido</p>

      {/* Zona + pago */}
      <div style={{
        background:"#f0fdf4", border:"1px solid #86efac", borderRadius:"10px",
        padding:"10px 14px", marginBottom:"12px", fontSize:"13px", color:"#166534",
      }}>
        <span style={{fontWeight:700}}>{ZONA_ENTREGA}</span>
        <span style={{margin:"0 8px"}}>·</span>
        <span style={{fontWeight:700}}>
          {metodoPago === "transferencia" ? "Transferencia SPEI" : "Efectivo contra entrega"}
        </span>
      </div>

      {/* Datos de entrega */}
      <div className={styles.resumenCard}>
        <p className={styles.resumenCardTitle}>Entrega</p>
        <p className={styles.resumenLine}><strong>{envio.nombre} {envio.apellido}</strong></p>
        <p className={styles.resumenLine}>{envio.telefono} · {envio.email}</p>
        <p className={styles.resumenLine}>{envio.calle}, {envio.ciudad} {envio.cp}</p>
      </div>

      {/* Facturación */}
      {facturacion.requiereFactura && (
        <div className={styles.resumenCard}>
          <p className={styles.resumenCardTitle}>Facturación</p>
          <p className={styles.resumenLine}><strong>{facturacion.razonSocial}</strong> · RFC: {facturacion.rfc}</p>
          <p className={styles.resumenLine}>{facturacion.usoCFDI}</p>
          {facturacion.correoFactura && <p className={styles.resumenLine}>{facturacion.correoFactura}</p>}
        </div>
      )}

      {/* Productos — solo cantidades, sin precios */}
      <div className={styles.resumenCard}>
        <p className={styles.resumenCardTitle}>Productos ({carrito.length})</p>
        {carrito.map((item, i) => (
          <div key={i} className={styles.resumenItem}>
            <span className={styles.resumenItemNombre}>{item.nombre}</span>
            <span className={styles.resumenItemCant}>{item.cantidadSolicitada} {item.unidadSolicitada}</span>
          </div>
        ))}
      </div>

      <p className={styles.pedidoNota}>
        Al confirmar, el equipo de FRESCO te contactará para coordinar la entrega.
        {metodoPago === "transferencia" && " Te enviaremos los datos de transferencia por ese mismo correo."}
      </p>

      <div className={styles.btnRow}>
        <button className={styles.btnBack} onClick={onBack}>← Volver</button>
        <button className={styles.btnNext} onClick={onConfirmar} disabled={loading}>
          {loading ? <span className={styles.spinner}/> : "Confirmar pedido"}
        </button>
      </div>
    </div>
  );
}

/* ─── Step 4: Listo ── */
function StepListo({ carrito, numeroPedido, metodoPago, onCerrar, duplicado }) {
  return (
    <div className={styles.success}>
      <div className={styles.successRing}>✓</div>
      <h2 className={styles.successTitle}>{duplicado ? "Ya tenías este pedido" : "¡Pedido confirmado!"}</h2>
      <p className={styles.successMsg}>
        {duplicado
          ? <>Ya hiciste este mismo pedido hoy, así que <strong>no se duplicó</strong>.<br/>Se mantiene tu pedido original.</>
          : <>Tu pedido fue recibido correctamente.<br/>Puedes seguir su estado desde tu perfil.</>}
      </p>
      <p className={styles.successOrder}>Orden #{numeroPedido}</p>
      <div style={{
        background: metodoPago==="transferencia" ? "#eff6ff" : "#f0fdf4",
        border: `1px solid ${metodoPago==="transferencia" ? "#bfdbfe" : "#86efac"}`,
        borderRadius:"10px", padding:"10px 16px",
        fontSize:"13px", color: metodoPago==="transferencia" ? "#1d4ed8" : "#166534",
        textAlign:"center", marginBottom:"16px", fontWeight:600,
      }}>
        {metodoPago === "transferencia"
          ? "Pago por transferencia SPEI — te enviamos los datos al correo"
          : "Pago en efectivo al recibir tu pedido"}
      </div>
      <p style={{fontSize:"12px",color:"#9c7a5a",textAlign:"center",marginBottom:"20px"}}>
        El equipo de FRESCO te contactará para coordinar la entrega.
      </p>
      <button className={styles.btnNext} style={{width:"100%",maxWidth:280}} onClick={onCerrar}>
        Volver a la tienda
      </button>
    </div>
  );
}

/* ─── Main Checkout ── */
export default function Checkout({ carrito, onCerrar, onPagoExitoso }) {
  const { user } = useAuth();
  const [step, setStep]               = useState(1);
  const [loading, setLoading]         = useState(false);
  const [numeroPedido, setNumeroPedido] = useState("");
  const [duplicado, setDuplicado]       = useState(false);
  // null = notificaciones en curso; true = email al admin enviado; false = fallo
  const [envio, setEnvio] = useState({
    nombre:"", apellido:"", email:"", telefono:"", calle:"", ciudad:"", cp:"",
    metodoPago: "efectivo",
  });
  // Facturacion pendiente de implementar: el formulario aun no la edita
  const [facturacion] = useState({
    requiereFactura: false,
    rfc:"", razonSocial:"", usoCFDI:"", regimenFiscal:"", direccionFiscal:"", correoFactura:"",
  });

  const stepLabels = ["Envío", "Confirmar", "Listo"];
  const updateEnvio       = (k,v) => setEnvio(p=>({...p,[k]:v}));
  // const updateFacturacion = (k,v) => setFacturacion(p=>({...p,[k]:v})); // facturación pendiente

  /* ── Guardar pedido en Firestore ── */
  const guardarPedido = async () => {
    setLoading(true);

    const pedidoData = {
      clienteNombre:    `${envio.nombre} ${envio.apellido}`.trim(),
      clienteEmail:     envio.email,
      clienteTelefono:  envio.telefono,
      clienteDireccion: `${envio.calle}, ${envio.ciudad} ${envio.cp}`,
      clienteUid:       user?.uid || "anonimo",
      metodoPago:       envio.metodoPago || "efectivo",
      facturacion: facturacion.requiereFactura ? {
        rfc:            facturacion.rfc,
        razonSocial:    facturacion.razonSocial,
        usoCFDI:        facturacion.usoCFDI,
        regimenFiscal:  facturacion.regimenFiscal,
        direccionFiscal:facturacion.direccionFiscal,
        correoFactura:  facturacion.correoFactura,
      } : null,
      requiereFactura: facturacion.requiereFactura,
      productos: carrito.map(i => ({
        id:                 i.id,
        nombre:             i.nombre,
        precio:             0,
        unidad:             i.unidad,
        cantidadSolicitada: i.cantidadSolicitada ?? 1,
        unidadSolicitada:   i.unidadSolicitada ?? i.unidad,
        factor:             i.factor ?? 1,
        precioLinea:        0,
        imagen:             i.imagen || "",
      })),
      subtotal: 0, total: 0,
      estado:   "pendiente",
      creadoEn: serverTimestamp(),
      notas:    "",
    };

    try {
      // Anti-duplicado: si el cliente ya hizo HOY este mismo pedido (no cancelado),
      // no se crea otro; se le avisa y se muestra el pedido que ya tenía.
      const dup = await buscarPedidoDuplicado(db, pedidoData);
      if (dup) {
        setNumeroPedido(dup.folio ? String(dup.folio).padStart(8,"0") : dup.id.slice(0,8).toUpperCase());
        setDuplicado(true);
        onPagoExitoso();
        setStep(3);
        setLoading(false);
        return;
      }
      setDuplicado(false);

      // Folio secuencial (00000001, 00000002, …). Si falla, el pedido se crea igual.
      let folio = null;
      try { folio = await getSiguienteFolio(); }
      catch (e) { console.warn("No se pudo asignar folio:", e); }

      const docRef = await addDoc(collection(db, "pedidos"), { ...pedidoData, ...(folio ? { folio } : {}) });
      const folioStr = folio ? String(folio).padStart(8,"0") : docRef.id.slice(0,8).toUpperCase();
      setNumeroPedido(folioStr);

      // Sincronizar copia del pedido en Realtime Database (vía REST sin alterar la sesión del cliente)
      // para que aparezca al instante en la computadora central (Panel Admin y FRESCO Logistics)
      try {
        const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
        const dbUrl  = import.meta.env.VITE_FIREBASE_DATABASE_URL;
        const authRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "fresco-01@dispositivos.fresco",
            password: "123456789",
            returnSecureToken: true,
          }),
        });
        if (authRes.ok) {
          const authJson = await authRes.json();
          const pedidoMirror = {
            id: docRef.id,
            folio: folio || folioStr,
            clienteNombre: pedidoData.clienteNombre,
            clienteEmail: pedidoData.clienteEmail,
            clienteTelefono: pedidoData.clienteTelefono,
            clienteDireccion: pedidoData.clienteDireccion,
            clienteUid: pedidoData.clienteUid,
            metodoPago: pedidoData.metodoPago,
            productos: pedidoData.productos,
            subtotal: pedidoData.subtotal,
            total: pedidoData.total,
            estado: "pendiente",
            creadoEnMs: Date.now(),
          };
          await fetch(`${dbUrl}/dispositivos/fresco-01/pedidos_estado/${docRef.id}.json?auth=${authJson.idToken}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(pedidoMirror),
          });
        }
      } catch (e) {
        console.warn("Sincronización RTDB opcional:", e);
      }

      // El stock real lo determina el inventario NFC de la bodega (FRESCO-IoT),
      // no se descuenta desde el navegador del cliente.

      // Confirmar pedido — independiente del stock
      onPagoExitoso();
      setStep(3);


    } catch (err) {
      console.error("Error guardando pedido:", err);
      alert("Hubo un error al guardar tu pedido. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={e=>e.target===e.currentTarget&&step<4&&onCerrar()}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.headerTitle}>Hacer pedido</span>
            <span className={styles.headerSub}>FRESCO-IoT · Del campo a tu mesa</span>
          </div>
          {step < 4 && <button className={styles.closeBtn} onClick={onCerrar}>✕</button>}
        </div>

        {/* Steps */}

        <div className={styles.steps}>
          {stepLabels.map((label, i) => {
            const num = i + 1;
            const cls = step > num ? "done" : step === num ? "active" : "";
            return (
              <div key={i} style={{display:"flex",alignItems:"center",flex:i<stepLabels.length-1?"1":"none"}}>
                <div className={`${styles.step} ${cls ? styles[cls] : ""}`}>
                  <div className={styles.stepNum}>{step > num ? "✓" : num}</div>
                  <span className={styles.stepLabel}>{label}</span>
                </div>
                {i < stepLabels.length - 1 && (
                  <div className={`${styles.stepLine} ${step > num ? styles.done : ""}`} />
                )}
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <StepEnvio data={envio} onChange={updateEnvio} onNext={() => setStep(2)} />
        )}
        {step === 2 && (
          <StepResumen
            carrito={carrito} envio={envio} facturacion={facturacion}
            metodoPago={envio.metodoPago} onConfirmar={guardarPedido}
            onBack={() => setStep(1)} loading={loading}
          />
        )}
        {step === 3 && (
          <StepListo
            carrito={carrito} numeroPedido={numeroPedido}
            metodoPago={envio.metodoPago} onCerrar={onCerrar}
            duplicado={duplicado}
          />
        )}
      </div>
    </div>
  );
}
