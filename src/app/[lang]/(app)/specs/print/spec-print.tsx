"use client";

/**
 * Fase 11: ficha técnica lista para imprimir o guardar como PDF (tipo tech pack).
 * El PDF lo genera el navegador ("Guardar como PDF"), así funciona igual en Windows, iPad y iPhone
 * sin servidor. ?v=N muestra una versión aprobada exacta; sin ?v, la ficha actual.
 */
import { ArrowLeft, LoaderCircle, Printer } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "@/components/auth-provider";
import { PngImage } from "@/components/png-image";
import { SketchView } from "@/components/sketch-view";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { watchArtworks, type Artwork } from "@/lib/artworks";
import { formatMmAsCm } from "@/lib/domain/measurements";
import { sheetPalette, type Callout, type SpecSheetData } from "@/lib/domain/spec-sheet";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { loadVersion, watchSheet, type SpecSheet, type SpecVersion } from "@/lib/specs";

import { formatWhen, toErrorCode, type SpecTexts } from "../shared";
import { orderedCallouts } from "../view/sections";

export function SpecPrint({ lang, t }: { lang: Locale; t: SpecTexts }) {
  const auth = useAuth();
  const params = useSearchParams();
  const sku = (params.get("sku") ?? "").toUpperCase();
  const v = Number(params.get("v") ?? 0);
  const [sheet, setSheet] = useState<SpecSheet | null | undefined>(undefined);
  const [version, setVersion] = useState<SpecVersion | null | undefined>(v ? undefined : null);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ts = t.specs;
  const ready = auth.status === "ready";

  useEffect(() => {
    if (!ready || !sku) return;
    const { db } = getFirebaseClient();
    const onError = (e: unknown) => setError(ERROR_MESSAGES[toErrorCode(e)][lang]);
    const stops = [watchSheet(db, sku, setSheet, onError), watchArtworks(db, setArtworks, () => undefined)];
    if (v) loadVersion(db, sku, v).then(setVersion).catch(onError);
    return () => stops.forEach((x) => x());
  }, [ready, sku, v, lang]);

  const byCode = useMemo(() => new Map(artworks.map((a) => [a.code, a])), [artworks]);
  if (!ready) return null;
  if (error) return <p className="p-10 text-center text-red-600">{error}</p>;
  if (sheet === undefined || version === undefined) return <LoaderCircle className="text-muted-foreground mx-auto my-20 size-6 animate-spin" aria-hidden />;
  if (!sheet || (v && !version)) return <p className="text-muted-foreground p-10 text-center">{ts.notFound}</p>;

  const data: SpecSheetData = version ?? sheet;
  const versionNo = version ? version.version : sheet.status === "approved" ? sheet.approvedVersion : 0;
  const approved = versionNo > 0;
  const date = version ? formatWhen(version.approvedAt, lang) : formatWhen(sheet.updatedAt, lang);
  const props = { data, t, lang, versionNo, approved, date, byCode };

  return (
    <div className="bg-neutral-200 px-2 py-6 print:bg-white print:p-0 dark:bg-neutral-800">
      <div className="mx-auto mb-6 flex max-w-[1056px] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/${lang}/specs/view/?sku=${encodeURIComponent(sheet.sku)}`} className="inline-flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" aria-hidden /> {sheet.sku}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-muted-foreground max-w-md text-xs">{ts.pdf.hint}</p>
          <Button onClick={() => window.print()} data-testid="print-button"><Printer /> {ts.pdf.printNow}</Button>
        </div>
      </div>
      <PageOne {...props} />
      <PageArtwork {...props} />
      <PageMeasurements {...props} />
    </div>
  );
}

type PageProps = {
  data: SpecSheetData; t: SpecTexts; lang: Locale; versionNo: number; approved: boolean; date: string; byCode: Map<string, Artwork>;
};

