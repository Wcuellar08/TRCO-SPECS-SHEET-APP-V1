/** Tabla de solo lectura de puntos de medida (cm). */
import { formatMmAsCm } from "@/lib/domain/measurements";
import type { MeasurementPoint } from "@/lib/domain/points";

export function PointsTable({
  points, sizes, lang, t, highlight,
}: {
  points: MeasurementPoint[];
  sizes: string[];
  lang: "es" | "en";
  t: { code: string; name: string; tolerance: string; empty: string };
  /** Talla resaltada (opcional). */
  highlight?: string;
}) {
  if (points.length === 0) return <p className="text-muted-foreground text-sm">{t.empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm" data-testid="points-table">
        <thead className="bg-muted/50 text-left text-xs">
          <tr>
            <th className="p-2 font-medium">{t.code}</th>
            <th className="p-2 font-medium">{t.name}</th>
            <th className="p-2 text-center font-medium">{t.tolerance}</th>
            {sizes.map((s) => (
              <th key={s} className={`p-2 text-center font-medium ${s === highlight ? "bg-primary/10" : ""}`}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.code} className="border-t">
              <td className="p-2 font-mono text-xs">{p.code}</td>
              <td className="p-2">
                <div>{lang === "en" && p.nameEn ? p.nameEn : p.name}</div>
                {p.howTo && <div className="text-muted-foreground hidden text-xs sm:block">{p.howTo}</div>}
              </td>
              <td className="p-2 text-center whitespace-nowrap">±{formatMmAsCm(p.toleranceMm)}</td>
              {sizes.map((s) => (
                <td key={s} className={`p-2 text-center tabular-nums ${s === highlight ? "bg-primary/10" : ""}`}>
                  {p.values[s] !== undefined ? formatMmAsCm(p.values[s]) : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
