export default function CartPanel({
  carrito, abierto, onCerrar,
  onSetCantidad, onEliminar, onVaciar, onCheckout,
}) {

  return (
    <>
      <div id="carrito-overlay" className={abierto ? "activo" : ""} onClick={onCerrar} />
      <aside id="carrito-panel" className={abierto ? "abierto" : ""}>
        <div className="panel-header">
          <h2>// Carrito</h2>
          <button onClick={onCerrar} title="Cerrar">✕</button>
        </div>

        <div id="carrito-items">
          {carrito.length === 0 ? (
            <div className="carrito-vacio">
              <span className="icono-vacio"></span>
              <p>Tu carrito está vacío</p>
            </div>
          ) : (
            carrito.map((item) => (
              <div key={item.id} className="carrito-item">
                <div className="item-info">
                  <p className="item-nombre">{item.nombre}</p>
                  {item.nota && (
                    <p style={{ fontSize:11, color:"#f97316", fontWeight:600, margin:"1px 0 0" }}>
                      {item.nota}
                    </p>
                  )}
                  <p className="item-marca">{item.categoria}</p>
                </div>

                {/* ── Cantidad editable ── */}
                <div className="item-controles">
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={item.cantidadSolicitada ?? 1}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v) && v > 0) onSetCantidad(item.id, v);
                    }}
                    className="input-cantidad-cart"
                    aria-label={`Cantidad de ${item.nombre}`}
                  />
                  <span className="unidad-cart">{item.unidadSolicitada ?? item.unidad}</span>
                </div>

                <div className="item-precio-wrap">
                  <button className="btn-eliminar" onClick={() => onEliminar(item.id)} title="Eliminar">✕</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="panel-footer">
          <div className="resumen-linea resumen-total">
            <span className="resumen-label">{carrito.length} producto{carrito.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="panel-acciones">
            <button id="btn-vaciar" onClick={onVaciar}>Vaciar</button>
            <button
              className="btn-checkout"
              onClick={onCheckout}
            >
              Proceder al pago ({carrito.length})
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
