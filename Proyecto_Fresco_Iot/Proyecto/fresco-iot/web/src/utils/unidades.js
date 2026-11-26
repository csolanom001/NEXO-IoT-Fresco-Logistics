// ── Opciones de unidad disponibles por unidad base del producto ──────────────
export const UNIT_OPTIONS = {
  kg:     [{ val: "kg", label: "kg" }, { val: "g", label: "g" }],
  pieza:  [{ val: "pieza", label: "pieza(s)" }],
  manojo: [{ val: "manojo", label: "manojo(s)" }],
  "250g": [{ val: "250g", label: "250g" }, { val: "g", label: "g" }],
  bolsa:  [{ val: "bolsa", label: "bolsa(s)" }],
  domo:   [{ val: "domo",  label: "domo(s)"  }],
  cono:   [{ val: "cono",  label: "cono(s)"  }],
  litro:  [{ val: "litro", label: "litro(s)" }, { val: "ml", label: "ml" }],
};

// ── Chips de cantidad rápida por unidad base ─────────────────────────────────
export const QUANTITY_PRESETS = {
  kg: [
    { cantidad: 0.25, unidad: "kg", label: "¼ kg" },
    { cantidad: 0.5,  unidad: "kg", label: "½ kg" },
    { cantidad: 1,    unidad: "kg", label: "1 kg"  },
    { cantidad: 2,    unidad: "kg", label: "2 kg"  },
  ],
  pieza: [
    { cantidad: 1, unidad: "pieza", label: "1 pza" },
    { cantidad: 2, unidad: "pieza", label: "2 pzas" },
    { cantidad: 3, unidad: "pieza", label: "3 pzas" },
    { cantidad: 6, unidad: "pieza", label: "6 pzas" },
  ],
  manojo: [
    { cantidad: 1, unidad: "manojo", label: "1"  },
    { cantidad: 2, unidad: "manojo", label: "2"  },
    { cantidad: 3, unidad: "manojo", label: "3"  },
  ],
  bolsa: [
    { cantidad: 1, unidad: "bolsa", label: "1"   },
    { cantidad: 2, unidad: "bolsa", label: "2"   },
    { cantidad: 3, unidad: "bolsa", label: "3"   },
  ],
  litro: [
    { cantidad: 0.5, unidad: "litro", label: "½ L" },
    { cantidad: 1,   unidad: "litro", label: "1 L"  },
    { cantidad: 2,   unidad: "litro", label: "2 L"  },
  ],
  "250g": [
    { cantidad: 1, unidad: "250g", label: "250 g" },
    { cantidad: 2, unidad: "250g", label: "500 g" },
    { cantidad: 4, unidad: "250g", label: "1 kg"  },
  ],
  domo: [
    { cantidad: 1, unidad: "domo", label: "1" },
    { cantidad: 2, unidad: "domo", label: "2" },
    { cantidad: 3, unidad: "domo", label: "3" },
    { cantidad: 4, unidad: "domo", label: "4" },
  ],
  cono: [
    { cantidad: 1, unidad: "cono", label: "1 cono" },
    { cantidad: 2, unidad: "cono", label: "2 conos" },
    { cantidad: 3, unidad: "cono", label: "3 conos" },
  ],
};

// ── Factor de conversión: unidadSolicitada → unidadBase del producto ─────────
export function factorConversion(unidadSolicitada, unidadBase) {
  if (unidadSolicitada === unidadBase) return 1;
  const key = `${unidadSolicitada}→${unidadBase}`;
  const map = {
    "g→kg":    0.001,
    "kg→g":    1000,
    "ml→litro":0.001,
    "litro→ml":1000,
    "g→250g":  0.004,
  };
  return map[key] ?? 1;
}

