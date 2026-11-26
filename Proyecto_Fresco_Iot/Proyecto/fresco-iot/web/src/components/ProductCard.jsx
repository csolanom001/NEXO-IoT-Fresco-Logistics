import { useState } from "react";
import { getUnitOptions, QUANTITY_PRESETS, getDualConfig, UNIDAD1_PRESETS } from "../utils/unidades";

const CAT_EMOJI = { fruta: "", verdura: "", hierba: "", brote: "", flor: "" };

/* ─── Spoonacular CDN ─── */
const _S = (file) => `https://spoonacular.com/cdn/ingredients_500x500/${file}`;

/* ─── Mapa nombre normalizado → imagen Spoonacular ─── */
const SPOON_MAP = {
  // Frutas
  'manzana roja':_S('apple.jpg'), 'manzana verde':_S('granny-smith-apples.jpg'), 'manzana':_S('apple.jpg'),
  'naranja valenciana':_S('orange.jpg'), 'naranja':_S('orange.jpg'),
  'mandarina':_S('tangerine.jpg'),
  'limon persa':_S('lime.jpg'), 'limon':_S('lemon.jpg'),
  'lima':_S('lime.jpg'), 'toronja':_S('grapefruit.jpg'),
  'platano tabasco':_S('banana.jpg'), 'platano macho':_S('plantain.jpg'), 'platano':_S('banana.jpg'),
  'mango ataulfo':_S('mango.jpg'), 'mango tommy':_S('mango.jpg'), 'mango':_S('mango.jpg'),
  'pina':_S('pineapple.jpg'), 'papaya':_S('papaya.jpg'),
  'sandia':_S('watermelon.jpg'),
  'melon honeydew':_S('honeydew-melon.jpg'), 'melon':_S('cantaloupe.jpg'),
  'uva roja':_S('red-grapes.jpg'), 'uva verde':_S('grapes.jpg'), 'uva':_S('grapes.jpg'),
  'fresa':_S('strawberries.jpg'), 'frambuesa':_S('raspberries.jpg'),
  'zarzamora':_S('blackberries.jpg'), 'arandano':_S('blueberries.jpg'),
  'moras mixtas':_S('mixed-berries.jpg'), 'mora':_S('blackberries.jpg'),
  'cereza':_S('cherries.jpg'), 'durazno':_S('peaches.jpg'),
  'chabacano':_S('apricots.jpg'), 'ciruela roja':_S('plums.jpg'), 'ciruela':_S('plums.jpg'),
  'pera asiatica':_S('pear.jpg'), 'pera':_S('pear.jpg'),
  'guayaba':_S('guava.jpg'), 'maracuya':_S('passion-fruit.jpg'),
  'kiwi':_S('kiwi.jpg'), 'coco':_S('coconut.jpg'),
  'aguacate hass':_S('avocado.jpg'), 'aguacate criollo':_S('avocado.jpg'), 'aguacate':_S('avocado.jpg'),
  'higo':_S('figs.jpg'), 'granada':_S('pomegranate.jpg'),
  'tamarindo':_S('tamarind.jpg'), 'nanche':_S('yellow-plum.jpg'), 'tejocote':_S('crabapple.jpg'),
  'pitaya pitahaya':_S('dragon-fruit.jpg'), 'pitaya':_S('dragon-fruit.jpg'), 'pitahaya':_S('dragon-fruit.jpg'),
  'lichi':_S('lychee.jpg'), 'rambutan':_S('rambutan.jpg'),
  // Verduras
  'tomate bola':_S('tomato.jpg'), 'jitomate saladette':_S('roma-tomatoes.jpg'),
  'tomate cherry':_S('cherry-tomatoes.jpg'), 'tomate':_S('tomato.jpg'), 'jitomate':_S('tomato.jpg'),
  'tomatillo miltomate':_S('tomatillos.jpg'), 'tomatillo':_S('tomatillos.jpg'),
  'cebolla blanca':_S('white-onion.jpg'), 'cebolla morada':_S('red-onion.jpg'),
  'cebolla de cambray':_S('spring-onions.jpg'), 'cebolla':_S('white-onion.jpg'),
  'ajo':_S('garlic.jpg'),
  'chayote de agua':_S('chayote.jpg'), 'chayote':_S('chayote.jpg'),
  'calabaza de castilla':_S('pumpkin.jpg'), 'calabaza':_S('pumpkin.jpg'),
  'calabacita':_S('zucchini.jpg'), 'zanahoria':_S('carrots.jpg'),
  'papa cambray':_S('new-potatoes.jpg'), 'papa blanca':_S('potato.jpg'), 'papa':_S('potato.jpg'),
  'camote':_S('sweet-potato.jpg'),
  'betabel':_S('beets.jpg'), 'nabo':_S('turnip.jpg'), 'rabano':_S('radishes.jpg'),
  'ejotes':_S('green-beans.jpg'), 'ejote':_S('green-beans.jpg'),
  'chicharos de nieve':_S('snow-peas.jpg'), 'chicharo germinado':_S('pea-shoots.jpg'),
  'chicharo':_S('peas.jpg'), 'haba verde':_S('broad-beans.jpg'),
  'pepino persa':_S('cucumber.jpg'), 'pepino':_S('cucumber.jpg'),
  'chile verde anaheim':_S('anaheim-chili.jpg'), 'chile jalapeno':_S('jalapeno-pepper.jpg'),
  'chile habanero':_S('habanero-pepper.jpg'), 'chile serrano':_S('serrano-pepper.jpg'),
  'chile poblano':_S('poblano-pepper.jpg'),
  'chiles chipotles frescos':_S('chipotle-chile.jpg'), 'chile':_S('anaheim-chili.jpg'),
  'pimiento rojo':_S('red-pepper.jpg'), 'pimiento amarillo':_S('yellow-pepper.jpg'),
  'pimiento verde':_S('green-pepper.jpg'), 'pimiento':_S('red-pepper.jpg'),
  'brocoli':_S('broccoli.jpg'), 'coliflor':_S('cauliflower.jpg'),
  'col morada':_S('red-cabbage.jpg'), 'col de bruselas':_S('brussels-sprouts.jpg'),
  'col blanca':_S('cabbage.jpg'), 'col':_S('cabbage.jpg'),
  'lechuga romana':_S('romaine-lettuce.jpg'), 'lechuga orejona':_S('iceberg-lettuce.jpg'), 'lechuga':_S('romaine-lettuce.jpg'),
  'espinaca baby':_S('baby-spinach.jpg'), 'espinaca':_S('spinach.jpg'),
  'acelga':_S('swiss-chard.jpg'), 'kale col rizada':_S('kale.jpg'), 'kale':_S('kale.jpg'),
  'apio nabo':_S('celeriac.jpg'), 'apio':_S('celery.jpg'),
  'poro puerro':_S('leeks.jpg'), 'poro':_S('leeks.jpg'),
  'nopal':_S('cactus-pear.jpg'), 'nopales':_S('cactus-pear.jpg'),
  'hongo portobello':_S('portobello-mushrooms.jpg'),
  'champinon blanco':_S('mushrooms.jpg'), 'champinon':_S('mushrooms.jpg'), 'hongo':_S('mushrooms.jpg'),
  'elote':_S('corn.jpg'), 'alcachofa':_S('artichoke.jpg'),
  'esparrago':_S('asparagus.jpg'), 'esparragos':_S('asparagus.jpg'),
  'berenjena':_S('eggplant.jpg'),
  'jicama':_S('jicama.jpg'), 'yuca':_S('cassava.jpg'),
  'brotes de soya':_S('bean-sprouts.jpg'),
  'arugula':_S('arugula.jpg'), 'hinojo':_S('fennel.jpg'), 'endivia':_S('endive.jpg'),
  'verdolaga':_S('purslane.jpg'), 'flor de calabaza':_S('squash-blossoms.jpg'),
  // Hierbas
  'cilantro':_S('cilantro.jpg'), 'perejil':_S('parsley.jpg'),
  'albahaca':_S('fresh-basil.jpg'), 'romero':_S('rosemary.jpg'), 'tomillo':_S('thyme.jpg'),
  'menta hierbabuena':_S('spearmint.jpg'), 'menta':_S('spearmint.jpg'), 'hierbabuena':_S('spearmint.jpg'),
  'epazote':_S('epazote.jpg'), 'hoja de laurel':_S('bay-leaves.jpg'), 'laurel':_S('bay-leaves.jpg'),
  'oregano fresco':_S('oregano.jpg'), 'oregano':_S('oregano.jpg'),
  'jengibre':_S('ginger.jpg'), 'curcuma fresca':_S('turmeric.jpg'), 'curcuma':_S('turmeric.jpg'),
};

