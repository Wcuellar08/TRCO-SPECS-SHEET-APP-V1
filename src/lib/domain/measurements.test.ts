import { describe, expect, it } from "vitest";

import { findGradingWarnings, formatMmAsCm, isWithinTolerance, parseCmToMm } from "./measurements";

describe("parseCmToMm", () => {
  it("convierte cm a milímetros enteros sin errores de decimales", () => {
    expect(parseCmToMm("48.5")).toEqual({ ok: true, mm: 485 });
    expect(parseCmToMm("48,5")).toEqual({ ok: true, mm: 485 });
    expect(parseCmToMm(" 50 ")).toEqual({ ok: true, mm: 500 });
    expect(parseCmToMm("0.1")).toEqual({ ok: true, mm: 1 });
    expect(parseCmToMm("72.3")).toEqual({ ok: true, mm: 723 });
  });
  it("no redondea en silencio: rechaza más de un decimal", () => {
    expect(parseCmToMm("48.55")).toEqual({ ok: false, reason: "precision" });
  });
  it("rechaza vacío, texto, negativos, cero y valores absurdos", () => {
    expect(parseCmToMm("")).toEqual({ ok: false, reason: "empty" });
    expect(parseCmToMm("abc")).toEqual({ ok: false, reason: "invalid" });
    expect(parseCmToMm("-5")).toEqual({ ok: false, reason: "invalid" });
    expect(parseCmToMm("0")).toEqual({ ok: false, reason: "range" });
    expect(parseCmToMm("301")).toEqual({ ok: false, reason: "range" });
  });
});

describe("formatMmAsCm", () => {
  it("muestra en cm", () => {
    expect(formatMmAsCm(485)).toBe("48.5");
    expect(formatMmAsCm(5)).toBe("0.5");
    expect(formatMmAsCm(500)).toBe("50");
  });
  it("ida y vuelta conserva el valor exacto", () => {
    for (let mm = 1; mm <= 3000; mm++) {
      const parsed = parseCmToMm(formatMmAsCm(mm));
      expect(parsed).toEqual({ ok: true, mm });
    }
  });
});

describe("tolerancia y gradación", () => {
  it("isWithinTolerance", () => {
    expect(isWithinTolerance(500, 510, 10)).toBe(true);
    expect(isWithinTolerance(500, 489, 10)).toBe(false);
  });
  it("avisa cuando una talla mayor mide menos", () => {
    expect(findGradingWarnings(["S", "M", "L"], { S: 500, M: 520, L: 510 })).toEqual(["L"]);
    expect(findGradingWarnings(["S", "M", "L"], { S: 500, L: 540 })).toEqual([]);
  });
});
