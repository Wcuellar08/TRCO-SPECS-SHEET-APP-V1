"use client";

/**
 * Tabla editable de puntos de medida con sus medidas por talla (en cm).
 * Se usa en Plantillas (Fase 7) y en Fichas técnicas (Fase 8).
 */
import { ArrowDown, ArrowUp, Plus, TrendingUp, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/get-dictionary";
import { findGradingWarnings, parseCmToMm } from "@/lib/domain/measurements";
import { gradeValues, newRowKey, nextPointCode, type PointRow, type RowProblem } from "@/lib/domain/points";
import { formatMmAsCm } from "@/lib/domain/measurements";

export type PointTexts = Dictionary["points"];

export function PointsEditor({
  rows, sizes, onChange, t, problem,
}: {
  rows: PointRow[];
  sizes: string[];
  onChange: (rows: PointRow[]) => void;
  t: PointTexts;
  problem?: RowProblem | null;
}) {
  const update = (index: number, patch: Partial<PointRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const move = (index: number, delta: number) => {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  };
  const add = () =>
    onChange([...rows, { key: newRowKey(), code: nextPointCode(rows.map((r) => r.code)), name: "", nameEn: "", howTo: "", tolerance: "1", values: {} }]);

  function grade(index: number) {
    const row = rows[index];
    const base = sizes.find((s) => parseCmToMm(row.values[s] ?? "").ok);
    if (!base) {
      window.alert(t.gradeNeedBase);
      return;
    }
    const answer = window.prompt(t.gradePrompt.replace("{size}", base), "2");
    if (answer === null) return;
    const step = Number(answer.trim().replace(",", "."));
    if (!Number.isFinite(step) || Math.abs(step) > 20) return;
    const baseMm = (parseCmToMm(row.values[base]) as { mm: number }).mm;
    const graded = gradeValues(sizes, base, baseMm, Math.round(step * 10));
    update(index, { values: Object.fromEntries(Object.entries(graded).map(([s, mm]) => [s, formatMmAsCm(mm)])) });
  }

  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] text-sm" data-testid="points-editor">
          <thead className="bg-muted/50 text-left text-xs">
            <tr>
              <th className="w-16 p-2 font-medium">{t.code}</th>
              <th className="min-w-56 p-2 font-medium">{t.name}</th>
              <th className="w-20 p-2 font-medium">{t.tolerance}</th>
              {sizes.map((s) => (
                <th key={s} className="w-20 p-2 text-center font-medium">{s}</th>
              ))}
              <th className="w-28 p-2"><span className="sr-only">{t.actions}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={sizes.length + 4} className="text-muted-foreground p-6 text-center">{t.empty}</td>
              </tr>
            )}
            {rows.map((row, index) => {
              const mmValues = Object.fromEntries(
                sizes.map((s) => {
                  const p = parseCmToMm(row.values[s] ?? "");
                  return [s, p.ok ? p.mm : undefined];
                }),
              );
              const warnings = findGradingWarnings(sizes, mmValues);
              const bad = (field: RowProblem["field"], size?: string) =>
                problem?.row === index && (problem.field === field || (field === "code" && problem.field === "duplicate")) && (!size || problem.size === size);
              return (
                <tr key={row.key} className="border-t align-top" data-testid={`point-row-${index}`}>
                  <td className="p-2">
                    <Input
                      aria-label={t.code} value={row.code} maxLength={4} aria-invalid={bad("code") || undefined}
                      className="h-8 px-2 font-mono uppercase" autoCapitalize="characters"
                      onChange={(e) => update(index, { code: e.target.value.toUpperCase() })}
                    />
                  </td>
                  <td className="grid gap-1 p-2">
                    <Input
                      aria-label={t.name} placeholder={t.name} value={row.name} maxLength={120} aria-invalid={bad("name") || undefined}
                      className="h-8" onChange={(e) => update(index, { name: e.target.value })}
                    />
                    <Input
                      aria-label={t.nameEn} placeholder={t.nameEn} value={row.nameEn} maxLength={120}
                      className="h-8 text-xs" onChange={(e) => update(index, { nameEn: e.target.value })}
                    />
                    <Input
                      aria-label={t.howTo} placeholder={t.howTo} value={row.howTo} maxLength={300}
                      className="text-muted-foreground h-8 text-xs" onChange={(e) => update(index, { howTo: e.target.value })}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`${t.tolerance} ${row.code}`} value={row.tolerance} inputMode="decimal" aria-invalid={bad("tolerance") || undefined}
                      className="h-8 px-2 text-center" onChange={(e) => update(index, { tolerance: e.target.value })}
                    />
                  </td>
                  {sizes.map((s) => (
                    <td key={s} className="p-2">
                      <Input
                        aria-label={`${row.code} ${s}`} value={row.values[s] ?? ""} inputMode="decimal"
                        aria-invalid={bad("value", s) || undefined}
                        title={warnings.includes(s) ? t.gradingWarning : undefined}
                        className={`h-8 px-1 text-center ${warnings.includes(s) ? "border-amber-500 bg-amber-50 dark:bg-amber-950" : ""}`}
                        onChange={(e) => update(index, { values: { ...row.values, [s]: e.target.value } })}
                      />
                    </td>
                  ))}
                  <td className="p-2">
                    <div className="flex gap-0.5">
                      {sizes.length > 1 && (
                        <Button type="button" size="icon" variant="ghost" className="size-7" title={t.grade} aria-label={t.grade} onClick={() => grade(index)}>
                          <TrendingUp className="size-3.5" />
                        </Button>
                      )}
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label={t.up} disabled={index === 0} onClick={() => move(index, -1)}>
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label={t.down} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label={t.remove} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground text-xs">{t.hint}</p>
      <div>
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus /> {t.add}
        </Button>
      </div>
    </div>
  );
}

/** Mensaje claro del primer problema encontrado al guardar. */
export function problemText(problem: RowProblem, rows: PointRow[], t: PointTexts): string {
  const code = rows[problem.row]?.code || String(problem.row + 1);
  return t.problems[problem.field].replace("{code}", code).replace("{size}", problem.size ?? "");
}
