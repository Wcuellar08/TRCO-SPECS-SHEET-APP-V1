import { describe, expect, it } from "vitest";

import { GARMENT_CATEGORIES, defaultSizeSystemFor, isValidSizeRun, sizesForSystem, sortSizes } from "./sizes";

describe("tallas por categoría (decisión de TRCO)", () => {
  it("playeras y prendas superiores usan letras", () => {
    for (const c of ["tshirt", "long_sleeve", "hoodie", "crewneck", "jacket"] as const) {
      expect(defaultSizeSystemFor(c)).toBe("letter");
    }
  });
  it("pantalones usan números", () => {
    expect(defaultSizeSystemFor("pants")).toBe("numeric");
    expect(defaultSizeSystemFor("jeans")).toBe("numeric");
  });
  it("gorras usan talla única", () => {
    expect(defaultSizeSystemFor("cap")).toBe("one_size");
  });
  it("todas las categorías tienen un sistema", () => {
    for (const c of GARMENT_CATEGORIES) expect(sizesForSystem(defaultSizeSystemFor(c)).length).toBeGreaterThan(0);
  });
});

describe("isValidSizeRun", () => {
  it("acepta tallas válidas en orden", () => {
    expect(isValidSizeRun("letter", ["S", "M", "L", "XL"])).toBe(true);
    expect(isValidSizeRun("numeric", ["28", "30", "32", "34"])).toBe(true);
    expect(isValidSizeRun("one_size", ["OS"])).toBe(true);
  });
  it("rechaza tallas de otro sistema, repetidas, desordenadas o vacías", () => {
    expect(isValidSizeRun("letter", ["S", "32"])).toBe(false);
    expect(isValidSizeRun("numeric", ["M"])).toBe(false);
    expect(isValidSizeRun("letter", ["M", "M"])).toBe(false);
    expect(isValidSizeRun("letter", ["L", "M"])).toBe(false);
    expect(isValidSizeRun("letter", [])).toBe(false);
  });
  it("sortSizes ordena según el sistema", () => {
    expect(sortSizes("letter", ["XL", "S", "M"])).toEqual(["S", "M", "XL"]);
    expect(sortSizes("numeric", ["34", "28", "30"])).toEqual(["28", "30", "34"]);
  });
});
