"use client";

/** Secciones de la ficha técnica. Cada una guarda solo sus propios campos. */
import { FileDown, ImagePlus, LoaderCircle, MousePointerClick, Plus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";

import { PngImage } from "@/components/png-image";
import { PointsEditor, problemText } from "@/components/points-editor";
import { PointsTable } from "@/components/points-table";
import { SizePicker } from "@/components/size-picker";
import { SketchView } from "@/components/sketch-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { watchArtworks, type Artwork } from "@/lib/artworks";
import { formatMmAsCm, parseCmToMm } from "@/lib/domain/measurements";
import { newRowKey, pointsToRows, rowsToPoints, type PointRow, type RowProblem } from "@/lib/domain/points";
import { PRINT_TECHNIQUES, type PrintTechnique } from "@/lib/domain/schemas";
import { MAX_CALLOUTS, PLACEMENT_LOCATIONS, sheetPalette, type Callout, type Placement, type PlacementLocation, type SketchView as View } from "@/lib/domain/spec-sheet";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { compressSketch } from "@/lib/images";
import { addSketch, watchVersions, type SpecVersion } from "@/lib/specs";
import { watchTemplates, type Template } from "@/lib/templates";

import { formatWhen, toErrorCode } from "../shared";
import type { SectionProps } from "./spec-detail";
import { diffPoints } from "@/lib/domain/version-diff";

function useSaver(props: SectionProps) {
  const [pending, setPending] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setPending(true);
    try { await fn(); } catch (e) { props.notify("error", ERROR_MESSAGES[toErrorCode(e)][props.lang]); } finally { setPending(false); }
  };
  return { pending, run };
}

function SaveButton({ pending, t }: { pending: boolean; t: SectionProps["t"] }) {
  return (
    <div>
      <Button type="submit" disabled={pending}>
        {pending && <LoaderCircle className="animate-spin" />} {pending ? t.specs.saving : t.specs.save}
      </Button>
    </div>
  );
}

