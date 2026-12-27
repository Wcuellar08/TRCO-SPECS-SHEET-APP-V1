/** Diferencias de medidas entre dos versiones de una ficha (para el historial). */
import { formatMmAsCm } from "./measurements";
import type { MeasurementPoint } from "./points";

export type PointChange = { code: string; name: string; size?: string; before: string | null; after: string | null };

export function diffPoints(before: MeasurementPoint[], after: MeasurementPoint[], sizes: string[]): PointChange[] {
  const out: PointChange[] = [];
  const old = new Map(before.map((p) => [p.code, p]));
  const now = new Map(after.map((p) => [p.code, p]));
  for (const p of after) {
    const o = old.get(p.code);
    if (!o) {
      out.push({ code: p.code, name: p.name, before: null, after: "+" });
      continue;
    }
    if (o.toleranceMm !== p.toleranceMm) out.push({ code: p.code, name: p.name, size: "±", before: formatMmAsCm(o.toleranceMm), after: formatMmAsCm(p.toleranceMm) });
    for (const s of sizes) {
      const a = o.values[s], b = p.values[s];
      if (a !== b) out.push({ code: p.code, name: p.name, size: s, before: a === undefined ? null : formatMmAsCm(a), after: b === undefined ? null : formatMmAsCm(b) });
    }
  }
  for (const o of before) if (!now.has(o.code)) out.push({ code: o.code, name: o.name, before: "−", after: null });
  return out;
}
