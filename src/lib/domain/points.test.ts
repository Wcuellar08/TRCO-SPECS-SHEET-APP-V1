import { describe, expect, it } from "vitest";

import { suggestedPoints } from "./pom-library";
import { gradeValues, nextPointCode, pointListSchema, pointsToRows, rowsToPoints, type PointRow } from "./points";
import { GARMENT_CATEGORIES } from "./sizes";

const row = (over: Partial<PointRow> = {}): PointRow => ({
  key: "k", code: "A", name: "Largo", nameEn: "", howTo: "", tolerance: "1", values: {}, ...over,
});

describe("rowsToPoints", () => {
  it("convierte cm a mm y descarta tallas que ya no se usan", () => {
    const r = rowsToPoints([row({ values: { S: "70", M: "72,5", XL: "80" } })], ["S", "M"]);
    expect(r).toEqual({ ok: true, points: [{ code: "A", name: "Largo", nameEn: "", howTo: "", toleranceMm: 10, values: { S: 700, M: 725 } }] });
  });
  it("permite medidas vacías", () => {
    const r = rowsToPoints([row({ values: { S: "" } })], ["S"]);
    expect(r.ok && r.points[0].values).toEqual({});
  });
  it("detecta errores con fila y talla", () => {
    expect(rowsToPoints([row({ code: "" })], ["S"])).toEqual({ ok: false, problem: { row: 0, field: "code" } });
    expect(rowsToPoints([row(), row()], ["S"])).toEqual({ ok: false, problem: { row: 1, field: "duplicate" } });
    expect(rowsToPoints([row({ name: " " })], ["S"])).toEqual({ ok: false, problem: { row: 0, field: "name" } });
    expect(rowsToPoints([row({ tolerance: "20" })], ["S"])).toEqual({ ok: false, problem: { row: 0, field: "tolerance" } });
    expect(rowsToPoints([row({ values: { S: "7.25" } })], ["S"])).toEqual({ ok: false, problem: { row: 0, field: "value", size: "S" } });
  });
  it("ida y vuelta sin perder datos", () => {
    const points = [{ code: "B", name: "Pecho", nameEn: "Chest", howTo: "x", toleranceMm: 5, values: { M: 525 } }];
    expect(rowsToPoints(pointsToRows(points), ["M"])).toEqual({ ok: true, points });
  });
});

describe("utilidades", () => {
  it("siguiente código libre", () => {
    expect(nextPointCode([])).toBe("A");
    expect(nextPointCode(["A", "B"])).toBe("C");
    expect(nextPointCode(Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)))).toBe("A1");
  });
  it("gradación automática", () => {
    expect(gradeValues(["S", "M", "L", "XL"], "M", 720, 20)).toEqual({ S: 700, M: 720, L: 740, XL: 760 });
    expect(gradeValues(["S"], "M", 720, 20)).toEqual({});
  });
  it("puntos sugeridos válidos para todas las categorías", () => {
    for (const c of GARMENT_CATEGORIES) expect(pointListSchema.safeParse(suggestedPoints(c)).success).toBe(true);
    expect(suggestedPoints("hoodie").length).toBeGreaterThan(suggestedPoints("tshirt").length);
  });
});
