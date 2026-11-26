import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "./firebase";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { factorConversion } from "./utils/unidades";
import Navbar from "./components/Navbar";
import ProductCard from "./components/ProductCard";
import CartPanel from "./components/CartPanel";
import Toast from "./components/Toast";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Modales pesados: se cargan bajo demanda (code-splitting).
// Asi el bundle inicial que descargan los clientes en el celular no incluye
// el panel Admin, el checkout.
const Dashboard     = lazy(() => import("./pages/Dashboard"));
const Checkout      = lazy(() => import("./pages/Checkout"));
const Admin         = lazy(() => import("./pages/Admin"));
const OrdersFloat   = lazy(() => import("./components/OrdersFloat"));

function BgOrbs() {
  return (
    <div className="bgOrbs">
      <div className="orb orb1" /><div className="orb orb2" /><div className="orb orb3" />
    </div>
  );
}

function AuthScreen() {
  const [view, setView] = useState("login");
  return (
    <div className="authWrapper">
      <BgOrbs />
      <div className="authCenter">
        {view === "login"
          ? <Login onSwitch={() => setView("register")} />
          : <Register onSwitch={() => setView("login")} />}
      </div>
    </div>
  );
}

function StoreScreen() {
  const { userData } = useAuth();
  const [productos, setProductos]       = useState([]);
  const [loadingProds, setLoadingProds] = useState(true);
  const [carrito, setCarrito]           = useState(() =>
    JSON.parse(localStorage.getItem("carrito") || "[]")
  );
  const [carritoAbierto,  setCarritoAbierto]  = useState(false);
  const [perfilAbierto,   setPerfilAbierto]   = useState(false);
  const [adminAbierto,    setAdminAbierto]     = useState(false);
  const [checkoutAbierto, setCheckoutAbierto] = useState(false);
  const scrollRef = useRef(null);
  const [toast, setToast]               = useState({ mensaje: "", visible: false });
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [busqueda, setBusqueda]         = useState("");

  /* ── Scroll container: el browser NO restaura scroll de divs custom ── */
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, []);

  useEffect(() => {
    if (!loadingProds && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [loadingProds]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [busqueda, filtroCategoria]);

  /* ── Cargar productos desde Firestore ── */
  useEffect(() => {
    const q = query(collection(db, "productos"), orderBy("nombre"));
    const unsub = onSnapshot(q, (snap) => {
      setProductos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoadingProds(false);
    });
    return unsub;
  }, []);

  /* ── Persistir carrito ── */
  useEffect(() => {
    localStorage.setItem("carrito", JSON.stringify(carrito));
  }, [carrito]);

  const mostrarToast = useCallback((mensaje) => {
    setToast({ mensaje, visible: true });
    setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2500);
  }, []);

  /* ── Agregar al carrito con cantidad + unidad ── */
  const agregarAlCarrito = useCallback(
    (id, cantidadInput = 1, unidadSolicitada, nota) => {
      const producto = productos.find((p) => p.id === id);
      if (!producto) return;
      const unidadBase = producto.unidad || "pieza";
      const uSol   = unidadSolicitada || unidadBase;
      const factor = factorConversion(uSol, unidadBase);

      setCarrito((prev) => {
        const idx = prev.findIndex((i) => i.id === id && i.unidadSolicitada === uSol);
        if (idx >= 0) {
          return prev.map((i, n) =>
            n === idx
              ? { ...i, cantidadSolicitada: +(i.cantidadSolicitada + cantidadInput).toFixed(3) }
              : i
          );
        }
        return [
          ...prev,
          {
            id:                 producto.id,
            nombre:             producto.nombre,
            categoria:          producto.categoria,
            precio:             producto.precio,
            unidad:             unidadBase,
            imagen:             producto.imagen || "",
            cantidadSolicitada: cantidadInput,
            unidadSolicitada:   uSol,
            factor,
            ...(nota ? { nota } : {}),
          },
        ];
      });
      mostrarToast(`"${producto.nombre}" (${cantidadInput} ${uSol}) agregado`);
      setCarritoAbierto(true);
    },
    [productos, mostrarToast]
  );

  /* ── Editar cantidad directamente en el carrito ── */
  const setearCantidad = useCallback((id, nuevaCantidad) => {
    setCarrito((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, cantidadSolicitada: +(nuevaCantidad).toFixed(3) } : i
      )
    );
  }, []);

  const eliminarDelCarrito = useCallback(
    (id) => setCarrito((prev) => prev.filter((i) => i.id !== id)),
    []
  );
  const vaciarCarrito = useCallback(() => setCarrito([]), []);

  const handleCheckout    = () => { setCarritoAbierto(false); setCheckoutAbierto(true); };
  const handlePagoExitoso = () => vaciarCarrito();
  const totalItems        = carrito.length;

  /* ── Categorías dinámicas ── */
  const categoriasUnicas = [
    "todas",
    ...Array.from(
      new Set(productos.map((p) => (p.categoria || "").trim().toLowerCase()).filter(Boolean))
    ).sort(),
  ];

  const EMOJI_CAT    = { fruta: "", verdura: "", hierba: "", brote: "", flor: "", semilla: "" };
  const PLURAL_CAT   = { flor: "Flores", brote: "Brotes", fruta: "Frutas",
                         verdura: "Verduras", hierba: "Hierbas", semilla: "Semillas" };
  const emojiCategoria = (cat) => {
    if (cat === "todas") return "Todas";
    const e     = EMOJI_CAT[cat]  || "";
    const label = PLURAL_CAT[cat] || (cat.charAt(0).toUpperCase() + cat.slice(1) + "s");
    return `${e} ${label}`;
  };

  /* ── Filtros ── */
  const productosFiltrados = productos.filter((p) => {
    const catProd = (p.categoria || "").trim().toLowerCase();
    const matchCat = filtroCategoria === "todas" || catProd === filtroCategoria;
    const matchBus = (p.nombre || "").toLowerCase().includes(busqueda.toLowerCase());
    return matchCat && matchBus;
  });

  return (
    <div className="app-scroll" ref={scrollRef}>
      <Navbar
        totalItems={totalItems}
        onAbrirCarrito={() => setCarritoAbierto(true)}
        onAbrirPerfil={() => setPerfilAbierto(true)}
        onAbrirAdmin={() => setAdminAbierto(true)}
        categorias={categoriasUnicas}
        filtroCategoria={filtroCategoria}
        onSelectCategoria={setFiltroCategoria}
      />

      <div className="hero">
        <h1>Frutas y <span>Verduras</span> Frescas</h1>
        <p>// Familia Flores — abasteciendo hogares y restaurantes desde el campo</p>
      </div>

      <div className="filtros">
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            className="filtro-busqueda"
            placeholder="Buscar fruta o verdura..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ flex: 1 }}
          />
        </div>
        <div className="filtro-categorias">
          {categoriasUnicas.map((cat) => {
            const count =
              cat === "todas"
                ? productos.length
                : productos.filter(
                    (p) => (p.categoria || "").trim().toLowerCase() === cat
                  ).length;
            return (
              <button
                key={cat}
                type="button"
                className={`filtro-btn ${filtroCategoria === cat ? "filtro-activo" : ""}`}
                onClick={() => setFiltroCategoria(cat)}
              >
                {emojiCategoria(cat)}
                <span className="filtro-count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main className="contenedor-grid">
        {loadingProds ? (
          <div className="loading-prods">
            <div className="loading-spinner" />
            <p>Cargando productos…</p>
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="no-prods">
            <p>No se encontraron productos.</p>
            {productos.length === 0 && (
              <p style={{ opacity: 0.5, fontSize: "13px" }}>
                Abre el panel de Admin y haz clic en «Poblar BD» para agregar los productos.
              </p>
            )}
          </div>
        ) : (
          productosFiltrados.map((p) => (
            <ProductCard key={p.id} producto={p} onAgregar={agregarAlCarrito} />
          ))
        )}
      </main>

      <footer>
        FRESCO-IoT © 2026 &nbsp;·&nbsp; Productos frescos del campo &nbsp;·&nbsp; Precios en MXN por{" "}
        <span>kg / pieza / manojo</span>
      </footer>

      <CartPanel
        carrito={carrito}
        abierto={carritoAbierto}
        onCerrar={() => setCarritoAbierto(false)}
        onSetCantidad={setearCantidad}
        onEliminar={eliminarDelCarrito}
        onVaciar={vaciarCarrito}
        onCheckout={handleCheckout}
      />

      {perfilAbierto && <Suspense fallback={null}><Dashboard
        onCerrar={() => setPerfilAbierto(false)}
        onRepetirPedido={(productos) => {
          setCarrito(productos.map(p => ({
            id: p.id, nombre: p.nombre, categoria: p.categoria || "",
            precio: p.precio || 0, unidad: p.unidad, imagen: p.imagen || "",
            cantidadSolicitada: p.cantidadSolicitada ?? 1,
            unidadSolicitada: p.unidadSolicitada ?? p.unidad,
            factor: p.factor ?? 1,
          })));
          setCarritoAbierto(true);
          setPerfilAbierto(false);
        }}
      /></Suspense>}
      {adminAbierto && (userData?.role === "admin" || userData?.role === "dispositivo") && (
        <Suspense fallback={null}><Admin onCerrar={() => setAdminAbierto(false)} /></Suspense>
      )}
      {checkoutAbierto && (
        <Suspense fallback={null}>
          <Checkout
            carrito={carrito}
            onCerrar={() => setCheckoutAbierto(false)}
            onPagoExitoso={handlePagoExitoso}
          />
        </Suspense>
      )}



      <Toast mensaje={toast.mensaje} visible={toast.visible} />

      {/* Panel flotante de pedidos — solo para admin */}
      {userData?.role === "admin" && <Suspense fallback={null}><OrdersFloat /></Suspense>}
    </div>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="authWrapper">
        <BgOrbs />
        <div className="authCenter">
          <div className="loadingScreen">
            <div className="loadingLogo">
              <span className="loadingIcon"></span>
              <span className="loadingText">FRESHMART</span>
         
            </div>
            <div className="loadingBar"><div className="loadingFill" /></div>
          </div>
        </div>
      </div>
    );
  }
  return user ? <StoreScreen /> : <AuthScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
