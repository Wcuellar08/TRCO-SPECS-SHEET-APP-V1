import { describe, expect, it } from "vitest";

import { artworkSchema, checkMeasurementSizes, garmentSchema, placementSchema, specMeasurementSchema, userSchema } from "./schemas";


describe("garmentSchema", () => {
  it("acepta una playera con tallas en letras", () => {
    const r = garmentSchema.safeParse({ code: "ts-001", name: "Playera básica", category: "tshirt", sizeSystem: "letter", sizes: ["S", "M", "L"] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.code).toBe("TS-001");
  });
  it("rechaza tallas que no coinciden con el sistema", () => {
    const r = garmentSchema.safeParse({ code: "PT-001", name: "Pantalón", category: "pants", sizeSystem: "numeric", sizes: ["M"] });
    expect(r.success).toBe(false);
  });
  it("rechaza códigos inválidos", () => {
    expect(garmentSchema.safeParse({ code: "con espacios", name: "x", category: "tshirt", sizeSystem: "letter", sizes: ["M"] }).success).toBe(false);
  });
});

describe("artworkSchema", () => {
  it("acepta un diseño con tintas y tamaño en mm", () => {
    const r = artworkSchema.safeParse({ code: "ar-1", name: "Logo", technique: "dtf", inkColors: [{ name: "Blanco", hex: "#FFFFFF" }], widthMm: 280 });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toMatchObject({ code: "AR-1", heightMm: null, status: "active" });
  });
  it("rechaza técnicas desconocidas, tamaños con decimales y colores mal escritos", () => {
    expect(artworkSchema.safeParse({ code: "AR-1", name: "Logo", technique: "pintura" }).success).toBe(false);
    expect(artworkSchema.safeParse({ code: "AR-1", name: "Logo", technique: "dtf", widthMm: 28.5 }).success).toBe(false);
    expect(artworkSchema.safeParse({ code: "AR-1", name: "Logo", technique: "dtf", inkColors: [{ name: "x", hex: "rojo" }] }).success).toBe(false);
  });
});

describe("medidas de ficha", () => {
  const base = { code: "A", name: { es: "Ancho de pecho", en: "Chest width" }, toleranceMm: 10, order: 0 };
  it("acepta medidas enteras en mm", () => {
    expect(specMeasurementSchema.safeParse({ ...base, values: { S: 500, M: 520 } }).success).toBe(true);
  });
  it("rechaza decimales en mm, negativos y cero", () => {
    expect(specMeasurementSchema.safeParse({ ...base, values: { S: 500.5 } }).success).toBe(false);
    expect(specMeasurementSchema.safeParse({ ...base, values: { S: -1 } }).success).toBe(false);
    expect(specMeasurementSchema.safeParse({ ...base, values: { S: 0 } }).success).toBe(false);
  });
  it("detecta tallas faltantes o sobrantes", () => {
    expect(checkMeasurementSizes(["S", "M"], { S: 500 })).toEqual({ missing: ["M"], unexpected: [], complete: false });
    expect(checkMeasurementSizes(["S"], { S: 500, XL: 600 }).unexpected).toEqual(["XL"]);
    expect(checkMeasurementSizes(["S", "M"], { S: 1, M: 2 }).complete).toBe(true);
  });
});

describe("placementSchema y userSchema", () => {
  it("valida un estampado en el pecho", () => {
    const r = placementSchema.safeParse({
      artworkId: "a1", artworkCode: "AR-1", artworkName: "Logo", artworkFilePath: "artworks/AR-1",
      location: "front_left_chest", widthMm: 90, heightMm: 90,
      reference: { from: "costura del cuello", distanceMm: 80 }, technique: "screen_print", order: 0,
    });
    expect(r.success).toBe(true);
  });
  it("solo existen los tres roles", () => {
    expect(userSchema.safeParse({ username: "ana", displayName: "A", role: "admin", active: true }).success).toBe(true);
    expect(userSchema.safeParse({ username: "ana", displayName: "A", role: "owner", active: true }).success).toBe(false);
    expect(userSchema.safeParse({ username: "Ana Pérez", displayName: "A", role: "admin", active: true }).success).toBe(false);
  });
});
