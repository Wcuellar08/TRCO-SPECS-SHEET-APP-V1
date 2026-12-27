/**
 * Puntos de medida (POM, "point of measure").
 *
 * Una plantilla de medición (Fase 7) y una ficha técnica (Fase 8) guardan la MISMA
 * lista de puntos. Al crear una ficha desde una plantilla, los puntos se COPIAN:
 * cambiar la plantilla después no cambia fichas que ya existen.
 *
 * Cada punto guarda sus medidas por talla en milímetros enteros (ver measurements.ts).
 */
import { z } from "zod";

import { formatMmAsCm, MAX_MEASUREMENT_MM, parseCmToMm } from "./measurements";

export const MAX_POINTS = 60;
export const MAX_TOLERANCE_MM = 100;

export const measurementPointSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/),
  name: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().max(120).default(""),
  howTo: z.string().trim().max(300).default(""),
  toleranceMm: z.number().int().min(0).max(MAX_TOLERANCE_MM),
  values: z.record(z.string(), z.number().int().positive().max(MAX_MEASUREMENT_MM)).default({}),
});
export type MeasurementPoint = z.infer<typeof measurementPointSchema>;

export const pointListSchema = z
  .array(measurementPointSchema)
  .max(MAX_POINTS)
  .refine((list) => new Set(list.map((p) => p.code)).size === list.length, { message: "Código repetido / Duplicate code" });

/** Fila del editor: todo es texto mientras la persona escribe (en cm). */
export type PointRow = {
  key: string;
  code: string;
  name: string;
  nameEn: string;
  howTo: string;
  tolerance: string;
  values: Record<string, string>;
};

let rowCounter = 0;
export function newRowKey(): string {
  rowCounter += 1;
  return `r${Date.now().toString(36)}${rowCounter}`;
}

export function pointsToRows(points: readonly MeasurementPoint[]): PointRow[] {
  return points.map((p) => ({
    key: newRowKey(),
    code: p.code,
    name: p.name,
    nameEn: p.nameEn,
    howTo: p.howTo,
    tolerance: formatMmAsCm(p.toleranceMm),
    values: Object.fromEntries(Object.entries(p.values).map(([size, mm]) => [size, formatMmAsCm(mm)])),
  }));
}

export type RowProblem = { row: number; field: "code" | "name" | "tolerance" | "value" | "duplicate"; size?: string };

/**
 * Convierte las filas del editor en puntos listos para guardar.
 * Solo se guardan las tallas indicadas (si una prenda deja de usar una talla, su valor se descarta).
 * Las medidas vacías se permiten (se pueden llenar después).
 */
export function rowsToPoints(rows: readonly PointRow[], sizes: readonly string[]):
  | { ok: true; points: MeasurementPoint[] }
  | { ok: false; problem: RowProblem } {
  const points: MeasurementPoint[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const code = row.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,4}$/.test(code)) return { ok: false, problem: { row: index, field: "code" } };
    if (seen.has(code)) return { ok: false, problem: { row: index, field: "duplicate" } };
    seen.add(code);
    const name = row.name.trim();
    if (!name || name.length > 120) return { ok: false, problem: { row: index, field: "name" } };

    let toleranceMm = 0;
    if (row.tolerance.trim() !== "") {
      const tol = parseCmToMm(row.tolerance);
      if (!tol.ok || tol.mm > MAX_TOLERANCE_MM) return { ok: false, problem: { row: index, field: "tolerance" } };
      toleranceMm = tol.mm;
    }
    const values: Record<string, number> = {};
    for (const size of sizes) {
      const text = row.values[size] ?? "";
      if (text.trim() === "") continue;
      const parsed = parseCmToMm(text);
      if (!parsed.ok) return { ok: false, problem: { row: index, field: "value", size } };
      values[size] = parsed.mm;
    }
    points.push({
      code,
      name,
      nameEn: row.nameEn.trim().slice(0, 120),
      howTo: row.howTo.trim().slice(0, 300),
      toleranceMm,
      values,
    });
  }
  if (points.length > MAX_POINTS) return { ok: false, problem: { row: MAX_POINTS, field: "name" } };
  return { ok: true, points };
}

/** Siguiente código libre: A, B, … Z, A1, B1 … */
export function nextPointCode(used: readonly string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()));
  for (let round = 0; round < 10; round++) {
    for (let i = 0; i < 26; i++) {
      const c = String.fromCharCode(65 + i) + (round === 0 ? "" : String(round));
      if (!taken.has(c)) return c;
    }
  }
  return "Z9";
}

/**
 * Gradación automática: llena las tallas a partir de una talla base y un salto (en mm)
 * por talla. Ej.: base M = 72 cm, salto 2 cm → S 70, L 74, XL 76.
 */
export function gradeValues(sizes: readonly string[], baseSize: string, baseMm: number, stepMm: number): Record<string, number> {
  const baseIndex = sizes.indexOf(baseSize);
  if (baseIndex < 0) return {};
  const out: Record<string, number> = {};
  sizes.forEach((size, i) => {
    const mm = baseMm + (i - baseIndex) * stepMm;
    if (mm > 0 && mm <= MAX_MEASUREMENT_MM) out[size] = mm;
  });
  return out;
}