function Page({ data, t, versionNo, approved, date, title, n, children }: PageProps & { title: string; n: number; children: ReactNode }) {
  const ts = t.specs;
  const facts: [string, ReactNode][] = [
    ["STYLE", data.styleName],
    ["ART NO", <span key="sku" className="font-mono">{data.sku}</span>],
    ["SEASON", data.season || "—"],
    ["COLOR", <span key="c" className="inline-flex items-center gap-1"><span className="inline-block size-3 rounded-full border border-black/30" style={{ backgroundColor: data.colorHex ?? "transparent" }} />{data.colorName}</span>],
    ["CATEGORY", t.garments.categories[data.category]],
    ["MATERIAL", [data.material, data.weightGsm ? `${data.weightGsm} g/m²` : ""].filter(Boolean).join(" · ") || "—"],
    ["SIZES", data.sizes.join(" ")],
    ["VERSION", approved ? `v${versionNo}` : ts.statuses.draft],
  ];
  return (
    <section className="tp-page" data-testid="tp-page">
      <header className="flex items-stretch border-b-2 border-black text-[10px] leading-tight">
        <div className="flex w-40 shrink-0 flex-col justify-center bg-black px-3 py-2 text-white">
          <span className="text-base font-bold tracking-tight">TRCO</span>
          <span className="text-[8px] tracking-widest">THE RAQOON COMPANY</span>
        </div>
        <div className="grid flex-1 grid-cols-4">
          {facts.map(([k, val]) => (
            <div key={k} className="border-b border-l border-black/20 px-2 py-1">
              <div className="text-[7px] font-semibold tracking-widest text-neutral-500">{k}</div>
              <div className="truncate font-medium">{val}</div>
            </div>
          ))}
        </div>
        <div className="flex w-36 shrink-0 flex-col justify-center border-l border-black/20 px-2 text-right">
          <span className="text-[11px] font-bold uppercase">{title}</span>
          <span className="text-[8px] text-neutral-500">{date}</span>
        </div>
      </header>
      {!approved && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rotate-[-18deg] text-5xl font-black tracking-widest text-red-600/10">{ts.pdf.draftWatermark}</span>
        </div>
      )}
      <div className="relative min-h-0 flex-1 p-3">{children}</div>
      <footer className="flex justify-between border-t border-black/20 px-3 py-1 text-[8px] text-neutral-500">
        <span>TRCO — THE Raqoon Company · {data.sku}{approved ? ` · v${versionNo}` : ""}</span>
        <span>{ts.pdf.page} {n} / 3</span>
      </footer>
    </section>
  );
}

