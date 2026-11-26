/* ────────────────────────────────────────────────────────────────────
   TAB BODEGA — monitor en vivo del ESP32 y control remoto.
   Lee dispositivos/{id}/estado, lecturas, alertas, despachos y rechazos.
   Escribe dispositivos/{id}/control (umbrales, ventilador, compuerta).
──────────────────────────────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { ref, onValue, query, orderByChild, limitToLast, update } from "firebase/database";
import { rtdb } from "../../firebase";
import { rutaDispositivo, ONLINE_MS, DEVICE_ID } from "../../utils/bodega";
import styles from "../../pages/Admin.module.css";

const CONTROL_DEF = { tempMax: 26, tempHist: 1, tempCritica: 3, luzMax: 70, distanciaCm: 15, modoVentilador: "auto" };

/* Suscripcion a los ultimos N registros de una ruta, del mas nuevo al mas viejo */
function useUltimos(ruta, n) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const q = query(ref(rtdb, ruta), orderByChild("ts"), limitToLast(n));
    return onValue(q, snap => {
      const lista = [];
      snap.forEach(c => { lista.push({ id: c.key, ...c.val() }); });
      setItems(lista.reverse());
    });
  }, [ruta, n]);
  return items;
}

const hora = ts => ts ? new Date(ts).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";

