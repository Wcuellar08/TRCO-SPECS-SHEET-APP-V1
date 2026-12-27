"use client";

/** Fase 10: registros de producción y controles de calidad de una ficha. */
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { can } from "@/lib/auth/permissions";
import { formatMmAsCm, isWithinTolerance, parseCmToMm } from "@/lib/domain/measurements";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import {
  addProductionNote, addQualityCheck, deleteSubRecord, watchProduction, watchQuality, watchVersions,
  type ProductionNote, type QualityCheck, type SpecVersion,
} from "@/lib/specs";
import { useAuth } from "@/components/auth-provider";

import { toErrorCode } from "../shared";
import type { SectionProps } from "./spec-detail";

const today = () => new Date().toLocaleDateString("en-CA"); // AAAA-MM-DD local

export function ProductionSection(props: SectionProps) {
  const { sheet: s, t, lang, canWrite, actor } = props;
  const auth = useAuth();
  const canDelete = auth.status === "ready" && can(auth.profile.role, "records.delete");
  const tp = t.specs.production;
  const tq = t.specs.quality;
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [notes, setNotes] = useState<ProductionNote[] | null>(null);
  const [checks, setChecks] = useState<QualityCheck[] | null>(null);
  const [form, setForm] = useState<"production" | "quality" | null>(null);
  const [pending, setPending] = useState(false);
  const fail = (e: unknown) => props.notify("error", ERROR_MESSAGES[toErrorCode(e)][lang]);

  useEffect(() => {
    const { db } = getFirebaseClient();
    const onError = (e: unknown) => props.notify("error", ERROR_MESSAGES[toErrorCode(e)][lang]);
    const stops = [watchVersions(db, s.sku, setVersions, onError), watchProduction(db, s.sku, setNotes, onError), watchQuality(db, s.sku, setChecks, onError)];
    return () => stops.forEach((x) => x());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.sku, lang]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setPending(true);
    try { await fn(); setForm(null); props.notify("ok", ok); } catch (e) { fail(e); } finally { setPending(false); }
  };
  const remove = (sub: "productionNotes" | "qualityChecks", id: string) =>
    window.confirm(tp.deleteConfirm) && deleteSubRecord(getFirebaseClient().db, actor, s.sku, sub, id).catch(fail);

  return (
    <div className="grid gap-8">
      {/* Producción */}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">{tp.title}</h3>
          {canWrite && form !== "production" && <Button size="sm" variant="outline" onClick={() => setForm("production")}><Plus /> {tp.add}</Button>}
        </div>
        {form === "production" && (
          <ProductionForm {...props} versions={versions} pending={pending}
            onCancel={() => setForm(null)}
            onSubmit={(input) => run(() => addProductionNote(getFirebaseClient().db, actor, s.sku, input), tp.saved)} />
        )}
        {notes === null ? <LoaderCircle className="text-muted-foreground size-5 animate-spin" /> : notes.length === 0 ? (
          <p className="text-muted-foreground text-sm">{tp.empty}</p>
        ) : (
          <ul className="grid gap-2" data-testid="production-list">
            {notes.map((n) => {
              const total = Object.values(n.quantities).reduce((a, b) => a + b, 0);
              return (
                <li key={n.id} className="grid gap-1 rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{n.date} · {n.factory || "—"}</span>
                    <span className="flex items-center gap-2">
                      {n.version > 0 && <Badge variant="outline">{t.specs.version.replace("{n}", String(n.version))}</Badge>}
                      {canDelete && <Button size="icon" variant="ghost" className="size-7" aria-label={tp.delete} onClick={() => remove("productionNotes", n.id)}><Trash2 className="size-3.5" /></Button>}
                    </span>
                  </div>
                  <span className="text-muted-foreground text-xs">
                    {s.sizes.filter((z) => n.quantities[z]).map((z) => `${z}: ${n.quantities[z]}`).join(" · ")} · {tp.total}: {total}
                  </span>
                  {n.notes && <p className="whitespace-pre-wrap">{n.notes}</p>}
                  <span className="text-muted-foreground text-xs">{n.createdBy}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Control de calidad */}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">{tq.title}</h3>
          {canWrite && form !== "quality" && versions.length > 0 && <Button size="sm" variant="outline" onClick={() => setForm("quality")}><Plus /> {tq.add}</Button>}
        </div>
        {versions.length === 0 && <p className="text-muted-foreground text-sm">{tq.noVersion}</p>}
        {form === "quality" && versions.length > 0 && (
          <QualityForm {...props} versions={versions} pending={pending}
            onCancel={() => setForm(null)}
            onSubmit={(input) => run(() => addQualityCheck(getFirebaseClient().db, actor, s.sku, input), tq.saved)} />
        )}
        {checks && checks.length === 0 && versions.length > 0 && <p className="text-muted-foreground text-sm">{tq.empty}</p>}
        {checks && checks.length > 0 && (
          <ul className="grid gap-2" data-testid="quality-list">
            {checks.map((c) => {
              const v = versions.find((x) => x.version === c.version);
              const out = v ? v.points.filter((p) => c.measured[p.code] !== undefined && p.values[c.size] !== undefined && !isWithinTolerance(p.values[c.size], c.measured[p.code], p.toleranceMm)) : [];
              return (
                <li key={c.id} className="grid gap-1 rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{c.date} · {tq.size}: {c.size} · {t.specs.version.replace("{n}", String(c.version))}</span>
                    <span className="flex items-center gap-2">
                      <Badge variant={c.result === "passed" ? "default" : "destructive"}>{tq[c.result]}</Badge>
                      {canDelete && <Button size="icon" variant="ghost" className="size-7" aria-label={tp.delete} onClick={() => remove("qualityChecks", c.id)}><Trash2 className="size-3.5" /></Button>}
                    </span>
                  </div>
                  {out.length > 0 && (
                    <span className="text-xs text-red-600">
                      {tq.outOfTolerance.replace("{n}", String(out.length))}: {out.map((p) => `${p.code} (${formatMmAsCm(c.measured[p.code])} / ${formatMmAsCm(p.values[c.size])})`).join(", ")}
                    </span>
                  )}
                  {c.defects && <p className="whitespace-pre-wrap">{c.defects}</p>}
                  {c.notes && <p className="text-muted-foreground whitespace-pre-wrap">{c.notes}</p>}
                  <span className="text-muted-foreground text-xs">{c.inspector || c.createdBy}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

type FormProps<T> = SectionProps & { versions: SpecVersion[]; pending: boolean; onCancel: () => void; onSubmit: (input: T) => void };

function ProductionForm({ t, sheet: s, versions, pending, onCancel, onSubmit }: FormProps<Parameters<typeof addProductionNote>[3]>) {
  const tp = t.specs.production;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const quantities: Record<string, number> = {};
    for (const z of s.sizes) {
      const n = Number(f.get(`q-${z}`) || 0);
      if (Number.isInteger(n) && n > 0) quantities[z] = n;
    }
    onSubmit({ version: Number(f.get("version") ?? 0), factory: String(f.get("factory") ?? ""), date: String(f.get("date") ?? ""), quantities, notes: String(f.get("notes") ?? "") });
  }
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg border p-4" data-testid="production-form">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-2"><Label htmlFor="pr-date">{tp.date}</Label><Input id="pr-date" name="date" type="date" defaultValue={today()} required /></div>
        <div className="grid gap-2"><Label htmlFor="pr-factory">{tp.factory}</Label><Input id="pr-factory" name="factory" maxLength={120} /></div>
        <div className="grid gap-2">
          <Label htmlFor="pr-version">{tp.version}</Label>
          <NativeSelect id="pr-version" name="version" className="w-full" defaultValue={String(versions[0]?.version ?? 0)}>
            {versions.map((v) => <NativeSelectOption key={v.version} value={String(v.version)}>{t.specs.version.replace("{n}", String(v.version))}</NativeSelectOption>)}
            <NativeSelectOption value="0">{t.specs.noVersion}</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-2">
        <span className="text-sm font-medium">{tp.quantities}</span>
        <div className="flex flex-wrap gap-2">
          {s.sizes.map((z) => (
            <label key={z} className="grid w-20 gap-1 text-center text-xs">
              {z}
              <Input name={`q-${z}`} type="number" min={0} inputMode="numeric" aria-label={`${tp.quantities} ${z}`} className="h-8 text-center" />
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-2"><Label htmlFor="pr-notes">{tp.notes}</Label><Textarea id="pr-notes" name="notes" rows={2} maxLength={5000} /></div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />} {t.specs.save}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>{t.templates.cancel}</Button>
      </div>
    </form>
  );
}

function QualityForm({ t, sheet: s, versions, pending, onCancel, onSubmit }: FormProps<Parameters<typeof addQualityCheck>[3]>) {
  const tq = t.specs.quality;
  const [versionNo, setVersionNo] = useState(versions[0].version);
  const version = versions.find((v) => v.version === versionNo) ?? versions[0];
  const [size, setSize] = useState(version.sizes[Math.floor(version.sizes.length / 2)] ?? s.sizes[0]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<"" | "passed" | "failed">("");

  const rows = useMemo(() => version.points.map((p) => {
    const spec = p.values[size];
    const r = parseCmToMm(values[p.code] ?? "");
    const actual = r.ok ? r.mm : undefined;
    const ok = spec === undefined || actual === undefined ? null : isWithinTolerance(spec, actual, p.toleranceMm);
    return { p, spec, actual, ok, bad: (values[p.code] ?? "").trim() !== "" && !r.ok };
  }), [version, size, values]);
  const auto: "passed" | "failed" = rows.some((r) => r.ok === false) ? "failed" : "passed";
  const result = manual || auto;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (rows.some((r) => r.bad)) return;
    const f = new FormData(e.currentTarget);
    const measured = Object.fromEntries(rows.filter((r) => r.actual !== undefined).map((r) => [r.p.code, r.actual as number]));
    onSubmit({
      version: version.version, date: String(f.get("date") ?? ""), inspector: String(f.get("inspector") ?? ""), size, measured, result,
      defects: String(f.get("defects") ?? ""), notes: String(f.get("notes") ?? ""),
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg border p-4" data-testid="quality-form">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="grid gap-2"><Label htmlFor="qc-date">{t.specs.production.date}</Label><Input id="qc-date" name="date" type="date" defaultValue={today()} required /></div>
        <div className="grid gap-2"><Label htmlFor="qc-inspector">{tq.inspector}</Label><Input id="qc-inspector" name="inspector" maxLength={120} /></div>
        <div className="grid gap-2">
          <Label htmlFor="qc-version">{t.specs.production.version}</Label>
          <NativeSelect id="qc-version" className="w-full" value={String(versionNo)} onChange={(e) => setVersionNo(Number(e.target.value))}>
            {versions.map((v) => <NativeSelectOption key={v.version} value={String(v.version)}>{t.specs.version.replace("{n}", String(v.version))}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="qc-size">{tq.size}</Label>
          <NativeSelect id="qc-size" className="w-full" value={size} onChange={(e) => setSize(e.target.value)}>
            {version.sizes.map((z) => <NativeSelectOption key={z} value={z}>{z}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-muted/50 text-left text-xs">
            <tr><th className="p-2">{t.points.code}</th><th className="p-2">{t.points.name}</th><th className="p-2 text-center">{tq.spec}</th><th className="w-24 p-2 text-center">{tq.measured}</th><th className="p-2 text-center">{tq.diff}</th></tr>
          </thead>
          <tbody>
            {rows.map(({ p, spec, actual, ok, bad }) => (
              <tr key={p.code} className="border-t">
                <td className="p-2 font-mono text-xs">{p.code}</td>
                <td className="p-2">{p.name}</td>
                <td className="p-2 text-center tabular-nums">{spec === undefined ? "—" : `${formatMmAsCm(spec)} ±${formatMmAsCm(p.toleranceMm)}`}</td>
                <td className="p-2">
                  <Input aria-label={`${tq.measured} ${p.code}`} inputMode="decimal" className="h-8 text-center" aria-invalid={bad || undefined}
                    value={values[p.code] ?? ""} onChange={(e) => setValues({ ...values, [p.code]: e.target.value })} />
                </td>
                <td className={`p-2 text-center tabular-nums ${ok === false ? "font-semibold text-red-600" : ok ? "text-green-700" : ""}`} data-testid={`qc-diff-${p.code}`}>
                  {spec !== undefined && actual !== undefined ? `${actual - spec >= 0 ? "+" : "−"}${formatMmAsCm(Math.abs(actual - spec))}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="qc-result">{tq.result}</Label>
          <NativeSelect id="qc-result" className="w-full" value={result} onChange={(e) => setManual(e.target.value as "passed" | "failed")}>
            <NativeSelectOption value="passed">{tq.passed}</NativeSelectOption>
            <NativeSelectOption value="failed">{tq.failed}</NativeSelectOption>
          </NativeSelect>
          <p className="text-muted-foreground text-xs" data-testid="qc-auto">{tq.auto.replace("{r}", tq[auto])}</p>
        </div>
        <div className="grid gap-2"><Label htmlFor="qc-defects">{tq.defects}</Label><Textarea id="qc-defects" name="defects" rows={2} maxLength={2000} /></div>
      </div>
      <div className="grid gap-2"><Label htmlFor="qc-notes">{t.specs.production.notes}</Label><Textarea id="qc-notes" name="notes" rows={2} maxLength={5000} /></div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />} {t.specs.save}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>{t.templates.cancel}</Button>
      </div>
    </form>
  );
}