function PageOne(p: PageProps) {
  const { data, t } = p;
  const tk = t.specs.sketch;
  const order = orderedCallouts(data.callouts);
  const numberOf = (c: Callout) => order.findIndex((x) => x.id === c.id) + 1;
  return (
    <Page {...p} title={t.specs.pdf.title} n={1}>
      <div className="grid h-full grid-cols-[1fr_1fr_200px] gap-3">
        {(["front", "back"] as const).map((view) => (
          <div key={view} className="flex min-h-0 flex-col">
            <div className="mb-1 text-[9px] font-bold tracking-widest">{tk[view].toUpperCase()}</div>
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <SketchView
                sketchId={view === "front" ? data.sketchFront : data.sketchBack}
                callouts={data.callouts.filter((c) => c.view === view)} numberOf={numberOf} emptyText={tk.empty}
                className="max-h-full w-full [&_img]:max-h-[150mm] [&_img]:object-contain"
              />
            </div>
          </div>
        ))}
        <div className="flex min-h-0 flex-col gap-2 overflow-hidden border-l border-black/20 pl-3 text-[9px]">
          <div className="text-[9px] font-bold tracking-widest">{tk.notes.toUpperCase()}</div>
          <ol className="grid gap-1">
            {order.map((c, i) => (
              <li key={c.id} className="flex gap-1.5">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-red-600 text-[8px] font-bold text-white">{i + 1}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ol>
          {data.construction && (
            <>
              <div className="mt-2 text-[9px] font-bold tracking-widest">{t.specs.info.construction.toUpperCase()}</div>
              <p className="whitespace-pre-wrap">{data.construction}</p>
            </>
          )}
          {(data.fit || data.trims) && (
            <p className="whitespace-pre-wrap">{[data.fit && `${t.specs.info.fit}: ${data.fit}`, data.trims && `${t.specs.info.trims}: ${data.trims}`].filter(Boolean).join("\n")}</p>
          )}
          {data.notes && <p className="whitespace-pre-wrap text-neutral-600">{data.notes}</p>}
        </div>
      </div>
    </Page>
  );
}

function PageArtwork(p: PageProps) {
  const { data, t, byCode } = p;
  const tp = t.specs.placements;
  const tl = t.specs.labels;
  const palette = sheetPalette(data);
  const thumb = (code: string, cls: string) => {
    const a = byCode.get(code);
    return a?.thumb ? <PngImage bytes={a.thumb} alt={a.name} className={cls} /> : null;
  };
  return (
    <Page {...p} title={t.specs.tabs.placements} n={2}>
      <div className="grid h-full grid-cols-[1fr_230px] gap-3 text-[9px]">
        <div className="grid min-h-0 auto-rows-min grid-cols-3 gap-2 overflow-hidden">
          {data.placements.length === 0 && <p className="text-neutral-500">{tp.empty}</p>}
          {data.placements.map((pl, i) => (
            <div key={pl.id} className="flex flex-col gap-1 border border-black/20 p-2">
              <div className="flex items-center justify-between font-bold">
                <span>{i + 1}. {pl.location === "other" ? pl.customLocation || tp.locations.other : tp.locations[pl.location]}</span>
                <span className="font-mono font-normal">{pl.artworkCode}</span>
              </div>
              <div className="flex h-24 items-center justify-center bg-neutral-100" style={{ backgroundColor: data.colorHex ?? undefined }}>
                {thumb(pl.artworkCode, "max-h-full max-w-full object-contain")}
              </div>
              <div>{pl.artworkName}</div>
              <div>
                <b>{pl.widthMm ? formatMmAsCm(pl.widthMm) : "—"} × {pl.heightMm ? formatMmAsCm(pl.heightMm) : "—"} cm</b> · {t.artworks.techniques[pl.technique]}
              </div>
              {(pl.fromText || pl.distanceMm !== null) && (
                <div>{pl.distanceMm !== null ? `${formatMmAsCm(pl.distanceMm)} cm ` : ""}{pl.fromText}</div>
              )}
              {pl.inks.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {pl.inks.map((ink, k) => (
                    <span key={k} className="inline-flex items-center gap-1">
                      <span className="inline-block size-2.5 border border-black/30" style={{ backgroundColor: ink.hex ?? "transparent" }} />
                      {ink.name} <span className="font-mono text-neutral-500">{ink.hex}</span>
                    </span>
                  ))}
                </div>
              )}
              {pl.notes && <div className="text-neutral-600">{pl.notes}</div>}
            </div>
          ))}
        </div>
        <div className="flex min-h-0 flex-col gap-2 overflow-hidden border-l border-black/20 pl-3">
          <div className="font-bold tracking-widest">{tp.palette.toUpperCase()}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {palette.map((c) => (
              <div key={`${c.hex}-${c.name}`} className="grid gap-0.5">
                <span className="h-7 border border-black/20" style={{ backgroundColor: c.hex ?? "transparent" }} />
                <span className="leading-tight font-medium">{c.name}</span>
                <span className="font-mono text-[8px] text-neutral-500">{c.hex} {c.pantone}</span>
              </div>
            ))}
          </div>
          {(data.neckLabel || data.neckLabelArtwork) && (
            <>
              <div className="mt-1 font-bold tracking-widest">{tl.neckLabel.toUpperCase()}</div>
              {thumb(data.neckLabelArtwork, "h-14 w-auto self-start border border-black/10 object-contain")}
              <p className="whitespace-pre-wrap">{data.neckLabel}</p>
            </>
          )}
          {(data.careLabel || data.careLabelArtwork) && (
            <>
              <div className="mt-1 font-bold tracking-widest">{tl.careLabel.toUpperCase()}</div>
              {thumb(data.careLabelArtwork, "h-14 w-auto self-start border border-black/10 object-contain")}
              <p className="whitespace-pre-wrap">{data.careLabel}</p>
            </>
          )}
          {data.packaging && (
            <>
              <div className="mt-1 font-bold tracking-widest">{tl.packaging.toUpperCase()}</div>
              <p className="whitespace-pre-wrap">{data.packaging}</p>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}

function PageMeasurements(p: PageProps) {
  const { data, t, lang } = p;
  const big = data.points.length > 22;
  return (
    <Page {...p} title={t.specs.pdf.measurementsTitle} n={3}>
      <table className={`w-full border-collapse ${big ? "text-[8px]" : "text-[10px]"}`} data-testid="tp-measurements">
        <thead>
          <tr className="bg-black text-white">
            <th className="px-1.5 py-1 text-left">#</th>
            <th className="px-1.5 py-1 text-left">{t.points.name}</th>
            <th className="px-1.5 py-1 text-center">± cm</th>
            {data.sizes.map((s) => <th key={s} className="px-1.5 py-1 text-center">{s}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.points.map((pt, i) => (
            <tr key={pt.code} className={i % 2 ? "bg-neutral-100" : ""}>
              <td className="px-1.5 py-0.5 font-mono font-bold">{pt.code}</td>
              <td className="px-1.5 py-0.5">
                {lang === "en" && pt.nameEn ? pt.nameEn : pt.name}
                {pt.howTo && <span className="ml-1 text-neutral-500">— {pt.howTo}</span>}
              </td>
              <td className="px-1.5 py-0.5 text-center">{formatMmAsCm(pt.toleranceMm)}</td>
              {data.sizes.map((s) => (
                <td key={s} className="px-1.5 py-0.5 text-center font-medium tabular-nums">{pt.values[s] !== undefined ? formatMmAsCm(pt.values[s]) : "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Page>
  );
}
