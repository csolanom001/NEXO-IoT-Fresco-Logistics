/* ────────────────────────────────────────────────────────────────────
   TAB PEDIDOS — listado operativo, estados y busqueda
──────────────────────────────────────────────────────────────────── */
import { useState } from "react";
import { updateDoc, doc } from "firebase/firestore";
import { ref, update } from "firebase/database";
import { db, rtdb } from "../../firebase";
import { fmtPrecio } from "../../utils/unidades";
import { formatFolio } from "../../utils/folio";
import { ESTADOS, SIGUIENTE_ESTADO, formatFecha, minutosDesde } from "../../utils/adminHelpers";
import { liberarEtiqueta, despacharManual, rutaDispositivo } from "../../utils/bodega";
import AsignarEtiquetaModal from "./AsignarEtiquetaModal";
import styles from "../../pages/Admin.module.css";

export default function TabPedidos({
  pedidos, loadingPedidos, diasVentana, setDiasVentana, nuevosIds,
}) {
  const [buscarCliente, setBuscarCliente] = useState(""); // filtro por nombre o folio
  const [asignando, setAsignando] = useState(null);        // pedido en asignacion de etiqueta

  const guardarCambioPedido = async (pedidoId, campos) => {
    try {
      await updateDoc(doc(db, "pedidos", pedidoId), campos);
    } catch {
      // Respaldo en RTDB cuando se prueba con la cuenta del dispositivo sin cuenta admin de Firestore
      await update(ref(rtdb, rutaDispositivo(`pedidos_estado/${pedidoId}`)), campos);
    }
  };

  const avanzarEstado = async (pedido) => {
    const sig = SIGUIENTE_ESTADO[pedido.estado];
    if (!sig) return;
    await guardarCambioPedido(pedido.id, { estado: sig });
    if (sig === "entregado") await liberarEtiqueta(pedido.etiquetaUid);
  };

  const cancelarPedido = (pedido) => {
    if (window.confirm("¿Cancelar este pedido?"))
      guardarCambioPedido(pedido.id, { estado: "cancelado" })
        .then(() => liberarEtiqueta(pedido.etiquetaUid));
  };

  const despacharSinCompuerta = async (pedido) => {
    if (!window.confirm("Despachar sin pasar por la compuerta? Usalo solo si el lector falla.")) return;
    try { await despacharManual(pedido); }
    catch(e){ alert("No se pudo despachar: "+e.message); }
  };

  // Marca/desmarca un producto como "ya colocado" y lo guarda en Firestore (o RTDB de respaldo)
  const togglePreparado = async (pedido, idx) => {
    const nuevos = (pedido.productos||[]).map((it,i)=> i===idx ? {...it, preparado: !it.preparado} : it);
    try { await guardarCambioPedido(pedido.id, { productos: nuevos }); }
    catch(e){ alert("No se pudo guardar el avance: "+e.message); }
  };

  return (
    <div className={styles.pedidosPanel}>
      <div className={styles.statsRow}>
        {Object.entries(ESTADOS).map(([key,cfg])=>(
          <div className={styles.stat} key={key}>
            <span className={styles.statNum} style={{color:cfg.color}}>{pedidos.filter(p=>p.estado===key).length}</span>
            <span className={styles.statLabel}>{cfg.label}</span>
          </div>
        ))}
      </div>
      <div className={styles.buscarPedidoRow}>
        <input
          className={styles.searchInput}
          placeholder="Buscar por nombre de cliente o folio..."
          value={buscarCliente}
          onChange={e=>setBuscarCliente(e.target.value)}
        />
        {buscarCliente && (
          <button className={styles.btnLimpiarBusq} onClick={()=>setBuscarCliente("")} title="Limpiar búsqueda">✕</button>
        )}
      </div>

      {loadingPedidos ? <div className={styles.empty}>Cargando pedidos...</div>
      : pedidos.length===0 ? <div className={styles.empty}>Sin pedidos en los ultimos {diasVentana} dias.</div>
      : (() => {
        const termino = buscarCliente.trim().toLowerCase();
        const terminoFolio = termino.replace(/^#/, "").replace(/^0+/, ""); // folio sin # ni ceros a la izquierda
        const pedidosFiltrados = termino
          ? pedidos.filter(p => {
              const nombre = (p.clienteNombre||"").toLowerCase();
              const folio  = formatFolio(p).toLowerCase(); // "00000008" o id viejo
              return nombre.includes(termino)
                  || folio.includes(termino)
                  || (terminoFolio && p.folio != null && String(p.folio).includes(terminoFolio));
            })
          : pedidos;
        return pedidosFiltrados.length===0 ? (
          <div className={styles.empty}>
            Sin resultados para «{buscarCliente}» en los ultimos {diasVentana} dias.
            <div style={{fontSize:"12px", color:"#9c7a5a", marginTop:"6px"}}>
              Si el pedido es mas viejo, usa «Cargar 30 dias mas» aqui abajo.
            </div>
          </div>
        ) : (
        <div className={styles.tableWrapper}>
          {pedidosFiltrados.map(pedido=>{
            const est     = ESTADOS[pedido.estado]||ESTADOS.pendiente;
            const sig     = SIGUIENTE_ESTADO[pedido.estado];
            const esNuevo = nuevosIds.has(pedido.id) || minutosDesde(pedido.creadoEn) < 10;
            const itemsPed   = pedido.productos || [];
            const itemsListos = itemsPed.filter(it=>it.preparado).length;
            return (
              <div key={pedido.id} className={`${styles.pedidoCard} ${esNuevo ? styles.pedidoNuevo : ""}`}>
                <div className={styles.pedidoHeader}>
                  <div className={styles.pedidoInfo}>
                    <span className={styles.pedidoNum}>#{formatFolio(pedido)}</span>
                    <span className={styles.pedidoFecha}>{formatFecha(pedido.creadoEn)}</span>
                    {esNuevo && <span className={styles.badgeNuevo}>NUEVO</span>}
                  </div>
                  <div style={{display:"flex",gap:"8px",alignItems:"center"}}>
                    {pedido.etiquetaUid && <span className={styles.pedidoEstado} style={{color:"#57534e",background:"#f5f5f4",fontFamily:"'IBM Plex Mono', monospace"}} title="Etiqueta NFC asignada">{pedido.etiquetaUid}</span>}
                    <span className={styles.pedidoEstado} style={{color:est.color,background:est.bg}}>{est.label}</span>
                  </div>
                </div>
                <div className={styles.pedidoCliente}>
                  <div className={styles.pedidoClienteNombre}>{pedido.clienteNombre}</div>
                  <div className={styles.pedidoClienteDetalle}>{pedido.clienteEmail}</div>
                  <div className={styles.pedidoClienteDetalle}>{pedido.clienteTelefono}</div>
                  <div className={styles.pedidoClienteDetalle}>{pedido.clienteDireccion}</div>
                  {pedido.requiereFactura && pedido.facturacion && (
                    <div className={styles.pedidoFactura}>
                      <span className={styles.pedidoFacturaBadge}>Factura</span>
                      <span> RFC: <strong>{pedido.facturacion.rfc}</strong> - {pedido.facturacion.razonSocial}</span>
                    </div>
                  )}
                </div>
                {itemsPed.length > 0 && (
                  <div className={styles.prepResumen}>
                    Colocados: <strong>{itemsListos}/{itemsPed.length}</strong>
                    {itemsListos === itemsPed.length && <span className={styles.prepCompleto}>· ¡Pedido completo!</span>}
                  </div>
                )}
                <div className={styles.pedidoProductos}>
                  {itemsPed.map((item,i)=>(
                    <div key={i} className={`${styles.pedidoItem} ${item.preparado ? styles.pedidoItemListo : ""}`}
                         onClick={()=>togglePreparado(pedido,i)} title="Tocar para marcar como colocado">
                      <span className={`${styles.checkProd} ${item.preparado ? styles.checkProdOn : ""}`} aria-hidden="true">{item.preparado ? "✓" : ""}</span>
                      {item.imagen && <img src={item.imagen} alt={item.nombre} className={styles.pedidoItemImg} onError={e=>{e.target.style.display="none";}}/>}
                      <span className={styles.pedidoItemNombre}>{item.nombre}</span>
                      <span className={styles.pedidoItemCant}><strong>{item.cantidadSolicitada??item.cantidad??1} {item.unidadSolicitada??item.unidad}</strong></span>
                      <span className={styles.pedidoItemPrecio}>{fmtPrecio(item.precioLinea ?? item.precio*(item.cantidadSolicitada??item.cantidad??1)*(item.factor??1))}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.pedidoFooter}>
                  <div className={styles.pedidoTotal}>Total: <strong>{fmtPrecio(pedido.total)}</strong></div>
                  <div className={styles.pedidoAcciones}>
                    {sig && <button className={styles.btnAvanzar} onClick={()=>avanzarEstado(pedido)} style={{background:ESTADOS[sig].color}}>{ESTADOS[sig].label}</button>}
                    {pedido.estado==="preparando" && (
                      <button className={styles.btnAvanzar} onClick={()=>setAsignando(pedido)} style={{background:ESTADOS.listo.color}}
                        title={itemsListos<itemsPed.length ? "Aun hay productos sin colocar" : "Vincular la caja a una etiqueta NFC"}>
                        Asignar etiqueta
                      </button>
                    )}
                    {pedido.estado==="listo" && (<>
                      <span className={styles.pedidoClienteDetalle} style={{alignSelf:"center"}}>Esperando salida por la compuerta</span>
                      <button className={styles.btnEdit} onClick={()=>setAsignando(pedido)}>Reasignar</button>
                      <button className={styles.btnEdit} onClick={()=>despacharSinCompuerta(pedido)}>Despacho manual</button>
                    </>)}
                    {pedido.estado!=="cancelado"&&pedido.estado!=="entregado"&&(
                      <button className={styles.btnCancelar} onClick={()=>cancelarPedido(pedido)}>Cancelar</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        );
      })()
      }
      {!loadingPedidos && (
        <div style={{textAlign:"center", padding:"14px 0"}}>
          <span style={{fontSize:"12px", color:"#9c7a5a", marginRight:"10px"}}>
            Mostrando ultimos {diasVentana} dias
          </span>
          <button className={styles.btnImprimir} onClick={()=>setDiasVentana(d=>d+30)}>
            Cargar 30 dias mas
          </button>
        </div>
      )}
      {asignando && (
        <AsignarEtiquetaModal pedido={asignando} onCerrar={()=>setAsignando(null)} />
      )}
    </div>
  );
}
