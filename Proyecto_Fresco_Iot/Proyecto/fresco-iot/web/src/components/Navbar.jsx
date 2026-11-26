import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";

const EMOJI_CAT  = { todas:"", fruta:"", verdura:"", hierba:"", flor:"", brote:"", semilla:"" };
const LABEL_CAT  = { todas:"Todas", fruta:"Frutas", verdura:"Verduras", hierba:"Hierbas", flor:"Flores", brote:"Brotes", semilla:"Semillas" };
const getEmoji = (cat) => EMOJI_CAT[cat] || "";
const getLabel = (cat) => LABEL_CAT[cat] || (cat.charAt(0).toUpperCase() + cat.slice(1) + "s");

export default function Navbar({
  totalItems, onAbrirCarrito, onAbrirPerfil, onAbrirAdmin,
  categorias = [], filtroCategoria = "todas", onSelectCategoria,
}) {
  const { user, userData } = useAuth();
  const [catOpen, setCatOpen] = useState(false);
  const dropRef = useRef(null);

  const displayName = userData?.username || user?.displayName || user?.phoneNumber || user?.email?.split("@")[0];
  const initial = displayName?.[0]?.toUpperCase() || "?";

  /* Cerrar dropdown al hacer clic fuera */
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setCatOpen(false);
      }
    };
    if (catOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [catOpen]);

  const selectCat = (cat) => {
    onSelectCategoria?.(cat);
    setCatOpen(false);
    setTimeout(() => {
      document.querySelector(".filtros")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  return (
    <nav className="barra-navegacion">
      <div className="nav-logo">
        <a href="#">FRESCO</a>
      </div>

      <ul className="nav-enlaces">
        <li><a href="#" onClick={(e) => { e.preventDefault(); onSelectCategoria?.("todas"); setCatOpen(false); const el = document.querySelector(".app-scroll"); if(el) el.scrollTop = 0; }}>Inicio</a></li>

        {/* ── Dropdown Categorías ── */}
        <li ref={dropRef} className="nav-cat-wrapper">
          <button
            type="button"
            className={`nav-cat-btn ${catOpen ? "nav-cat-btn--open" : ""} ${filtroCategoria !== "todas" ? "nav-cat-btn--active" : ""}`}
            onClick={() => setCatOpen(o => !o)}
          >
            {filtroCategoria !== "todas"
              ? `${getEmoji(filtroCategoria)} ${getLabel(filtroCategoria)}`
              : "Categorías"}
            <span className="nav-cat-arrow">{catOpen ? "▴" : "▾"}</span>
          </button>

          {catOpen && (
            <div className="nav-cat-dropdown">
              <div className="nav-cat-header">Filtrar por categoría</div>
              {categorias.map(cat => (
                <button
                  key={cat}
                  type="button"
                  className={`nav-cat-item ${filtroCategoria === cat ? "nav-cat-item--active" : ""}`}
                  onClick={() => selectCat(cat)}
                >
                  <span className="nav-cat-emoji">{getEmoji(cat)}</span>
                  <span className="nav-cat-label">{getLabel(cat)}</span>
                  {filtroCategoria === cat && <span className="nav-cat-check">✓</span>}
                </button>
              ))}
            </div>
          )}
        </li>

        <li>
          <a href="#" className="carrito-enlace"
            onClick={(e) => { e.preventDefault(); onAbrirCarrito(); }}>
            <span className="carrito-texto">Carrito</span>{" "}
            <span className={`carrito-contador${totalItems > 0 ? " tiene-items" : ""}`}>
              {totalItems}
            </span>
          </a>
        </li>

        {user && (
          <>
            {(userData?.role === "admin" || userData?.role === "dispositivo") && (
              <li>
                <button className="nav-admin-btn" onClick={onAbrirAdmin} title="Panel Admin">
                 <span className="nav-admin-txt"> Admin</span>
                </button>
              </li>
            )}
            <li>
              <button className="nav-avatar" onClick={onAbrirPerfil} title={displayName}>
                {initial}
              </button>
            </li>
          </>
        )}
      </ul>
    </nav>
  );
}
