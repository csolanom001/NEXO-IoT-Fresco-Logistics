/* ────────────────────────────────────────────────────────────────────
   PANEL DE ADMINISTRACION — coordinador
   Estado compartido, listeners de Firestore y navegacion por tabs.
   El contenido de cada tab vive en src/components/admin/.
──────────────────────────────────────────────────────────────────── */
import { useState, useEffect, useRef } from "react";
import { collection, onSnapshot, query, orderBy, where } from "firebase/firestore";
import { ref, onValue } from "firebase/database";
import { db, rtdb } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { rutaDispositivo } from "../utils/bodega";
import { minutosDesde, reproducirAlerta, mostrarNotifNavegador } from "../utils/adminHelpers";
import TabProductos from "../components/admin/TabProductos";
import TabPedidos from "../components/admin/TabPedidos";
import TabBodega    from "../components/admin/TabBodega";
import styles from "./Admin.module.css";

export default function Admin({ onCerrar }) {
  const { user } = useAuth();
  const [tab, setTab]               = useState("productos");
  const [productos, setProductos]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [msg, setMsg]               = useState("");
  const [pedidosRaw, setPedidosRaw] = useState([]);
  const [overridesRtdb, setOverridesRtdb] = useState({});
  const [loadingPedidos, setLoadingPedidos] = useState(true);
  const [diasVentana, setDiasVentana] = useState(30); // dias de historial de pedidos cargados
  const [nuevosIds, setNuevosIds]   = useState(new Set()); // IDs de pedidos "nuevos"

  // Ref para detectar pedidos nuevos (no alertar en la carga inicial)
  const pedidosIdsRef   = useRef(null);
  const primeraCargaRef = useRef(true);

  // Solicitar permiso de notificaciones al abrir el panel
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    const q = query(collection(db,"productos"), orderBy("nombre"));
    return onSnapshot(q, snap => {
      setProductos(snap.docs.map(d=>({id:d.id,...d.data()})));
      setLoading(false);
    });
  }, []);

  // Escuchar estados sincronizados en RTDB (respaldo cuando se prueba con la cuenta del dispositivo)
  useEffect(() => {
    return onValue(ref(rtdb, rutaDispositivo("pedidos_estado")), snap => {
      setOverridesRtdb(snap.val() || {});
    });
  }, []);

  // También sincronizar cuando el ESP32 registra un despacho en /despachos
  useEffect(() => {
    return onValue(ref(rtdb, "despachos"), snap => {
      const val = snap.val();
      if (!val) return;
      const mapDesp = {};
      Object.values(val).forEach(d => {
        if (d?.pedidoId) mapDesp[d.pedidoId] = { estado: "despachado" };
      });
      setOverridesRtdb(prev => {
        const next = { ...prev };
        Object.entries(mapDesp).forEach(([pid, data]) => {
          if (!next[pid] || next[pid].estado === "listo") {
            next[pid] = { ...(next[pid] || {}), ...data };
          }
        });
        return next;
      });
    });
  }, []);

  useEffect(() => {
    const corte = new Date();
    corte.setDate(corte.getDate() - (diasVentana - 1));
    corte.setHours(0, 0, 0, 0);
    primeraCargaRef.current = true;

    let unsubFallback = null;
    const procesarSnap = (snap) => {
      const lista = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));
      setPedidosRaw(lista);
      setLoadingPedidos(false);

      if (primeraCargaRef.current) {
        pedidosIdsRef.current = new Set(lista.map(p => p.id));
        primeraCargaRef.current = false;
        return;
      }
      const nuevos = lista.filter(p => !pedidosIdsRef.current.has(p.id));
      if (nuevos.length > 0) {
        nuevos.forEach(p => {
          reproducirAlerta();
          mostrarNotifNavegador(p);
        });
        setNuevosIds(prev => {
          const next = new Set(prev);
          nuevos.forEach(p => next.add(p.id));
          return next;
        });
        pedidosIdsRef.current = new Set(lista.map(p => p.id));
      }
    };

    const q = query(
      collection(db,"pedidos"),
      where("creadoEn", ">=", corte),
      orderBy("creadoEn","desc")
    );
    const unsub = onSnapshot(q, procesarSnap, () => {
      // Si la cuenta no tiene rol "admin" en Firestore (ej. cuenta dispositivo), cargar los pedidos creados en esta sesión
      if (user?.uid) {
        const qPropio = query(collection(db, "pedidos"), where("clienteUid", "==", user.uid));
        unsubFallback = onSnapshot(qPropio, procesarSnap, () => setLoadingPedidos(false));
      } else {
        setLoadingPedidos(false);
      }
    });
    return () => {
      unsub();
      if (unsubFallback) unsubFallback();
    };
  }, [diasVentana, user?.uid]);

  const idsFirestore = new Set(pedidosRaw.map(p => p.id));
  const pedidosExtraRtdb = Object.entries(overridesRtdb)
    .filter(([id, data]) => !idsFirestore.has(id) && data && (data.clienteNombre || data.productos))
    .map(([id, data]) => ({
      id,
      ...data,
      creadoEn: data.creadoEnMs ? { seconds: Math.floor(data.creadoEnMs / 1000) } : null,
    }));

  const pedidos = [
    ...pedidosRaw.map(p => overridesRtdb[p.id] ? { ...p, ...overridesRtdb[p.id] } : p),
    ...pedidosExtraRtdb,
  ].sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));

  const showMsg = (text) => { setMsg(text); setTimeout(()=>setMsg(""),3000); };

  const pendCount   = pedidos.filter(p=>p.estado==="pendiente").length;
  const nuevosCount = pedidos.filter(p => minutosDesde(p.creadoEn) < 10).length;

  return (
    <>
    <div className={styles.overlay} onClick={e=>e.target===e.currentTarget&&onCerrar()}>
      <div className={styles.panel}>

        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.headerIcon}>F</span>
            <div>
              <h2 className={styles.headerTitle}>Panel de Administración</h2>
              <p className={styles.headerSub}>FRESCO-IoT · Productos, pedidos y bodega</p>
            </div>
          </div>
          <div className={styles.headerActions}>
            <button className={styles.closeBtn} onClick={onCerrar}>✕</button>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabsRow}>
          {[
            { key:"productos", label:`Productos (${productos.length})` },
            { key:"pedidos",   label:"Pedidos", badge: pendCount, nuevos: nuevosCount },
            { key:"bodega",    label:"Bodega IoT" },
          ].map(t => (
            <button key={t.key}
              className={`${styles.tabBtn} ${tab===t.key?styles.tabBtnActive:""}`}
              onClick={()=>setTab(t.key)} type="button"
            >
              {t.label}
              {t.badge>0 && <span className={styles.badgePendiente}>{t.badge}</span>}
              {t.nuevos>0 && <span className={styles.badgeNuevoTab}>{t.nuevos}</span>}
            </button>
          ))}
        </div>

        {/* Contenido por tab */}
        {tab==="productos" && (
          <TabProductos productos={productos} loading={loading} msg={msg} showMsg={showMsg} />
        )}
        {tab==="pedidos" && (
          <TabPedidos
            pedidos={pedidos}
            loadingPedidos={loadingPedidos}
            diasVentana={diasVentana}
            setDiasVentana={setDiasVentana}
            nuevosIds={nuevosIds}
          />
        )}
        {tab==="bodega" && <TabBodega />}

      </div>
    </div>

    </>
  );
}
