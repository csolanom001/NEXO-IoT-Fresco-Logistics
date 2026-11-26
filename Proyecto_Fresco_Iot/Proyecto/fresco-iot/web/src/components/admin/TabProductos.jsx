/* ────────────────────────────────────────────────────────────────────
   TAB PRODUCTOS — CRUD del catalogo, seed y repoblacion
──────────────────────────────────────────────────────────────────── */
import { useState } from "react";
import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  serverTimestamp, getDocs, writeBatch,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import { SEED_PRODUCTOS } from "../../data/productos";
import { UNIDADES, ESTRELLAS, EMPTY_FORM } from "../../utils/adminHelpers";
import styles from "../../pages/Admin.module.css";

export default function TabProductos({ productos, loading, msg, showMsg }) {
  const [seeding, setSeeding]       = useState(false);
  const [search, setSearch]         = useState("");
  const [filterCat, setFilterCat]   = useState("todas");
  const [modal, setModal]           = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [saving, setSaving]         = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [seedPendientes, setSeedPendientes] = useState(null); // lista de productos a confirmar
  const [seedSeleccion, setSeedSeleccion]   = useState({});   // { nombre: true/false }
  const [editImgId, setEditImgId]   = useState(null);     // ID del producto cuya imagen se está editando
  const [editImgUrl, setEditImgUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false); // subida a Storage en progreso

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const col = collection(db,"productos");
      const [snap, snapBloq] = await Promise.all([
        getDocs(col),
        getDocs(collection(db,"productos_bloqueados"))
      ]);
      const existentes = new Set(snap.docs.map(d=>d.data().nombre?.trim().toLowerCase()));
      const bloqueados = new Set(snapBloq.docs.map(d=>d.data().nombre?.trim().toLowerCase()));
      const nuevos = SEED_PRODUCTOS.filter(p => {
        const n = p.nombre?.trim().toLowerCase();
        return !existentes.has(n) && !bloqueados.has(n);
      });
      if (nuevos.length === 0) { showMsg("Todos los productos ya existen en la BD."); setSeeding(false); return; }
      // Mostrar modal de confirmación con checkboxes
      const sel = {};
      nuevos.forEach(p => { sel[p.nombre] = true; });
      setSeedSeleccion(sel);
      setSeedPendientes(nuevos);
    } catch { showMsg("Error al poblar la BD."); }
    finally { setSeeding(false); }
  };

  const handleSeedConfirmar = async () => {
    const elegidos = seedPendientes.filter(p => seedSeleccion[p.nombre]);
    setSeedPendientes(null);
    if (elegidos.length === 0) { showMsg("No se agregó ningún producto."); return; }
    setSeeding(true);
    try {
      const col = collection(db,"productos");
      await Promise.all(elegidos.map(p => addDoc(col,{...p, creadoEn: serverTimestamp()})));
      showMsg(`${elegidos.length} producto(s) agregado(s).`);
    } catch { showMsg("Error al agregar productos."); }
    finally { setSeeding(false); }
  };

  const handleLimpiar = async () => {
    if (!window.confirm(`Esto borrará los ${productos.length} productos actuales y cargará los ${SEED_PRODUCTOS.length} del catálogo. ¿Continuar?`)) return;
    setSeeding(true);
    try {
      const col = collection(db,"productos");
      const snap = await getDocs(col);

      // Guardar solo imágenes marcadas explícitamente como personalizadas (imagenCustom: true)
      // Estas imágenes sobrevivirán cualquier repoblación
      const imagenesCustom = {};
      // También guardar productos que NO están en el seed (agregados manualmente)
      const seedNombres = new Set(SEED_PRODUCTOS.map(p => (p.nombre||"").trim().toLowerCase()));
      const productosExtra = [];

      snap.docs.forEach(d => {
        const data = d.data();
        const key = (data.nombre||"").trim().toLowerCase();
        // Imagen personalizada por el admin (via botón "Imagen")
        if (data.nombre && data.imagen && data.imagenCustom === true) {
          imagenesCustom[key] = data.imagen;
        }
        // Producto custom (no está en el catálogo base)
        if (data.nombre && !seedNombres.has(key)) {
          productosExtra.push(data);
        }
      });

      // Borrar todo
      const batch = writeBatch(db);
      snap.docs.forEach(d=>batch.delete(d.ref));
      await batch.commit();

      // Re-agregar seed con imágenes custom preservadas
      const batch2 = writeBatch(db);
      SEED_PRODUCTOS.forEach(p => {
        const key = (p.nombre||"").trim().toLowerCase();
        // Si el admin cambió manualmente esta imagen, usar la suya; si no, usar la del seed
        const imagenFinal = imagenesCustom[key] || p.imagen;
        const imagenCustom = !!imagenesCustom[key];
        batch2.set(doc(col), {...p, imagen: imagenFinal, imagenCustom, creadoEn: serverTimestamp()});
      });

      // Re-agregar productos extra (custom) con sus imágenes
      productosExtra.forEach(p => {
        batch2.set(doc(col), {...p, creadoEn: serverTimestamp()});
      });

      await batch2.commit();
      const extraMsg = productosExtra.length > 0 ? ` (+${productosExtra.length} productos personalizados conservados)` : "";
      showMsg(`BD limpiada y recargada con ${SEED_PRODUCTOS.length} productos${extraMsg}.`);
    } catch { showMsg("Error al limpiar la BD."); }
    finally { setSeeding(false); }
  };

  // Sube un archivo al Firebase Storage y devuelve la URL pública
  const subirImagen = async (file, onUrl) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const ext = file.name.split(".").pop();
      const ruta = `productos/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const storageRef = ref(storage, ruta);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      onUrl(url);
    } catch (e) {
      showMsg("Error al subir imagen: " + (e.message || e));
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveImg = async (id) => {
    if (!editImgUrl.trim()) return;
    try {
      // imagenCustom: true → marca esta imagen como asignada manualmente
      await updateDoc(doc(db,"productos",id), { imagen: editImgUrl.trim(), imagenCustom: true });
      showMsg("Imagen actualizada y guardada permanentemente.");
    } catch { showMsg("Error al actualizar imagen."); }
    setEditImgId(null);
    setEditImgUrl("");
  };

  const openAdd  = () => { setForm(EMPTY_FORM); setEditTarget(null); setModal("add"); };
  const openEdit = (p) => { setForm({...EMPTY_FORM,...p}); setEditTarget(p); setModal("edit"); };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    setSaving(true);
    try {
      const data = {
        nombre:form.nombre.trim(), categoria:form.categoria,
        precio:parseFloat(form.precio)||0, precioOriginal:parseFloat(form.precioOriginal)||0,
        imagen:form.imagen.trim(), estrellas:form.estrellas,
        descripcion:form.descripcion.trim(), stock:parseInt(form.stock)||0, unidad:form.unidad,
        // Si el admin llenó el campo imagen, marcarlo como personalizado
        imagenCustom: !!form.imagen.trim(),
      };
      if (modal==="add") { await addDoc(collection(db,"productos"),{...data,creadoEn:serverTimestamp()}); showMsg("Producto agregado."); }
      else if (editTarget?.id) { await updateDoc(doc(db,"productos",editTarget.id),data); showMsg("Actualizado."); }
      setModal(null);
    } catch { showMsg("Error al guardar."); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    try {
      const prod = productos.find(p => p.id === id);
      await deleteDoc(doc(db,"productos",id));
      if (prod?.nombre) {
        await addDoc(collection(db,"productos_bloqueados"), {
          nombre: prod.nombre.trim().toLowerCase(),
          borradoEn: serverTimestamp()
        });
      }
      setDeleteConfirm(null); showMsg("Eliminado.");
    }
    catch { showMsg("Error al eliminar."); }
  };

  const categoriasUnicas = Array.from(new Set(
    productos.map(p=>(p.categoria||"").trim().toLowerCase()).filter(Boolean)
  )).sort();

  const visible = productos.filter(p => {
    const matchCat    = filterCat==="todas"||(p.categoria||"").trim().toLowerCase()===filterCat;
    const matchSearch = (p.nombre||"").toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const catCount  = (c) => productos.filter(p=>(p.categoria||"").trim().toLowerCase()===c.trim().toLowerCase()).length;
  const handleFC  = (e) => setForm(f=>({...f,[e.target.name]:e.target.value}));

  return (
    <>
      <div className={styles.statsRow}>
        <div className={styles.stat}><span className={styles.statNum}>{productos.length}</span><span className={styles.statLabel}>Total</span></div>
        {categoriasUnicas.map(c=>(
          <div className={styles.stat} key={c}><span className={styles.statNum}>{catCount(c)}</span><span className={styles.statLabel}>{c.charAt(0).toUpperCase()+c.slice(1)}</span></div>
        ))}
      </div>
      <div className={styles.toolbar}>
        <input className={styles.searchInput} placeholder="Buscar producto..." value={search} onChange={e=>setSearch(e.target.value)} />
        <select className={styles.select} value={filterCat} onChange={e=>setFilterCat(e.target.value)}>
          <option value="todas">Todas las categorías</option>
          {categoriasUnicas.map(c=><option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
        </select>
        <button className={styles.btnAdd} onClick={openAdd}>+ Agregar</button>
        <button className={styles.btnSeed} onClick={handleSeed} disabled={seeding}>
          {seeding?"Poblando…":`Poblar BD (${SEED_PRODUCTOS.length} productos)`}
        </button>
        <button
          className={`${styles.btnSeed} ${styles.btnDanger}`}
          onClick={handleLimpiar}
          disabled={seeding}
        >
          {seeding?"Procesando…":"Limpiar y Repoblar"}
        </button>
      </div>
      {msg && <div className={styles.msg}>{msg}</div>}
      {loading ? <div className={styles.empty}>Cargando…</div>
      : visible.length===0 ? <div className={styles.empty}>{productos.length===0?"BD vacía. Haz clic en «Poblar BD».":"Sin resultados."}</div>
      : <div className={styles.tableWrapper}>
          {/* Cards en móvil */}
          <div className={styles.mobileCards}>
            {visible.map(p=>(
              <div key={p.id} className={styles.mobileCard}>
                <img src={p.imagen} alt={p.nombre} className={styles.mobileCardImg}
                  onError={e=>{e.target.src="https://placehold.co/56x56?text=";}} />
                <div className={styles.mobileCardBody}>
                  <div className={styles.mobileCardName}>{p.nombre}</div>
                  <div className={styles.mobileCardMeta}>
                    <span className={`${styles.badge} ${styles[`badge_${p.categoria}`]}`}>{p.categoria}</span>
                    <span className={styles.mobileCardUnidad}>{p.unidad}</span>
                    <span className={styles.price}>${p.precio}</span>
                    <span className={styles.mobileCardStock}>Stock: {Math.round(p.stock * 100) / 100}</span>
                  </div>
                  {editImgId === p.id ? (
                    <div style={{display:"flex",gap:"4px",alignItems:"center",flexWrap:"wrap",marginTop:6}}>
                      <input autoFocus type="text" placeholder="URL de imagen..."
                        value={editImgUrl} onChange={e=>setEditImgUrl(e.target.value)}
                        onKeyDown={e=>{ if(e.key==="Enter") handleSaveImg(p.id); if(e.key==="Escape") setEditImgId(null); }}
                        style={{fontSize:"12px",padding:"4px 8px",border:"1px solid #ccc",borderRadius:"6px",flex:1,minWidth:0}}/>
                      <label style={{padding:"4px 8px",background:"#f97316",color:"#fff",borderRadius:"6px",cursor:"pointer",fontSize:14}}>
                        {uploadingImg?"Subiendo...":"Subir"}
                        <input type="file" accept="image/*" style={{display:"none"}} disabled={uploadingImg}
                          onChange={e=>subirImagen(e.target.files[0],url=>{setEditImgUrl(url);e.target.value="";})}/>
                      </label>
                      <button onClick={()=>handleSaveImg(p.id)} style={{padding:"4px 8px",background:"#22c55e",color:"#fff",border:"none",borderRadius:"6px",cursor:"pointer"}}>✓</button>
                      <button onClick={()=>setEditImgId(null)} style={{padding:"4px 8px",background:"#ef4444",color:"#fff",border:"none",borderRadius:"6px",cursor:"pointer"}}>✕</button>
                    </div>
                  ) : (
                    <div className={styles.mobileCardActions}>
                      <button className={styles.btnEdit} onClick={()=>openEdit(p)}>Editar</button>
                      <button onClick={()=>{setEditImgId(p.id);setEditImgUrl(p.imagen||"");}}
                        style={{padding:"5px 10px",background:"#f97316",color:"#fff",border:"none",borderRadius:"6px",cursor:"pointer",fontSize:13}}>Foto</button>
                      <button className={styles.btnDel} onClick={()=>setDeleteConfirm(p)}>Borrar</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {/* Tabla en escritorio */}
          <table className={styles.table}>
            <thead><tr><th>Imagen</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Unidad</th><th>Acciones</th></tr></thead>
            <tbody>
              {visible.map(p=>(
                <tr key={p.id}>
                  <td><img src={p.imagen} alt={p.nombre} className={styles.thumbnail}
                    onError={e=>{e.target.src="https://placehold.co/48x48?text=";}} /></td>
                  <td className={styles.nameCell}><strong>{p.nombre}</strong><span className={styles.stars}>{p.estrellas}</span></td>
                  <td><span className={`${styles.badge} ${styles[`badge_${p.categoria}`]}`}>{p.categoria}</span></td>
                  <td><span className={styles.price}>${p.precio}</span>
                    {p.precioOriginal>p.precio&&<span className={styles.priceOrig}>${p.precioOriginal}</span>}</td>
                  <td>{Math.round(p.stock * 100) / 100}</td>
                  <td>{p.unidad}</td>
                  <td className={styles.actions}>
                    {editImgId === p.id ? (
                      <span style={{display:"flex",gap:"4px",alignItems:"center",flexWrap:"wrap"}}>
                        <input autoFocus type="text" placeholder="Pega URL o sube archivo..."
                          value={editImgUrl} onChange={e=>setEditImgUrl(e.target.value)}
                          onKeyDown={e=>{ if(e.key==="Enter") handleSaveImg(p.id); if(e.key==="Escape") setEditImgId(null); }}
                          style={{fontSize:"11px",padding:"2px 6px",border:"1px solid #ccc",borderRadius:"4px",width:"150px"}}/>
                        <label style={{fontSize:"11px",padding:"2px 7px",background:"#f97316",color:"#fff",border:"none",borderRadius:"4px",cursor:uploadingImg?"not-allowed":"pointer",fontWeight:700}}>
                          {uploadingImg?"Subiendo...":"Subir"}
                          <input type="file" accept="image/*" style={{display:"none"}} disabled={uploadingImg}
                            onChange={e=>subirImagen(e.target.files[0],url=>{setEditImgUrl(url);e.target.value="";})}/>
                        </label>
                        <button onClick={()=>handleSaveImg(p.id)} style={{fontSize:"11px",padding:"2px 6px",background:"#22c55e",color:"#fff",border:"none",borderRadius:"4px",cursor:"pointer"}}>✓</button>
                        <button onClick={()=>setEditImgId(null)} style={{fontSize:"11px",padding:"2px 6px",background:"#ef4444",color:"#fff",border:"none",borderRadius:"4px",cursor:"pointer"}}>✕</button>
                      </span>
                    ) : (
                      <>
                        <button className={styles.btnEdit} onClick={()=>openEdit(p)}>Editar</button>
                        <button className={styles.btnDel} onClick={()=>setDeleteConfirm(p)}>Borrar</button>
                        <button onClick={()=>{setEditImgId(p.id);setEditImgUrl(p.imagen||"");}} title="Cambiar imagen"
                          style={{fontSize:"11px",padding:"3px 7px",background:"#f97316",color:"#fff",border:"none",borderRadius:"4px",cursor:"pointer",marginLeft:"2px"}}>Imagen</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }

      {/* Modal Add/Edit */}
      {modal && (
        <div className={styles.modalOverlay} onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div className={styles.modalCard}>
            <h3 className={styles.modalTitle}>{modal==="add"?"Agregar producto":"Editar producto"}</h3>
            <form onSubmit={handleSave} className={styles.modalForm}>
              <div className={styles.formRow}><label>Nombre *</label><input name="nombre" value={form.nombre} onChange={handleFC} required placeholder="Nombre" /></div>
              <div className={styles.formRow2}>
                <div className={styles.formRow}><label>Categoría</label>
                  <input name="categoria" list="cat-list" value={form.categoria} onChange={handleFC} placeholder="fruta, verdura…" autoComplete="off"/>
                  <datalist id="cat-list">{categoriasUnicas.map(c=><option key={c} value={c}/>)}</datalist></div>
                <div className={styles.formRow}><label>Unidad</label>
                  <select name="unidad" value={form.unidad} onChange={handleFC}>{UNIDADES.map(u=><option key={u} value={u}>{u}</option>)}</select></div>
              </div>
              <div className={styles.formRow2}>
                <div className={styles.formRow}><label>Precio *</label><input name="precio" type="number" min="0" step="0.01" value={form.precio} onChange={handleFC} required placeholder="0.00"/></div>
                <div className={styles.formRow}><label>Precio Original</label><input name="precioOriginal" type="number" min="0" step="0.01" value={form.precioOriginal} onChange={handleFC} placeholder="0.00"/></div>
              </div>
              <div className={styles.formRow2}>
                <div className={styles.formRow}><label>Stock</label><input name="stock" type="number" min="0" value={form.stock} onChange={handleFC} placeholder="0"/></div>
                <div className={styles.formRow}><label>Estrellas</label><select name="estrellas" value={form.estrellas} onChange={handleFC}>{ESTRELLAS.map(e=><option key={e} value={e}>{e}</option>)}</select></div>
              </div>
              <div className={styles.formRow}>
                <label>Imagen</label>
                <div style={{display:"flex",gap:"6px",alignItems:"center"}}>
                  <input name="imagen" value={form.imagen} onChange={handleFC} placeholder="https://... o sube un archivo" style={{flex:1}}/>
                  <label style={{
                    background: uploadingImg ? "#ccc" : "#f97316",
                    color:"#fff", borderRadius:"6px", padding:"6px 10px",
                    cursor: uploadingImg ? "not-allowed" : "pointer",
                    fontSize:"12px", fontWeight:700, whiteSpace:"nowrap", flexShrink:0,
                  }}>
                    {uploadingImg ? "Subiendo…" : "Subir"}
                    <input type="file" accept="image/*" style={{display:"none"}} disabled={uploadingImg}
                      onChange={e => subirImagen(e.target.files[0], url => {
                        handleFC({ target: { name:"imagen", value: url } });
                        e.target.value = "";
                      })}
                    />
                  </label>
                </div>
              </div>
              {form.imagen && <div className={styles.imagePreview}><img src={form.imagen} alt="preview" onError={e=>{e.target.src="https://placehold.co/120x80?text=Sin+imagen";}}/></div>}
              <div className={styles.formRow}><label>Descripción</label><textarea name="descripcion" value={form.descripcion} onChange={handleFC} rows={3} placeholder="Descripción..."/></div>
              <div className={styles.modalBtns}>
                <button type="button" className={styles.btnCancel} onClick={()=>setModal(null)}>Cancelar</button>
                <button type="submit"  className={styles.btnSave}   disabled={saving}>{saving?"Guardando...":modal==="add"?"Agregar":"Guardar"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className={styles.modalOverlay} onClick={e=>e.target===e.currentTarget&&setDeleteConfirm(null)}>
          <div className={styles.confirmCard}>
            <p className={styles.confirmText}>Eliminar <strong>{deleteConfirm.nombre}</strong>? Esta accion no se puede deshacer.</p>
            <div className={styles.modalBtns}>
              <button className={styles.btnCancel} onClick={()=>setDeleteConfirm(null)}>Cancelar</button>
              <button className={styles.btnDanger} onClick={()=>handleDelete(deleteConfirm.id)}>Eliminar</button>
            </div>
          </div>
        </div>
      )}

      {seedPendientes && (
        <div className={styles.modalOverlay} onClick={e=>e.target===e.currentTarget&&setSeedPendientes(null)}>
          <div className={styles.confirmCard} style={{maxWidth:500,maxHeight:"80vh",overflowY:"auto"}}>
            <p className={styles.confirmText} style={{marginBottom:12}}>
              <strong>Selecciona qué productos agregar ({seedPendientes.filter(p=>seedSeleccion[p.nombre]).length} de {seedPendientes.length})</strong>
            </p>
            <div style={{display:"flex",gap:8,marginBottom:12}}>
              <button style={{fontSize:12,padding:"4px 10px",borderRadius:6,border:"1px solid #ccc",cursor:"pointer"}}
                onClick={()=>{ const s={}; seedPendientes.forEach(p=>{s[p.nombre]=true;}); setSeedSeleccion(s); }}>
                Seleccionar todos
              </button>
              <button style={{fontSize:12,padding:"4px 10px",borderRadius:6,border:"1px solid #ccc",cursor:"pointer"}}
                onClick={()=>{ const s={}; seedPendientes.forEach(p=>{s[p.nombre]=false;}); setSeedSeleccion(s); }}>
                Deseleccionar todos
              </button>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:16}}>
              {seedPendientes.map(p=>(
                <label key={p.nombre} style={{display:"flex",alignItems:"center",gap:8,fontSize:14,cursor:"pointer"}}>
                  <input type="checkbox" checked={!!seedSeleccion[p.nombre]}
                    onChange={e=>setSeedSeleccion(s=>({...s,[p.nombre]:e.target.checked}))} />
                  <span>{p.nombre}</span>
                  <span style={{color:"#888",fontSize:12,marginLeft:"auto"}}>{p.categoria} · {p.unidad}</span>
                </label>
              ))}
            </div>
            <div className={styles.modalBtns}>
              <button className={styles.btnCancel} onClick={()=>setSeedPendientes(null)}>Cancelar</button>
              <button className={styles.btnSeed} onClick={handleSeedConfirmar}>
                Agregar seleccionados
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
