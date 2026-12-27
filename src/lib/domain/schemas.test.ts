import { describe, expect, it } from "vitest";

import { artworkSchema, checkMeasurementSizes, garmentSchema, userSchema } from "./schemas";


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
  it("detecta tallas faltantes o sobrantes", () => {
    expect(checkMeasurementSizes(["S", "M"], { S: 500 })).toEqual({ missing: ["M"], unexpected: [], complete: false });
    expect(checkMeasurementSizes(["S"], { S: 500, XL: 600 }).unexpected).toEqual(["XL"]);
    expect(checkMeasurementSizes(["S", "M"], { S: 1, M: 2 }).complete).toBe(true);
  });
});

describe("userSchema", () => {
  it("solo existen los tres roles", () => {
    expect(userSchema.safeParse({ username: "ana", displayName: "A", role: "admin", active: true }).success).toBe(true);
    expect(userSchema.safeParse({ username: "ana", displayName: "A", role: "owner", active: true }).success).toBe(false);
    expect(userSchema.safeParse({ username: "Ana Pérez", displayName: "A", role: "admin", active: true }).success).toBe(false);
  });
});