/** Normaliza nombre: quita tildes, minúsculas, quita chars especiales */
function normalize(nombre) {
  return (nombre || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z\s]/g, '').trim();
}

/** Busca imagen Spoonacular por nombre (exacto o parcial) */
function getImgUrl(nombre) {
  const norm = normalize(nombre);
  if (SPOON_MAP[norm]) return SPOON_MAP[norm];
  // Intenta con substrings más cortos (de más largo a más corto)
  const words = norm.split(/\s+/);
  for (let len = words.length - 1; len >= 1; len--) {
    const key = words.slice(0, len).join(' ');
    if (SPOON_MAP[key]) return SPOON_MAP[key];
  }
  return null;
}

/** Prioridad: imagen guardada (Firestore) → Spoonacular dinámico → placeholder */
function resolveImg(producto) {
  const saved = producto.imagen || '';
  const isAutoGenerated =
    saved.includes('pexels.com') || saved.includes('loremflickr.com') ||
    saved.includes('placehold.co') || saved.includes('themealdb.com');
  if (saved && !isAutoGenerated) return saved;
  return getImgUrl(producto.nombre)
    || `https://placehold.co/300x200/fff8f3/f97316?text=${encodeURIComponent(producto.nombre || 'Producto')}`;
}

export default function ProductCard({ producto, onAgregar }) {
  const emoji    = CAT_EMOJI[producto.categoria] || "";
  const stock    = producto.stock ?? 999;
  const agotado  = stock <= 0;
  const pocStock = stock > 0 && stock <= 5;

  const unidadBase  = producto.unidad || "pieza";
  const dualCfg     = getDualConfig(producto);   // { unidad1, unidad2 } | null
  const dual        = dualCfg !== null;
  const opcsUnidad  = getUnitOptions(unidadBase);
  const presets     = QUANTITY_PRESETS[unidadBase] || [];

  // Modo dual: unidad1 ("pieza"|"manojo") | unidad2 ("kg")
  const [modoDual,   setModoDual]   = useState(dualCfg?.unidad1 ?? "pieza");

  // Estado: null = sin preset seleccionado (modo custom)
  const [presetIdx,  setPresetIdx]  = useState(null);
  const [cantidad,   setCantidad]   = useState("");
  const [unidadSel,  setUnidadSel]  = useState(opcsUnidad[0]?.val ?? unidadBase);
  const [customVis,  setCustomVis]  = useState(presets.length === 0);

  // Nota de madurez (solo aguacate)
  const esAguacate = normalize(producto.nombre).includes('aguacate hass');
  const [semiduras,      setSemiduras]      = useState(0);
  const [semidurasCustom, setSemidurasCustom] = useState(false);
  const [duros,          setDuros]          = useState(0);
  const [durosCustom,    setDurosCustom]    = useState(false);

  // Cambiar modo dual (pieza ↔ kg) resetea selección
  const cambiarModo = (modo) => {
    setModoDual(modo);
    setPresetIdx(null);
    setCantidad("");
    setUnidadSel(modo === "kg" ? "kg" : "pieza");
    setCustomVis(modo === "kg"); // kg siempre muestra input libre
  };

  // Seleccionar un chip
  const selPreset = (i, p) => {
    setPresetIdx(i);
    setCantidad(p.cantidad);
    setUnidadSel(p.unidad);
    setCustomVis(false);
  };

  // Campo personalizado: deselecciona chips
  const handleCustomCantidad = (val) => {
    setPresetIdx(null);
    const v = parseFloat(val);
    setCantidad(isNaN(v) || v <= 0 ? "" : v);
  };
  const handleCustomUnidad = (val) => {
    setPresetIdx(null);
    setUnidadSel(val);
  };

  // Para productos dual: presets y unidad activa dependen del modo
  const presetsActivos = dual
    ? (modoDual === dualCfg?.unidad2 ? QUANTITY_PRESETS["kg"] || [] : UNIDAD1_PRESETS[dualCfg?.unidad1] || [])
    : presets;
  const unidadActiva = dual ? modoDual : unidadSel;

  const cantidadFinal = Number(cantidad) || 0;

  const handleAgregar = () => {
    if (agotado || cantidadFinal <= 0) return;
    let nota;
    if (esAguacate && modoDual === dualCfg?.unidad1 && (semiduras > 0 || duros > 0)) {
      const partes = [];
      if (semiduras > 0) partes.push(`${semiduras} semiduro${semiduras>1?'s':''}`);
      if (duros     > 0) partes.push(`${duros} duro${duros>1?'s':''}`);
      nota = partes.join(', ');
    }
    onAgregar(producto.id, cantidadFinal, dual ? unidadActiva : unidadSel, nota);
    setSemiduras(0); setSemidurasCustom(false);
    setDuros(0);     setDurosCustom(false);
    // Reset
    setPresetIdx(null);
    setCantidad("");
    if (!dual && presets.length > 0) setCustomVis(false);
    if (dual && modoDual === "pieza") setCustomVis(false);
  };

  return (
    <div className="tarjeta">
      <div style={{ position: "relative" }}>
        <img
          src={resolveImg(producto)}
          alt={producto.nombre}
          className="imagen-producto"
          onError={(e) => {
            e.target.src = `https://placehold.co/300x200/fff8f3/f97316?text=${encodeURIComponent(producto.nombre)}`;
          }}
        />
        {agotado && (
          <div style={{
            position: "absolute", inset: 0,
            background: "rgba(255,255,255,.75)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{
              background: "#ef4444", color: "#fff",
              padding: "6px 14px", borderRadius: "100px",
              fontSize: "12px", fontWeight: "700", letterSpacing: "1px",
            }}>AGOTADO</span>
          </div>
        )}
      </div>

      <div className="contenido-tarjeta">
        <h3>{producto.nombre}</h3>
        <p className="marca">
          {emoji} {producto.categoria} · {unidadBase}
        </p>
        <div className="estrellas">{producto.estrellas}</div>

        {/* PRECIOS OCULTOS — descomentar cuando se quieran mostrar
        <div className="precio-contenedor">
          {producto.precioOriginal > producto.precio && (
            <span className="precio-original">${producto.precioOriginal}</span>
          )}
          <span className="precio-descuento">${producto.precio}</span>
          <span style={{ fontSize: "11px", color: "var(--text-muted)", marginLeft: "4px" }}>
            /{unidadBase}
          </span>
        </div>
        */}

        {!agotado && pocStock && (
          <p style={{ fontSize: "11px", color: "#f97316", fontWeight: "600", margin: "2px 0 0" }}>
            Solo quedan {stock} {stock === 1 ? "unidad" : "unidades"}
          </p>
        )}

        {/* ── Selector de cantidad ── */}
        {!agotado && (
          <div className="qty-selector">

            {/* Toggle unidad1 / kg para productos dual */}
            {dual && (
              <div className="qty-modo-toggle">
                <button
                  type="button"
                  className={`qty-modo-btn ${modoDual === dualCfg.unidad1 ? "qty-modo-activo" : ""}`}
                  onClick={() => cambiarModo(dualCfg.unidad1)}
                >
                  {dualCfg.unidad1 === "manojo" ? "Manojos" : dualCfg.unidad1 === "cono" ? "Conos" : dualCfg.unidad1 === "domo" ? "Domos" : "Piezas"}
                </button>
                <button
                  type="button"
                  className={`qty-modo-btn ${modoDual === dualCfg.unidad2 ? "qty-modo-activo" : ""}`}
                  onClick={() => cambiarModo(dualCfg.unidad2)}
                >
                  Por kg
                </button>
              </div>
            )}

            {/* Chips de cantidad rápida */}
            {(dual ? modoDual !== dualCfg.unidad2 : true) && presetsActivos.length > 0 && (
              <div className="qty-chips">
                {presetsActivos.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`qty-chip ${presetIdx === i ? "qty-chip-activo" : ""}`}
                    onClick={() => selPreset(i, p)}
                  >
                    {p.label}
                  </button>
                ))}
                {/* Botón para ingresar cantidad personalizada */}
                <button
                  type="button"
                  className={`qty-chip qty-chip-custom ${customVis && presetIdx === null ? "qty-chip-activo" : ""}`}
                  onClick={() => { setCustomVis(true); setPresetIdx(null); setCantidad(""); }}
                  title="Cantidad personalizada"
                >
                  Otra
                </button>
              </div>
            )}

            {/* Modo kg dual: input decimal directo */}
            {dual && modoDual === dualCfg.unidad2 && (
              <div className="qty-custom">
                <input
                  type="number"
                  min="0.01"
                  step="0.5"
                  value={cantidad}
                  onChange={(e) => handleCustomCantidad(e.target.value)}
                  className="input-cantidad"
                  placeholder="Ej: 1.5"
                  autoFocus
                  aria-label="Cantidad en kg"
                />
                <span className="select-unidad" style={{ display:"flex", alignItems:"center", justifyContent:"center", fontWeight:600, fontSize:13 }}>kg</span>
              </div>
            )}

            {/* Campo personalizado (no dual): siempre visible si no hay presets, o si el usuario lo activó */}
            {!dual && customVis && (
              <div className="qty-custom">
                <input
                  type="number"
                  min="0.01"
                  step={unidadSel === "g" || unidadSel === "ml" ? "50" : "0.5"}
                  value={cantidad}
                  onChange={(e) => handleCustomCantidad(e.target.value)}
                  className="input-cantidad"
                  placeholder="0"
                  autoFocus={presets.length > 0}
                  aria-label="Cantidad"
                />
                <select
                  value={unidadSel}
                  onChange={(e) => handleCustomUnidad(e.target.value)}
                  className="select-unidad"
                  aria-label="Unidad"
                >
                  {opcsUnidad.map((o) => (
                    <option key={o.val} value={o.val}>{o.label}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Campo personalizado para dual en modo unidad1 (pieza/manojo) */}
            {dual && modoDual !== dualCfg.unidad2 && customVis && (
              <div className="qty-custom">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={cantidad}
                  onChange={(e) => handleCustomCantidad(e.target.value)}
                  className="input-cantidad"
                  placeholder="0"
                  autoFocus
                  aria-label={`Cantidad en ${dualCfg.unidad1}`}
                />
                <span className="select-unidad" style={{ display:"flex", alignItems:"center", justifyContent:"center", fontWeight:600, fontSize:13 }}>
                  {dualCfg.unidad1}
                </span>
              </div>
            )}

            {/* Selector de madurez — solo aguacate en modo pieza */}
            {esAguacate && dual && modoDual === dualCfg?.unidad1 && (
              <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:6 }}>
                <div>
                  <p style={{ fontSize:12, color:"#64748b", fontWeight:600, margin:"0 0 4px" }}>
                    ¿Cuántos semiduro?{cantidadFinal > 0 ? ` (de ${cantidadFinal})` : ''}
                  </p>
                  <div className="qty-chips" style={{ flexWrap:"wrap" }}>
                    {Array.from({length: (cantidadFinal > 0 ? Math.max(cantidadFinal - duros, 0) : 6) + 1}, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`qty-chip ${semiduras === i ? "qty-chip-activo" : ""}`}
                        onClick={() => { setSemiduras(i); setSemidurasCustom(false); }}
                      >
                        {i === 0 ? "Ninguno" : i}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`qty-chip qty-chip-custom ${semidurasCustom ? "qty-chip-activo" : ""}`}
                      onClick={() => setSemidurasCustom(true)}
                      title="Cantidad personalizada"
                    >Otra</button>
                  </div>
                  {semidurasCustom && (
                    <input
                      type="number" min="0" step="1"
                      className="input-cantidad"
                      style={{ width:80, marginTop:4 }}
                      placeholder="0"
                      autoFocus
                      onChange={(e) => { const v=parseInt(e.target.value); setSemiduras(isNaN(v)||v<0?0:v); }}
                    />
                  )}
                </div>
                <div>
                  <p style={{ fontSize:12, color:"#64748b", fontWeight:600, margin:"0 0 4px" }}>
                    ¿Cuántos duro?{cantidadFinal > 0 ? ` (de ${cantidadFinal})` : ''}
                  </p>
                  <div className="qty-chips" style={{ flexWrap:"wrap" }}>
                    {Array.from({length: (cantidadFinal > 0 ? Math.max(cantidadFinal - semiduras, 0) : 6) + 1}, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`qty-chip ${duros === i ? "qty-chip-activo" : ""}`}
                        onClick={() => { setDuros(i); setDurosCustom(false); }}
                      >
                        {i === 0 ? "Ninguno" : i}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`qty-chip qty-chip-custom ${durosCustom ? "qty-chip-activo" : ""}`}
                      onClick={() => setDurosCustom(true)}
                      title="Cantidad personalizada"
                    >Otra</button>
                  </div>
                  {durosCustom && (
                    <input
                      type="number" min="0" step="1"
                      className="input-cantidad"
                      style={{ width:80, marginTop:4 }}
                      placeholder="0"
                      autoFocus
                      onChange={(e) => { const v=parseInt(e.target.value); setDuros(isNaN(v)||v<0?0:v); }}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Resumen de selección */}
            {cantidadFinal > 0 && (
              <div className="qty-resumen">
                {cantidadFinal} {dual ? unidadActiva : unidadSel} seleccionado{cantidadFinal !== 1 ? "s" : ""}
              </div>
            )}
          </div>
        )}

        <button
          className="btn-agregar"
          onClick={handleAgregar}
          disabled={agotado || cantidadFinal <= 0}
          style={(agotado || cantidadFinal <= 0) ? { opacity: 0.4, cursor: "not-allowed", background: "#ccc" } : {}}
        >
          {agotado ? "AGOTADO" : cantidadFinal > 0 ? `+ AGREGAR ${cantidadFinal} ${dual ? unidadActiva : unidadSel}` : "ELIGE CANTIDAD"}
        </button>
      </div>
    </div>
  );
}
