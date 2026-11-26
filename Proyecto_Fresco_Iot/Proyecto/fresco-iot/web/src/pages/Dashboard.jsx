import { useState, useEffect } from "react";
import { collection, query, where, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { formatFolio } from "../utils/folio";
import styles from "./Dashboard.module.css";

function formatFecha(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("es-MX", { day:"2-digit", month:"short", year:"numeric" });
}

const ESTADOS = {
  pendiente:  { label:"Pendiente",  color:"#f97316", bg:"rgba(249,115,22,.12)" },
  preparando: { label:"Preparando", color:"#3b82f6", bg:"rgba(59,130,246,.12)" },
  listo:      { label:"Listo",      color:"#22c55e", bg:"rgba(34,197,94,.12)"  },
  despachado: { label:"En camino",  color:"#8b5cf6", bg:"rgba(139,92,246,.12)" },
  entregado:  { label:"Entregado",  color:"#6b7280", bg:"rgba(107,114,128,.12)"},
  cancelado:  { label:"Cancelado",  color:"#ef4444", bg:"rgba(239,68,68,.12)"  },
};

function MisPedidos({ user, onRepetir }) {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandido, setExpandido] = useState(null);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, "pedidos"),
      where("clienteUid", "==", user.uid),
      orderBy("creadoEn", "desc"),
      limit(10)
    );
    const unsub = onSnapshot(q,
      snap => { setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data() }))); setLoading(false); },
      () => setLoading(false)
    );
    return unsub;
  }, [user]);

  if (loading) return <p className={styles.pedidoEmpty}>Cargando pedidos…</p>;
  if (!pedidos.length) return <p className={styles.pedidoEmpty}>Aún no tienes pedidos.</p>;

  return (
    <div className={styles.pedidosList}>
      {pedidos.map(p => {
        const est = ESTADOS[p.estado] || ESTADOS.pendiente;
        const total = Number(p.total || 0);
        return (
        <div key={p.id} className={styles.pedidoItem}>
          <div className={styles.pedidoHeader} onClick={() => setExpandido(expandido === p.id ? null : p.id)}>
            <div>
              <span className={styles.pedidoId}>#{formatFolio(p)}</span>
              <span className={styles.pedidoFecha}>{formatFecha(p.creadoEn)}</span>
            </div>
            <div className={styles.pedidoRight}>
              <span className={styles.pedidoEstado} style={{ color: est.color, background: est.bg }}>{est.label}</span>
              <span className={styles.pedidoArrow}>{expandido === p.id ? "▴" : "▾"}</span>
            </div>
          </div>
          <div className={styles.pedidoSub}>
            <span className={styles.pedidoTotalLbl}>
              {total > 0 ? `Total: $${total.toFixed(2)}` : "Por confirmar"}
            </span>
            <button className={styles.btnRepetirMini} onClick={() => onRepetir(p.productos)} title="Cargar estos productos al carrito">
              Repetir
            </button>
          </div>
          {expandido === p.id && (
            <div className={styles.pedidoDetalle}>
              {(p.productos||[]).map((prod, i) => (
                <div key={i} className={styles.pedidoProd}>
                  <span>{prod.nombre}</span>
                  <span>{prod.cantidadSolicitada} {prod.unidadSolicitada}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        );
      })}
    </div>
  );
}

export default function Dashboard({ onCerrar, onRepetirPedido }) {
  const { user, userData, logout } = useAuth();
  const [tab, setTab] = useState("perfil");
  const displayName = userData?.username || user?.displayName || user?.phoneNumber || user?.email?.split("@")[0];
  const initial = displayName?.[0]?.toUpperCase() || "?";
  const authMethod = userData?.authMethod || (user?.phoneNumber ? "phone" : "email");

  const handleLogout = async () => {
    try { await logout(); onCerrar(); } catch (e) { console.error(e); }
  };

  const handleRepetir = (productos) => {
    onRepetirPedido?.(productos);
    onCerrar();
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.logo}>
            <span className={styles.logoIcon}>F</span>
            <span className={styles.logoText}>FRESHMART</span>
          </div>
          <div className={styles.headerActions}>
            <button className={styles.logoutBtn} onClick={handleLogout}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16,17 21,12 16,7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Salir
            </button>
            <button className={styles.closeBtn} onClick={onCerrar}>✕</button>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button className={`${styles.tab} ${tab==="perfil"?styles.tabActive:""}`} onClick={()=>setTab("perfil")}>Perfil</button>
          <button className={`${styles.tab} ${tab==="pedidos"?styles.tabActive:""}`} onClick={()=>setTab("pedidos")}>Mis pedidos</button>
        </div>

        {tab === "perfil" && (
          <>
            <div className={styles.avatarSection}>
              <div className={styles.avatarRing}>
                <div className={styles.avatar}>{initial}</div>
              </div>
              <div className={styles.pulse} />
            </div>
            <div className={styles.userInfo}>
              <h2 className={styles.username}>{displayName}</h2>
              <p className={styles.email}>{user?.email || user?.phoneNumber || "Sin correo"}</p>
              <span className={styles.badge}>● Conectado</span>
            </div>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statIcon}>◈</span>
                <span className={styles.statLabel}>Sesión</span>
                <span className={styles.statValue}>Activa</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statIcon}>{authMethod === "phone" ? "" : "@"}</span>
                <span className={styles.statLabel}>Método</span>
                <span className={styles.statValue}>{authMethod === "phone" ? "Teléfono" : "Correo"}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statIcon}>◉</span>
                <span className={styles.statLabel}>Cuenta</span>
                <span className={styles.statValue}>Verificada</span>
              </div>
            </div>
            <div className={styles.memberSince}>
              <span>Miembro desde{" "}
                {new Date(user?.metadata?.creationTime).toLocaleDateString("es-MX", {
                  year:"numeric", month:"long", day:"numeric",
                })}
              </span>
            </div>
          </>
        )}

        {tab === "pedidos" && (
          <MisPedidos user={user} onRepetir={handleRepetir} />
        )}
      </div>
    </div>
  );
}
