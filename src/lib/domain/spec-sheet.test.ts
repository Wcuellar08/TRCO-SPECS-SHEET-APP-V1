import { describe, expect, it } from "vitest";

import { placementSchema, sheetCompleteness, sheetPalette, specSheetSchema } from "./spec-sheet";

const base = {
  sku: "HD-001-NEGRO", garmentCode: "HD-001", styleName: "Hoodie", category: "hoodie", sizeSystem: "letter", sizes: ["S", "M"],
  points: [{ code: "A", name: "Largo", toleranceMm: 10, values: { S: 700 } }],
};

describe("ficha técnica", () => {
  it("acepta una ficha mínima y completa los valores por defecto", () => {
    const r = specSheetSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toMatchObject({ status: "draft", placements: [], callouts: [], sketchFront: "" });
  });
  it("rechaza tallas desordenadas y notas fuera del dibujo", () => {
    expect(specSheetSchema.safeParse({ ...base, sizes: ["M", "S"] }).success).toBe(false);
    expect(specSheetSchema.safeParse({ ...base, callouts: [{ id: "c", view: "front", x: 1200, y: 5, text: "x" }] }).success).toBe(false);
  });
  it("valida un estampado en el pecho", () => {
    const r = placementSchema.safeParse({
      id: "p1", artworkCode: "AR-1", location: "front_left_chest", widthMm: 90, heightMm: 90,
      fromText: "costura del cuello", distanceMm: 80, technique: "screen_print",
      inks: [{ name: "Blanco", hex: "#FFFFFF" }],
    });
    expect(r.success).toBe(true);
    expect(placementSchema.safeParse({ id: "p1", artworkCode: "AR-1", location: "luna", technique: "dtf" }).success).toBe(false);
  });
  it("paleta sin repetir y avance de medidas", () => {
    const sheet = {
      colorName: "Negro", colorHex: "#111111",
      placements: [
        { inks: [{ name: "Blanco", hex: "#FFFFFF", pantone: "" }, { name: "Negro tinta", hex: "#111111", pantone: "" }], artworkCode: "AR-1" },
        { inks: [{ name: "Blanco", hex: "#ffffff", pantone: "" }], artworkCode: "AR-2" },
      ],
    } as Parameters<typeof sheetPalette>[0];
    expect(sheetPalette(sheet).map((c) => c.name)).toEqual(["Negro", "Blanco"]);
    const c = sheetCompleteness({ points: [{ code: "A", name: "x", nameEn: "", howTo: "", toleranceMm: 0, values: { S: 1 } }], sizes: ["S", "M"], sketchFront: "", placements: [] });
    expect(c).toMatchObject({ measurements: 50, missingCells: 1, hasSketch: false });
  });
});

import { diffPoints } from "./version-diff";
describe("diferencias entre versiones", () => {
  it("detecta medidas cambiadas, puntos nuevos y quitados", () => {
    const p = (code: string, values: Record<string, number>, toleranceMm = 10) => ({ code, name: code, nameEn: "", howTo: "", toleranceMm, values });
    const d = diffPoints([p("A", { S: 700, M: 720 }), p("B", {})], [p("A", { S: 700, M: 725 }, 5), p("C", {})], ["S", "M"]);
    expect(d).toEqual([
      { code: "A", name: "A", size: "±", before: "1", after: "0.5" },
      { code: "A", name: "A", size: "M", before: "72", after: "72.5" },
      { code: "C", name: "C", before: null, after: "+" },
      { code: "B", name: "B", before: "−", after: null },
    ]);
  });
});