function Field({ id, label, children, wide }: { id: string; label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`grid content-start gap-2 ${wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

// ---------- Datos ----------

export function InfoSection(props: SectionProps) {
  const { sheet: s, t, canWrite } = props;
  const ti = t.specs.info;
  const [sizes, setSizes] = useState(s.sizes);
  const [system, setSystem] = useState(s.sizeSystem);
  const { pending, run } = useSaver(props);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    const weight = v("weightGsm").trim();
    run(() => props.save({
      styleName: v("styleName"), season: v("season"), material: v("material"), weightGsm: weight ? Number(weight) : null,
      fit: v("fit"), construction: v("construction"), trims: v("trims"), notes: v("notes"),
      sizeSystem: system, sizes,
      points: s.points.map((p) => ({ ...p, values: Object.fromEntries(Object.entries(p.values).filter(([k]) => sizes.includes(k))) })),
    }));
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <fieldset disabled={!canWrite} className="grid gap-4 sm:grid-cols-2">
        <Field id="i-style" label={ti.styleName}><Input id="i-style" name="styleName" defaultValue={s.styleName} maxLength={120} required /></Field>
        <Field id="i-season" label={ti.season}><Input id="i-season" name="season" defaultValue={s.season} maxLength={60} /></Field>
        <Field id="i-material" label={ti.material}><Input id="i-material" name="material" defaultValue={s.material} maxLength={300} /></Field>
        <Field id="i-weight" label={ti.weightGsm}><Input id="i-weight" name="weightGsm" type="number" min={1} max={2000} defaultValue={s.weightGsm ?? ""} /></Field>
        <Field id="i-fit" label={ti.fit}><Input id="i-fit" name="fit" defaultValue={s.fit} maxLength={120} /></Field>
        <Field id="i-trims" label={ti.trims}><Input id="i-trims" name="trims" defaultValue={s.trims} maxLength={1000} /></Field>
        <Field id="i-construction" label={ti.construction} wide>
          <Textarea id="i-construction" name="construction" defaultValue={s.construction} placeholder={ti.constructionPlaceholder} maxLength={2000} rows={3} />
        </Field>
        <Field id="i-notes" label={ti.notes} wide><Textarea id="i-notes" name="notes" defaultValue={s.notes} maxLength={5000} rows={3} /></Field>
        <div className="grid gap-2 sm:col-span-2">
          <SizePicker idPrefix="i" system={system} sizes={sizes} t={t.garments} onChange={(a, b) => { setSystem(a); setSizes(b); }} />
          <p className="text-muted-foreground text-xs">{ti.sizesHint}</p>
        </div>
      </fieldset>
      {canWrite && <SaveButton pending={pending} t={t} />}
    </form>
  );
}

// ---------- Medidas ----------

export function MeasurementsSection(props: SectionProps) {
  const { sheet: s, t, canWrite, lang } = props;
  const [rows, setRows] = useState<PointRow[]>(() => pointsToRows(s.points));
  const [problem, setProblem] = useState<RowProblem | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const { pending, run } = useSaver(props);
  useEffect(() => {
    if (!canWrite) return;
    return watchTemplates(getFirebaseClient().db, setTemplates, () => undefined);
  }, [canWrite]);

  if (!canWrite) return <PointsTable points={s.points} sizes={s.sizes} lang={lang} t={t.points} />;

  function loadTemplate(id: string) {
    const tpl = templates.find((x) => x.id === id);
    if (!tpl || !window.confirm(t.specs.measurements.fromTemplateConfirm.replace("{name}", tpl.name))) return;
    setRows(pointsToRows(tpl.points));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const r = rowsToPoints(rows, s.sizes);
    if (!r.ok) {
      setProblem(r.problem);
      props.notify("error", problemText(r.problem, rows, t.points));
      return;
    }
    setProblem(null);
    run(() => props.save({ points: r.points }));
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      {templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="m-template" className="text-muted-foreground">{t.specs.measurements.fromTemplate}</Label>
          <NativeSelect id="m-template" size="sm" value="" onChange={(e) => loadTemplate(e.target.value)}>
            <NativeSelectOption value="">{t.specs.measurements.choose}</NativeSelectOption>
            {templates.map((x) => <NativeSelectOption key={x.id} value={x.id}>{x.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      )}
      <PointsEditor rows={rows} sizes={s.sizes} onChange={setRows} t={t.points} problem={problem} />
      <SaveButton pending={pending} t={t} />
    </form>
  );
}

// ---------- Dibujo técnico ----------

export function orderedCallouts(callouts: Callout[]) {
  return [...callouts.filter((c) => c.view === "front"), ...callouts.filter((c) => c.view === "back")];
}

export function SketchSection(props: SectionProps) {
  const { sheet: s, t, canWrite } = props;
  const tk = t.specs.sketch;
  const [adding, setAdding] = useState<View | null>(null);
  const [uploading, setUploading] = useState<View | null>(null);
  const inputs = { front: useRef<HTMLInputElement>(null), back: useRef<HTMLInputElement>(null) };
  const order = orderedCallouts(s.callouts);
  const numberOf = (c: Callout) => order.findIndex((x) => x.id === c.id) + 1;
  const { run } = useSaver(props);

  async function upload(view: View, file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) return props.notify("error", ERROR_MESSAGES.IMAGE_INVALID[props.lang]);
    setUploading(view);
    try {
      const sketch = await compressSketch(file).catch(() => { throw new Error("big"); });
      await addSketch(getFirebaseClient().db, props.actor, s, view, sketch);
      props.notify("ok", t.specs.saved);
    } catch (e) {
      props.notify("error", (e as Error).message === "big" ? tk.tooBig : ERROR_MESSAGES[toErrorCode(e)][props.lang]);
    } finally {
      setUploading(null);
    }
  }

  function pick(view: View, x: number, y: number) {
    if (s.callouts.length >= MAX_CALLOUTS) return;
    const text = window.prompt(tk.notePrompt, "");
    if (!text?.trim()) return;
    run(() => props.save({ callouts: [...s.callouts, { id: newRowKey(), view, x, y, text: text.trim().slice(0, 200) }] }));
  }

  return (
    <div className="grid gap-6">
      <p className="text-muted-foreground text-sm">{tk.hint}</p>
      <div className="grid gap-6 md:grid-cols-2">
        {(["front", "back"] as const).map((view) => {
          const id = view === "front" ? s.sketchFront : s.sketchBack;
          return (
            <div key={view} className="grid content-start gap-3" data-testid={`sketch-${view}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">{tk[view]}</h3>
                {canWrite && (
                  <div className="flex gap-2">
                    {id && (
                      <Button type="button" size="sm" variant={adding === view ? "default" : "outline"} onClick={() => setAdding(adding === view ? null : view)}>
                        <MousePointerClick /> {adding === view ? tk.addingOff : tk.addingOn}
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="outline" disabled={uploading !== null} onClick={() => inputs[view].current?.click()}>
                      {uploading === view ? <LoaderCircle className="animate-spin" /> : <ImagePlus />} {uploading === view ? tk.uploading : id ? tk.replace : tk.upload}
                    </Button>
                    <input
                      ref={inputs[view]} type="file" accept="image/png,image/jpeg" className="hidden" data-testid={`sketch-input-${view}`}
                      onChange={(e) => { upload(view, e.target.files?.[0]); e.target.value = ""; }}
                    />
                  </div>
                )}
              </div>
              {adding === view && <p className="text-sm font-medium text-red-600">{tk.addNote}</p>}
              <div className="rounded-lg border bg-white p-2">
                <SketchView
                  sketchId={id} callouts={s.callouts.filter((c) => c.view === view)} numberOf={numberOf} emptyText={tk.empty}
                  onPick={adding === view ? (x, y) => pick(view, x, y) : undefined}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid gap-2">
        <h3 className="font-medium">{tk.notes}</h3>
        {order.length === 0 ? (
          <p className="text-muted-foreground text-sm">{tk.noNotes}</p>
        ) : (
          <ol className="grid gap-1.5" data-testid="callout-list">
            {order.map((c, i) => (
              <li key={c.id} className="flex items-start gap-2 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-[10px] font-semibold text-white">{i + 1}</span>
                <span className="text-muted-foreground w-14 shrink-0 text-xs leading-5">{tk[c.view]}</span>
                <span className="flex-1">{c.text}</span>
                {canWrite && (
                  <Button type="button" size="icon" variant="ghost" className="size-6" aria-label={tk.removeNote}
                    onClick={() => run(() => props.save({ callouts: s.callouts.filter((x) => x.id !== c.id) }))}>
                    <X className="size-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

// ---------- Estampados ----------

type PlacementRow = Omit<Placement, "widthMm" | "heightMm" | "distanceMm"> & { width: string; height: string; distance: string };

const mmText = (mm: number | null) => (mm === null ? "" : formatMmAsCm(mm));
function optionalMm(text: string): number | null | "bad" {
  if (!text.trim()) return null;
  const r = parseCmToMm(text);
  return r.ok ? r.mm : "bad";
}

export function useArtworks(enabled = true) {
  const [items, setItems] = useState<Artwork[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return watchArtworks(getFirebaseClient().db, setItems, () => undefined);
  }, [enabled]);
  return items;
}

export function PlacementsSection(props: SectionProps) {
  const { sheet: s, t, canWrite } = props;
  const tp = t.specs.placements;
  const artworks = useArtworks();
  const byCode = useMemo(() => new Map(artworks.map((a) => [a.code, a])), [artworks]);
  const [rows, setRows] = useState<PlacementRow[]>(() =>
    s.placements.map((p) => ({ ...p, width: mmText(p.widthMm), height: mmText(p.heightMm), distance: mmText(p.distanceMm) })),
  );
  const { pending, run } = useSaver(props);
  const update = (i: number, patch: Partial<PlacementRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function add(code: string) {
    const a = byCode.get(code);
    if (!a) return;
    setRows([...rows, {
      id: newRowKey(), artworkCode: a.code, artworkName: a.name, location: "front_center", customLocation: "",
      width: mmText(a.widthMm), height: mmText(a.heightMm), fromText: "", distance: "", technique: a.technique,
      inks: a.inkColors.map((c) => ({ name: c.name, hex: c.hex, pantone: c.pantone ?? "" })), notes: "",
    }]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const placements: Placement[] = [];
    for (const [i, r] of rows.entries()) {
      const widthMm = optionalMm(r.width), heightMm = optionalMm(r.height), distanceMm = optionalMm(r.distance);
      if (widthMm === "bad" || heightMm === "bad" || distanceMm === "bad") return props.notify("error", tp.invalid.replace("{n}", String(i + 1)));
      const { width: _w, height: _h, distance: _d, ...rest } = r;
      void _w; void _h; void _d;
      placements.push({ ...rest, widthMm, heightMm, distanceMm });
    }
    run(() => props.save({ placements }));
  }

  const palette = sheetPalette({ ...s, placements: rows.map((r) => ({ ...r, widthMm: null, heightMm: null, distanceMm: null })) });

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      {rows.length === 0 && <p className="text-muted-foreground text-sm">{tp.empty}</p>}
      {rows.map((r, i) => {
        const a = byCode.get(r.artworkCode);
        return (
          <fieldset key={r.id} disabled={!canWrite} className="grid gap-4 rounded-lg border p-4 sm:grid-cols-[140px_1fr]" data-testid={`placement-${i}`}>
            <div className="grid content-start gap-2">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md border bg-neutral-100">
                {a?.thumb ? <PngImage bytes={a.thumb} alt={r.artworkName} className="max-h-full max-w-full object-contain" /> : <span className="text-muted-foreground text-xs">{r.artworkCode}</span>}
              </div>
              <Link href={`/${props.lang}/artworks/view/?code=${encodeURIComponent(r.artworkCode)}`} className="font-mono text-xs underline">{r.artworkCode}</Link>
              <span className="text-xs">{r.artworkName}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field id={`p-loc-${i}`} label={tp.location}>
                <NativeSelect id={`p-loc-${i}`} className="w-full" value={r.location} onChange={(e) => update(i, { location: e.target.value as PlacementLocation })}>
                  {PLACEMENT_LOCATIONS.map((l) => <NativeSelectOption key={l} value={l}>{tp.locations[l]}</NativeSelectOption>)}
                </NativeSelect>
              </Field>
              <Field id={`p-w-${i}`} label={tp.width}><Input id={`p-w-${i}`} inputMode="decimal" value={r.width} onChange={(e) => update(i, { width: e.target.value })} /></Field>
              <Field id={`p-h-${i}`} label={tp.height}><Input id={`p-h-${i}`} inputMode="decimal" value={r.height} onChange={(e) => update(i, { height: e.target.value })} /></Field>
              {r.location === "other" && (
                <Field id={`p-cl-${i}`} label={tp.customLocation}><Input id={`p-cl-${i}`} value={r.customLocation} maxLength={120} onChange={(e) => update(i, { customLocation: e.target.value })} /></Field>
              )}
              <Field id={`p-from-${i}`} label={tp.from}><Input id={`p-from-${i}`} value={r.fromText} placeholder={tp.fromPlaceholder} maxLength={120} onChange={(e) => update(i, { fromText: e.target.value })} /></Field>
              <Field id={`p-d-${i}`} label={tp.distance}><Input id={`p-d-${i}`} inputMode="decimal" value={r.distance} onChange={(e) => update(i, { distance: e.target.value })} /></Field>
              <Field id={`p-tech-${i}`} label={tp.technique}>
                <NativeSelect id={`p-tech-${i}`} className="w-full" value={r.technique} onChange={(e) => update(i, { technique: e.target.value as PrintTechnique })}>
                  {PRINT_TECHNIQUES.map((x) => <NativeSelectOption key={x} value={x}>{t.artworks.techniques[x]}</NativeSelectOption>)}
                </NativeSelect>
              </Field>
              <div className="grid gap-2 sm:col-span-3">
                <span className="text-sm font-medium">{tp.inks}</span>
                <div className="flex flex-wrap gap-2">
                  {r.inks.length === 0 && <span className="text-muted-foreground text-xs">—</span>}
                  {r.inks.map((ink, k) => (
                    <span key={k} className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
                      <span className="size-3 rounded-full border" style={{ backgroundColor: ink.hex ?? "transparent" }} /> {ink.name}
                      {ink.hex && <span className="text-muted-foreground font-mono">{ink.hex}</span>}
                    </span>
                  ))}
                </div>
              </div>
              <Field id={`p-n-${i}`} label={tp.notes} wide>
                <Input id={`p-n-${i}`} value={r.notes} maxLength={1000} onChange={(e) => update(i, { notes: e.target.value })} />
              </Field>
              {canWrite && (
                <div className="flex items-end sm:justify-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setRows(rows.filter((_, j) => j !== i))}><X /> {tp.remove}</Button>
                </div>
              )}
            </div>
          </fieldset>
        );
      })}
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          <Plus className="text-muted-foreground size-4" aria-hidden />
          <NativeSelect aria-label={tp.add} value="" onChange={(e) => add(e.target.value)} data-testid="add-placement">
            <NativeSelectOption value="">{tp.add}…</NativeSelectOption>
            {artworks.filter((a) => a.ready).map((a) => <NativeSelectOption key={a.code} value={a.code}>{a.code} · {a.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      )}
      <div className="grid gap-2">
        <h3 className="font-medium">{tp.palette}</h3>
        <p className="text-muted-foreground text-xs">{tp.paletteHint}</p>
        <div className="flex flex-wrap gap-3" data-testid="palette">
          {palette.map((c) => (
            <div key={`${c.hex}-${c.name}`} className="grid w-24 gap-1 text-xs">
              <span className="h-10 rounded-md border" style={{ backgroundColor: c.hex ?? "transparent" }} />
              <span className="font-medium">{c.name}</span>
              <span className="text-muted-foreground font-mono">{c.hex ?? ""} {c.pantone}</span>
            </div>
          ))}
        </div>
      </div>
      {canWrite && <SaveButton pending={pending} t={t} />}
    </form>
  );
}

// ---------- Etiquetas ----------

export function LabelsSection(props: SectionProps) {
  const { sheet: s, t, canWrite } = props;
  const tl = t.specs.labels;
  const artworks = useArtworks();
  const { pending, run } = useSaver(props);
  const [neckArt, setNeckArt] = useState(s.neckLabelArtwork);
  const [careArt, setCareArt] = useState(s.careLabelArtwork);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => props.save({
      neckLabel: String(f.get("neckLabel") ?? ""), careLabel: String(f.get("careLabel") ?? ""), packaging: String(f.get("packaging") ?? ""),
      neckLabelArtwork: neckArt, careLabelArtwork: careArt,
    }));
  }
  const artSelect = (id: string, value: string, set: (v: string) => void) => (
    <NativeSelect id={id} className="w-full" value={value} onChange={(e) => set(e.target.value)}>
      <NativeSelectOption value="">{tl.none}</NativeSelectOption>
      {artworks.filter((a) => a.ready || a.code === value).map((a) => <NativeSelectOption key={a.code} value={a.code}>{a.code} · {a.name}</NativeSelectOption>)}
    </NativeSelect>
  );
  const preview = (code: string) => {
    const a = artworks.find((x) => x.code === code);
    return a?.thumb ? <PngImage bytes={a.thumb} alt={a.name} className="h-24 w-auto rounded border bg-neutral-100 object-contain p-1" /> : null;
  };

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <fieldset disabled={!canWrite} className="grid gap-4 sm:grid-cols-2">
        <Field id="l-neck" label={tl.neckLabel}><Textarea id="l-neck" name="neckLabel" defaultValue={s.neckLabel} placeholder={tl.neckLabelPlaceholder} maxLength={500} rows={3} /></Field>
        <div className="grid content-start gap-2">
          <Label htmlFor="l-neck-art">{tl.labelArtwork}</Label>
          {artSelect("l-neck-art", neckArt, setNeckArt)}
          {preview(neckArt)}
        </div>
        <Field id="l-care" label={tl.careLabel}><Textarea id="l-care" name="careLabel" defaultValue={s.careLabel} placeholder={tl.careLabelPlaceholder} maxLength={1000} rows={4} /></Field>
        <div className="grid content-start gap-2">
          <Label htmlFor="l-care-art">{tl.labelArtwork}</Label>
          {artSelect("l-care-art", careArt, setCareArt)}
          {preview(careArt)}
        </div>
        <Field id="l-pack" label={tl.packaging} wide><Textarea id="l-pack" name="packaging" defaultValue={s.packaging} placeholder={tl.packagingPlaceholder} maxLength={1000} rows={2} /></Field>
      </fieldset>
      {canWrite && <SaveButton pending={pending} t={t} />}
    </form>
  );
}

// ---------- Versiones (Fase 9) ----------

export function VersionsSection(props: SectionProps) {
  const { sheet: s, t, lang } = props;
  const tv = t.specs.versions;
  const [versions, setVersions] = useState<SpecVersion[] | null>(null);
  useEffect(() => watchVersions(getFirebaseClient().db, s.sku, setVersions, (e) => props.notify("error", ERROR_MESSAGES[toErrorCode(e)][lang])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.sku, lang]);

  if (versions === null) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  return (
    <div className="grid gap-4">
      <h3 className="font-medium">{tv.title}</h3>
      <p className="text-muted-foreground text-sm">{tv.hint}</p>
      {versions.length === 0 && <p className="text-muted-foreground text-sm" data-testid="versions-empty">{tv.empty}</p>}
      <ol className="grid gap-3">
        {versions.map((v, i) => {
          const prev = versions[i + 1];
          const changes = prev ? diffPoints(prev.points, v.points, v.sizes) : [];
          return (
            <li key={v.id} className="grid gap-2 rounded-lg border p-4" data-testid={`version-${v.version}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{t.specs.version.replace("{n}", String(v.version))}</span>
                  {v.version === s.approvedVersion && <Badge>{tv.latest}</Badge>}
                </div>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/${lang}/specs/print/?sku=${encodeURIComponent(s.sku)}&v=${v.version}`}><FileDown /> {tv.view}</Link>
                </Button>
              </div>
              <span className="text-muted-foreground text-xs">{tv.approvedBy.replace("{who}", v.approvedBy).replace("{when}", formatWhen(v.approvedAt, lang))}</span>
              {v.note && <p className="text-sm">{v.note}</p>}
              {prev && (
                <details className="text-sm">
                  <summary className="text-muted-foreground cursor-pointer text-xs">{tv.changes} ({changes.length})</summary>
                  {changes.length === 0 ? (
                    <p className="text-muted-foreground mt-1 text-xs">{tv.noChanges}</p>
                  ) : (
                    <ul className="mt-1 grid gap-0.5 text-xs">
                      {changes.map((c, k) => (
                        <li key={k}><span className="font-mono">{c.code}</span> {c.name}{c.size ? ` · ${c.size}` : ""}: {c.before ?? "—"} → {c.after ?? "—"}</li>
                      ))}
                    </ul>
                  )}
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
