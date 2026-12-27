"use client";

import { ArrowLeft, CheckCircle2, FileDown, LoaderCircle, Plus, Send, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { sheetCompleteness, type SpecSheetData } from "@/lib/domain/spec-sheet";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { approveSheet, deleteSheet, saveSheet, setSheetStatus, watchSheet, type SpecSheet } from "@/lib/specs";

import { formatWhen, STATUS_BADGE, toErrorCode, type SpecTexts } from "../shared";
import { ProductionSection } from "./production-section";
import { InfoSection, LabelsSection, MeasurementsSection, PlacementsSection, SketchSection, VersionsSection } from "./sections";

const TABS = ["info", "measurements", "sketch", "placements", "labels", "versions", "production"] as const;
type Tab = (typeof TABS)[number];

export type SectionProps = {
  lang: Locale;
  t: SpecTexts;
  sheet: SpecSheet;
  canWrite: boolean;
  save: (changes: Partial<SpecSheetData>) => Promise<void>;
  notify: (kind: "ok" | "error", text: string) => void;
  actor: { uid: string; username: string };
};

export function SpecDetail({ lang, t, }: { lang: Locale; t: SpecTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const sku = (params.get("sku") ?? "").toUpperCase();
  const [sheet, setSheet] = useState<SpecSheet | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>((TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "info");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ts = t.specs;
  const notify = (kind: "ok" | "error", text: string) => setMessage({ kind, text });
  const fail = (e: unknown) => notify("error", ERROR_MESSAGES[toErrorCode(e)][lang]);

  const ready = auth.status === "ready";
  useEffect(() => {
    if (!ready || !sku) return;
    return watchSheet(getFirebaseClient().db, sku, setSheet, (e) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] }));
  }, [ready, sku, lang]);

  if (auth.status !== "ready") return null;
  const role = auth.profile.role;
  const actor = { uid: auth.user.uid, username: auth.profile.username };
  const canWrite = can(role, "specSheets.write");
  const canApprove = can(role, "specSheets.approve");
  const back = (
    <Link href={`/${lang}/specs/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
      <ArrowLeft className="size-4" aria-hidden /> {ts.back}
    </Link>
  );
  if (!sku || sheet === null) {
    return (
      <div className="grid gap-6">
        {back}
        <p className="text-muted-foreground" data-testid="spec-missing">{ts.notFound}</p>
        {sku && canWrite && (
          <div><Button asChild><Link href={`/${lang}/specs/new/?sku=${encodeURIComponent(sku)}`}><Plus /> {ts.createForColor}</Link></Button></div>
        )}
      </div>
    );
  }
  if (sheet === undefined) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  const s = sheet;
  const done = sheetCompleteness(s);

  const save = async (changes: Partial<SpecSheetData>) => {
    await saveSheet(getFirebaseClient().db, actor, s, changes);
    notify("ok", ts.saved);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); }
  };

  async function approve() {
    if (done.missingCells > 0 && !window.confirm(ts.approveWarn.replace("{n}", String(done.missingCells)))) return;
    const note = window.prompt(ts.approveNote, "");
    if (note === null) return;
    await run(async () => {
      const n = await approveSheet(getFirebaseClient().db, actor, s, note);
      notify("ok", ts.approved.replace("{n}", String(n)));
    });
  }

  const props: SectionProps = { lang, t, sheet: s, canWrite, save, notify, actor };

  return (
    <div className="grid min-w-0 gap-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs" data-testid="spec-sku">{s.sku}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="size-5 shrink-0 rounded-full border" style={{ backgroundColor: s.colorHex ?? "transparent" }} aria-hidden />
            <h1 className="text-2xl font-semibold tracking-tight">{s.styleName} · {s.colorName}</h1>
            <Badge variant={STATUS_BADGE[s.status]} data-testid="spec-status">{ts.statuses[s.status]}</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {s.approvedVersion ? ts.version.replace("{n}", String(s.approvedVersion)) : ts.noVersion} · {ts.progress.replace("{p}", String(done.measurements))}
            {" · "}
            <Link className="underline" href={`/${lang}/garments/view/?code=${encodeURIComponent(s.garmentCode)}`}>{s.garmentCode}</Link>
          </p>
          {s.updatedBy && (
            <p className="text-muted-foreground mt-1 text-xs">{ts.lastUpdate.replace("{who}", s.updatedBy).replace("{when}", formatWhen(s.updatedAt, lang))}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`/${lang}/specs/print/?sku=${encodeURIComponent(s.sku)}`}><FileDown /> {ts.print}</Link>
          </Button>
          {canWrite && s.status === "draft" && (
            <Button variant="outline" disabled={busy} onClick={() => run(() => setSheetStatus(getFirebaseClient().db, actor, s.sku, "in_review"))}><Send /> {ts.sendReview}</Button>
          )}
          {canWrite && s.status === "in_review" && (
            <Button variant="outline" disabled={busy} onClick={() => run(() => setSheetStatus(getFirebaseClient().db, actor, s.sku, "draft"))}><Undo2 /> {ts.backToDraft}</Button>
          )}
          {canApprove && s.status !== "approved" && (
            <Button disabled={busy} onClick={approve}><CheckCircle2 /> {ts.approve}</Button>
          )}
          {can(role, "records.delete") && s.versionCount === 0 && (
            <Button variant="outline" size="icon" aria-label={ts.delete} disabled={busy}
              onClick={() => window.confirm(ts.deleteConfirm.replace("{sku}", s.sku)) && run(async () => {
                await deleteSheet(getFirebaseClient().db, actor, s);
                router.replace(`/${lang}/specs/`);
              })}>
              <Trash2 />
            </Button>
          )}
        </div>
      </div>
      {message && (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      {!canWrite && <p className="text-muted-foreground text-sm">{ts.readOnly}</p>}
      {canWrite && s.status === "approved" && tab !== "versions" && tab !== "production" && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{ts.approvedEditWarning}</p>
      )}
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b px-1" role="tablist">
        {TABS.map((key) => (
          <button
            key={key} type="button" role="tab" aria-selected={tab === key} data-testid={`tab-${key}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap ${tab === key ? "border-foreground font-medium" : "text-muted-foreground border-transparent"}`}
            onClick={() => { setTab(key); setMessage(null); }}
          >
            {ts.tabs[key]}
          </button>
        ))}
      </nav>
      <div role="tabpanel">
        {tab === "info" && <InfoSection key={`i-${s.updatedAt?.getTime()}`} {...props} />}
        {tab === "measurements" && <MeasurementsSection key={`m-${s.updatedAt?.getTime()}`} {...props} />}
        {tab === "sketch" && <SketchSection {...props} />}
        {tab === "placements" && <PlacementsSection key={`p-${s.updatedAt?.getTime()}`} {...props} />}
        {tab === "labels" && <LabelsSection key={`l-${s.updatedAt?.getTime()}`} {...props} />}
        {tab === "versions" && <VersionsSection {...props} />}
        {tab === "production" && <ProductionSection {...props} />}
      </div>
    </div>
  );
}