function Grafica({ lecturas }) {
  const datos = [...lecturas].reverse().filter(l => typeof l.temperatura === "number");
  if (datos.length < 2) return <div className={styles.empty}>Aun no hay suficientes lecturas para graficar.</div>;
  const W = 600, H = 140, P = 24;
  const temps = datos.map(d => d.temperatura);
  const min = Math.floor(Math.min(...temps) - 1), max = Math.ceil(Math.max(...temps) + 1);
  const x = i => P + (i * (W - 2 * P)) / (datos.length - 1);
  const y = v => H - P - ((v - min) * (H - 2 * P)) / (max - min || 1);
  const puntos = datos.map((d, i) => `${x(i)},${y(d.temperatura)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img"
      aria-label={`Temperatura de las ultimas ${datos.length} lecturas, entre ${min} y ${max} grados`}>
      <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="#e7e5e4" />
      <text x={4} y={y(max) + 4} fontSize="11" fill="#78716c">{max}°</text>
      <text x={4} y={y(min) + 4} fontSize="11" fill="#78716c">{min}°</text>
      <polyline points={puntos} fill="none" stroke="#f97316" strokeWidth="2" />
      <text x={W - P} y={H - 6} fontSize="11" fill="#78716c" textAnchor="end">{hora(datos[datos.length - 1].ts)}</text>
      <text x={P} y={H - 6} fontSize="11" fill="#78716c">{hora(datos[0].ts)}</text>
    </svg>
  );
}

function Bitacora({ titulo, items, render, vacio }) {
  return (
    <div style={{ flex: "1 1 280px", minWidth: 0 }}>
      <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>{titulo}</h4>
      {items.length === 0
        ? <div style={{ fontSize: 13, color: "#a8a29e" }}>{vacio}</div>
        : <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 13 }}>
            {items.map(it => (
              <li key={it.id} style={{ padding: "6px 0", borderBottom: "1px solid #f5ddc8", display: "flex", gap: 8, alignItems: "center" }}>
                {render(it)}
              </li>
            ))}
          </ul>}
    </div>
  );
}

export default function TabBodega() {
  const [estado, setEstado]     = useState(null);
  const [control, setControl]   = useState(CONTROL_DEF);
  const [form, setForm]         = useState(CONTROL_DEF);
  const [editando, setEditando] = useState(false);
  const [offset, setOffset]     = useState(0);
  const [ahora, setAhora]       = useState(() => Date.now());
  const [msg, setMsg]           = useState("");

  const lecturas  = useUltimos(`lecturas/${DEVICE_ID}`, 60);
  const alertas   = useUltimos("alertas", 10);
  const despachos = useUltimos("despachos", 10);
  const rechazos  = useUltimos("rechazos", 10);

  useEffect(() => onValue(ref(rtdb, rutaDispositivo("estado")), s => setEstado(s.val())), []);
  useEffect(() => onValue(ref(rtdb, ".info/serverTimeOffset"), s => setOffset(s.val() || 0)), []);
  useEffect(() => onValue(ref(rtdb, rutaDispositivo("control")), s => {
    const c = { ...CONTROL_DEF, ...(s.val() || {}) };
    setControl(c);
  }), []);
  useEffect(() => { if (!editando) setForm(control); }, [control, editando]);
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 5000); return () => clearInterval(t); }, []);

  const online = estado?.ts && ahora + offset - estado.ts < ONLINE_MS;
  const ctrlRef = ref(rtdb, rutaDispositivo("control"));

  const avisar = t => { setMsg(t); setTimeout(() => setMsg(""), 3000); };

  const guardar = async () => {
    const num = k => Number(form[k]);
    if (["tempMax", "tempHist", "tempCritica", "luzMax", "distanciaCm"].some(k => Number.isNaN(num(k)))) {
      avisar("Revisa los valores: todos deben ser numeros."); return;
    }
    if (num("luzMax") < 0 || num("luzMax") > 100) { avisar("La luz maxima va de 0 a 100 %."); return; }
    await update(ctrlRef, {
      tempMax: num("tempMax"), tempHist: num("tempHist"), tempCritica: num("tempCritica"),
      luzMax: num("luzMax"), distanciaCm: num("distanciaCm"), modoVentilador: form.modoVentilador,
    });
    setEditando(false);
    avisar("Configuracion enviada al ESP32 (la aplica en menos de 3 s).");
  };

  const campo = (k, label, paso = 1) => (
    <div className={styles.formRow} style={{ flex: "1 1 120px" }}>
      <label htmlFor={`ctl-${k}`}>{label}</label>
      <input id={`ctl-${k}`} type="number" step={paso} value={form[k]}
        onChange={e => { setEditando(true); setForm(f => ({ ...f, [k]: e.target.value })); }} />
    </div>
  );

  const tarjetas = [
    { k: "Temperatura", v: estado?.temperatura != null ? `${estado.temperatura} °C` : "—" },
    { k: "Humedad",     v: estado?.humedad != null ? `${estado.humedad} %` : "—" },
    { k: "Luz",         v: estado?.luz != null ? `${estado.luz} %` : "—" },
    { k: "Ventilador",  v: estado ? (estado.ventilador ? "Encendido" : "Apagado") : "—" },
    { k: "Compuerta",   v: estado?.compuerta || "—" },
  ];

  return (
    <div className={styles.pedidosPanel}>
      <div style={{ padding: "12px 16px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <strong style={{ color: online ? "#15803d" : "#b91c1c" }}>
          {online ? "ESP32 en linea" : "ESP32 fuera de linea"}
        </strong>
        <span style={{ fontSize: 13, color: "#78716c" }}>
          {DEVICE_ID} · modo {control.modo || "despacho"} · ultima senal {hora(estado?.ts)}
          {estado?.rssi != null && ` · Wi-Fi ${estado.rssi} dBm`}
        </span>
      </div>

      <div className={styles.statsRow}>
        {tarjetas.map(t => (
          <div className={styles.stat} key={t.k}>
            <span className={styles.statNum} style={{ fontSize: 20 }}>{t.v}</span>
            <span className={styles.statLabel}>{t.k}</span>
          </div>
        ))}
      </div>

      <div style={{ padding: 16 }}>
        <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>Temperatura (ultimas {lecturas.length} lecturas, una por minuto)</h4>
        <Grafica lecturas={lecturas} />
      </div>

      <div style={{ padding: "0 16px 16px" }}>
        <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>Control remoto</h4>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {campo("tempMax", "Temp. maxima (°C)", 0.5)}
          {campo("tempHist", "Histeresis (°C)", 0.5)}
          {campo("tempCritica", "Margen critico (°C)", 0.5)}
          {campo("luzMax", "Luz maxima (%)")}
          {campo("distanciaCm", "Obstaculo (cm)")}
          <div className={styles.formRow} style={{ flex: "1 1 120px" }}>
            <label htmlFor="ctl-modoVentilador">Ventilador</label>
            <select id="ctl-modoVentilador" value={form.modoVentilador}
              onChange={e => { setEditando(true); setForm(f => ({ ...f, modoVentilador: e.target.value })); }}>
              <option value="auto">Automatico</option>
              <option value="on">Siempre encendido</option>
              <option value="off">Siempre apagado</option>
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className={styles.btnSave} onClick={guardar} disabled={!editando}>Guardar configuracion</button>
          {editando && <button type="button" className={styles.btnCancel} onClick={() => setEditando(false)}>Descartar</button>}
          <button type="button" className={styles.btnEdit} disabled={!online}
            onClick={() => update(ctrlRef, { abrirCompuerta: true }).then(() => avisar("Orden de apertura enviada."))}>
            Abrir compuerta
          </button>
          {msg && <span style={{ fontSize: 13, color: "#57534e" }}>{msg}</span>}
        </div>
      </div>

      <div style={{ padding: "0 16px 16px", display: "flex", gap: 24, flexWrap: "wrap" }}>
        <Bitacora titulo="Alertas" items={alertas} vacio="Sin alertas."
          render={a => (<>
            <span style={{ color: a.atendida ? "#a8a29e" : "#b91c1c", flex: 1 }}>{hora(a.ts)} · {a.mensaje}</span>
            {!a.atendida && <button type="button" className={styles.btnEdit}
              onClick={() => update(ref(rtdb, `alertas/${a.id}`), { atendida: true })}>Atendida</button>}
          </>)} />
        <Bitacora titulo="Despachos por la compuerta" items={despachos} vacio="Aun no sale ningun pedido."
          render={d => <span>{hora(d.ts)} · Pedido #{d.folio || d.pedidoId} · {d.uid}</span>} />
        <Bitacora titulo="Rechazos" items={rechazos} vacio="Sin rechazos."
          render={r => <span>{hora(r.ts)} · {r.uid} · {r.motivo}</span>} />
      </div>
    </div>
  );
}
