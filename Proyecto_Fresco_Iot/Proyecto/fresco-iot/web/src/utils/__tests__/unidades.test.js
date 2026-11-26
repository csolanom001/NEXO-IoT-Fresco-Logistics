/**
 * Tests de unidades.js — el corazon del calculo de precios.
 * El total de cada linea del pedido es: precio x cantidadSolicitada x factor.
 * Un factor mal calculado cobra 1000 veces de mas (o de menos).
 */
import { describe, it, expect } from "vitest";
import {
  factorConversion,
  fmtPrecio,
  getDualConfig,
  getUnitOptions,
} from "../unidades.js";

describe("factorConversion", () => {
  it("misma unidad devuelve 1", () => {
    expect(factorConversion("kg", "kg")).toBe(1);
    expect(factorConversion("pieza", "pieza")).toBe(1);
  });

  it("gramos a kilos divide entre 1000", () => {
    expect(factorConversion("g", "kg")).toBe(0.001);
  });

  it("kilos a gramos multiplica por 1000", () => {
    expect(factorConversion("kg", "g")).toBe(1000);
  });

  it("mililitros y litros", () => {
    expect(factorConversion("ml", "litro")).toBe(0.001);
    expect(factorConversion("litro", "ml")).toBe(1000);
  });

  it("gramos a paquetes de 250g", () => {
    expect(factorConversion("g", "250g")).toBe(0.004);
  });

  it("pares desconocidos devuelven 1 (comportamiento documentado)", () => {
    // Si esto cambia, revisar TODOS los calculos de precio en Checkout y Admin
    expect(factorConversion("pieza", "kg")).toBe(1);
    expect(factorConversion("manojo", "kg")).toBe(1);
  });

  it("caso real: 500 g de un producto que se vende por kg a $80", () => {
    const precioPorKg = 80;
    const cantidad = 500;
    const factor = factorConversion("g", "kg");
    expect(precioPorKg * cantidad * factor).toBe(40);
  });
});

describe("fmtPrecio", () => {
  it("formatea pesos mexicanos", () => {
    expect(fmtPrecio(35)).toMatch(/35\.00/);
    expect(fmtPrecio(35)).toContain("$");
  });

  it("dos decimales siempre", () => {
    expect(fmtPrecio(1234.5)).toMatch(/1,234\.50/);
  });

  it("null, undefined y vacio son $0.00", () => {
    expect(fmtPrecio(null)).toMatch(/0\.00/);
    expect(fmtPrecio(undefined)).toMatch(/0\.00/);
    expect(fmtPrecio("")).toMatch(/0\.00/);
  });
});

describe("getDualConfig", () => {
  it("aguacate se vende por pieza o por kg", () => {
    expect(getDualConfig({ nombre: "Aguacate Hass" })).toEqual({
      unidad1: "pieza",
      unidad2: "kg",
    });
  });

  it("frambuesa se vende por domo o 250g", () => {
    expect(getDualConfig({ nombre: "Frambuesa" })).toEqual({
      unidad1: "domo",
      unidad2: "250g",
    });
  });

  it("ignora acentos: pina con enie tambien es dual", () => {
    expect(getDualConfig({ nombre: "Piña" })).toEqual({
      unidad1: "pieza",
      unidad2: "kg",
    });
  });

  it("cilantro se vende por manojo o kg", () => {
    expect(getDualConfig({ nombre: "Cilantro" })).toEqual({
      unidad1: "manojo",
      unidad2: "kg",
    });
  });

  it("producto sin config dual devuelve null", () => {
    expect(getDualConfig({ nombre: "Ajo Macho" })).toBeNull();
  });

  it("unidadesDisponibles del producto tiene prioridad sobre el nombre", () => {
    expect(
      getDualConfig({ nombre: "Aguacate", unidadesDisponibles: ["domo", "kg"] })
    ).toEqual({ unidad1: "domo", unidad2: "kg" });
  });
});

describe("getUnitOptions", () => {
  it("kg permite kg y gramos", () => {
    expect(getUnitOptions("kg").map((o) => o.val)).toEqual(["kg", "g"]);
  });

  it("unidad desconocida devuelve solo esa unidad", () => {
    expect(getUnitOptions("caja")).toEqual([{ val: "caja", label: "caja" }]);
  });
});
