/* ────────────────────────────────────────────────────────────────────
   ASIGNAR ETIQUETA — vincula una etiqueta NFC a un pedido empacado.
   Mientras el modal esta abierto, el lector de la compuerta queda en
   modo "asignacion": solo reporta el UID y no abre la compuerta.
   Si la pestaña se cierra, onDisconnect regresa el lector a "despacho".
──────────────────────────────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { ref, onValue, onDisconnect } from "firebase/database";
import { rtdb } from "../../firebase";
import { formatFolio } from "../../utils/folio";
import {
  rutaDispositivo, setModoDispositivo, asignarEtiqueta, validarEtiqueta,
  normalizarUid, ONLINE_MS,
} from "../../utils/bodega";
import styles from "../../pages/Admin.module.css";

const LIMITE_MS = 150000; // el modal se cierra solo a los 2.5 min

export default function AsignarEtiquetaModal({ pedido, onCerrar, onAsignada }) {
  const [uid, setUid]             = useState("");
  const [manual, setManual]       = useState("");
  const [error, setError]         = useState("");
  const [aviso, setAviso]         = useState("");
  const [guardando, setGuardando] = useState(false);
  const [online, setOnline]       = useState(null);
  const offsetRef = useRef(0);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  // Modo asignacion + escucha de lecturas nuevas
  useEffect(() => {
    const ctrlRef = ref(rtdb, rutaDispositivo("control"));
    const desconexion = onDisconnect(ctrlRef);
    desconexion.update({ modo: "despacho" }).catch(() => {});
    setModoDispositivo("asignacion").catch(e =>
      setError("No se pudo poner el lector en modo asignacion: " + e.message));

    let primera = true; // la primera lectura es la anterior, no una nueva
    const unsubLectura = onValue(ref(rtdb, rutaDispositivo("ultimaLectura")), snap => {
      if (primera) { primera = false; return; }
      const v = snap.val();
      if (v?.uid) { setUid(v.uid); setError(""); }
    });

    const unsubOffset = onValue(ref(rtdb, ".info/serverTimeOffset"), s => {
      offsetRef.current = s.val() || 0;
    });
    const unsubEstado = onValue(ref(rtdb, rutaDispositivo("estado/ts")), s => {
      const ts = s.val();
      setOnline(ts ? Date.now() + offsetRef.current - ts < ONLINE_MS : false);
    });

    const limite = setTimeout(() => cerrarRef.current(), LIMITE_MS);
    return () => {
      clearTimeout(limite);
      unsubLectura(); unsubOffset(); unsubEstado();
      desconexion.cancel().catch(() => {});
      setModoDispositivo("despacho").catch(() => {});
    };
  }, []);

  // Avisar en cuanto se detecta una etiqueta ocupada
  useEffect(() => {
    if (!uid) return;
    let vigente = true;
    validarEtiqueta(uid, pedido)
      .then(msg => { if (vigente) setAviso(msg || ""); })
      .catch(() => {});
    return () => { vigente = false; };
  }, [uid, pedido]);

  const usarManual = () => {
    const u = normalizarUid(manual);
    if (u.length < 8) { setError("El UID debe tener al menos 8 caracteres hexadecimales."); return; }
    setUid(u); setManual(""); setError("");
  };

  const confirmar = async () => {
    if (!uid) return;
    setGuardando(true); setError("");
    try {
      await asignarEtiqueta(uid, pedido);
      onAsignada?.(uid);
      onCerrar();
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={e => e.target === e.currentTarget && onCerrar()}>
      <div className={styles.modalCard}>
        <h3 className={styles.modalTitle}>Asignar etiqueta · Pedido #{formatFolio(pedido)}</h3>

        <p style={{ fontSize: 14, color: "#57534e", margin: "0 0 12px" }}>
          Acerca la etiqueta de la caja al lector de la compuerta. Mientras esta ventana
          este abierta, la compuerta no se abre.
        </p>

        <div style={{ fontSize: 13, marginBottom: 14, color: online ? "#15803d" : "#b91c1c" }}>
          {online === null ? "Verificando lector..." : online ? "Lector en linea" : "Lector fuera de linea: usa el UID manual o revisa el ESP32"}
        </div>

        <div style={{
          border: "2px dashed #f5ddc8", borderRadius: 12, padding: "20px 12px",
          textAlign: "center", marginBottom: 14, background: uid ? "#f0fdf4" : "#fff8f3",
        }}>
          {uid
            ? <><div style={{ fontSize: 12, color: "#57534e" }}>Etiqueta detectada</div>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, fontWeight: 700 }}>{uid}</div></>
            : <div style={{ color: "#a8a29e" }}>Esperando lectura...</div>}
        </div>

        {aviso && <div style={{ color: "#b45309", fontSize: 13, marginBottom: 10 }}>{aviso}</div>}

        <div className={styles.formRow}>
          <label htmlFor="uid-manual">UID manual (pruebas sin lector)</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input id="uid-manual" value={manual} placeholder="04A1B2C3D4E5F6"
              onChange={e => { setManual(e.target.value); setError(""); }}
              onKeyDown={e => e.key === "Enter" && usarManual()} />
            <button type="button" className={styles.btnEdit} onClick={usarManual}>Usar</button>
          </div>
        </div>

        {error && <div style={{ color: "#b91c1c", fontSize: 13, marginTop: 8 }}>{error}</div>}

        <div className={styles.modalBtns}>
          <button type="button" className={styles.btnCancel} onClick={onCerrar}>Cancelar</button>
          <button type="button" className={styles.btnSave} onClick={confirmar}
            disabled={!uid || !!aviso || guardando}>
            {guardando ? "Asignando..." : "Asignar y marcar listo"}
          </button>
        </div>
      </div>
    </div>
  );
}