// ── Configuración de productos con doble unidad ──────────────────────────────
// unidad1: la unidad "natural" (pieza o manojo)
// unidad2: siempre kg
// nombres: patrones de nombre (parcial, sin tilde, minúsculas)
export const DUAL_UNIT_CONFIG = [
  // domo + 250g (berries pequeñas)
  {
    unidad1: "domo", unidad2: "250g",
    nombres: ["frambuesa", "zarzamora", "arandano", "blueberry"],
  },
  // domo + kg (berries grandes + cherry)
  {
    unidad1: "domo", unidad2: "kg",
    nombres: ["fresa", "higo", "cherry", "tomate cherry", "jitomate cherry"],
  },
  // cono + kg (huevo)
  {
    unidad1: "cono", unidad2: "kg",
    nombres: ["huevo"],
  },
  // pieza + kg
  {
    unidad1: "pieza", unidad2: "kg",
    nombres: [
      "aguacate hass", "aguacate criollo", "aguacate",
      "melon honeydew", "melon", "sandia", "papaya", "pina", "piña",
      "coliflor", "poro puerro", "poro",
      "pimiento rojo", "pimiento amarillo", "pimiento verde", "pimiento",
      "mango", "pepino", "platano macho", "platano tabasco", "platano",
      "manzana", "pera", "kiwi", "jicama",
      "tomate bola", "noni",
      "berenjena", "betabel", "chicoria", "malanga",
      "mamey", "zapote negro", "guanabana",
    ],
  },
  // manojo + kg
  {
    unidad1: "manojo", unidad2: "kg",
    nombres: [
      "cebolla de cambray", "cebolla cambray",
      "cilantro",
      "epazote rojo", "epazote",
      "espinaca baby", "espinaca",
      "perejil",
    ],
  },
];

// ── Chips para modo unidad1 (pieza o manojo) ─────────────────────────────────
export const UNIDAD1_PRESETS = {
  pieza: [
    { cantidad: 1, unidad: "pieza", label: "1" },
    { cantidad: 2, unidad: "pieza", label: "2" },
    { cantidad: 3, unidad: "pieza", label: "3" },
    { cantidad: 4, unidad: "pieza", label: "4" },
    { cantidad: 5, unidad: "pieza", label: "5" },
    { cantidad: 6, unidad: "pieza", label: "6" },
  ],
  manojo: [
    { cantidad: 1, unidad: "manojo", label: "1" },
    { cantidad: 2, unidad: "manojo", label: "2" },
    { cantidad: 3, unidad: "manojo", label: "3" },
    { cantidad: 4, unidad: "manojo", label: "4" },
    { cantidad: 5, unidad: "manojo", label: "5" },
  ],
  domo: [
    { cantidad: 1, unidad: "domo", label: "1" },
    { cantidad: 2, unidad: "domo", label: "2" },
    { cantidad: 3, unidad: "domo", label: "3" },
    { cantidad: 4, unidad: "domo", label: "4" },
  ],
  cono: [
    { cantidad: 1, unidad: "cono", label: "1" },
    { cantidad: 2, unidad: "cono", label: "2" },
    { cantidad: 3, unidad: "cono", label: "3" },
  ],
};

// ── Detecta si un producto soporta doble unidad ──────────────────────────────
// Devuelve el config { unidad1, unidad2 } o null
export function getDualConfig(producto) {
  if (producto.unidadesDisponibles?.length >= 2) {
    const u1 = producto.unidadesDisponibles[0];
    const u2 = producto.unidadesDisponibles[1];
    return { unidad1: u1, unidad2: u2 };
  }
  const norm = (s) =>
    (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z\s]/g, "").trim();
  const n = norm(producto.nombre);
  for (const cfg of DUAL_UNIT_CONFIG) {
    if (cfg.nombres.some((d) => n.includes(norm(d)))) {
      return { unidad1: cfg.unidad1, unidad2: cfg.unidad2 };
    }
  }
  return null;
}

// ── Alias para compatibilidad con código existente ───────────────────────────
export function esDualUnidad(producto) {
  return getDualConfig(producto) !== null;
}

// ── Chips de pieza para productos dual (legacy) ──────────────────────────────
export const PIEZA_PRESETS_DUAL = UNIDAD1_PRESETS.pieza;

// ── Unidades disponibles para un producto ───────────────────────────────────
export function getUnitOptions(unidadBase) {
  return UNIT_OPTIONS[unidadBase] || [{ val: unidadBase, label: unidadBase }];
}

// ── Formatear precio MXN ─────────────────────────────────────────────────
export function fmtPrecio(val) {
  return Number(val || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}
