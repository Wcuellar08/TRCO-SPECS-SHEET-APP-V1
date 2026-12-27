"use client";

import { ArrowLeft, Download, ExternalLink, LoaderCircle, Maximize2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { CHECKERBOARD, PngImage } from "@/components/png-image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { deleteArtwork, loadOriginal, updateArtwork, watchArtwork, type Artwork } from "@/lib/artworks";
import { can } from "@/lib/auth/permissions";
import { formatMmAsCm } from "@/lib/domain/measurements";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { pngObjectUrl } from "@/lib/png";

import { ArtworkForm } from "../artwork-form";
import { formatMb, toErrorCode, type ArtworkTexts } from "../shared";

export function ArtworkDetail({ lang, t }: { lang: Locale; t: ArtworkTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const code = (useSearchParams().get("code") ?? "").toUpperCase();
  const [artwork, setArtwork] = useState<Artwork | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"download" | "view" | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const fail = (e: unknown) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] });

  const ready = auth.status === "ready";
  useEffect(() => {
    if (!ready || !code) return;
    return watchArtwork(getFirebaseClient().db, code, setArtwork, (e) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] }));
  }, [ready, code, lang]);

  if (auth.status !== "ready") return null;
  const actor = { uid: auth.user.uid, username: auth.profile.username };
  const canWrite = can(auth.profile.role, "artworks.write");
  const canDelete = can(auth.profile.role, "records.delete");

  const back = (
    <Link href={`/${lang}/artworks/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
      <ArrowLeft className="size-4" aria-hidden /> {t.back}
    </Link>
  );
  if (!code || artwork === null) {
    return (
      <div className="grid gap-6">
        {back}
        <p className="text-muted-foreground">{t.notFound}</p>
      </div>
    );
  }
  if (artwork === undefined) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  const a = artwork;

  /** Une los pedazos del PNG original y lo descarga o lo abre en otra pestaña. */
  async function original(mode: "download" | "view") {
    setBusy(mode);
    setMessage(null);
    // En iPad/iPhone la pestaña se abre antes de esperar, si no Safari la bloquea.
    const tab = mode === "view" ? window.open("", "_blank") : null;
    try {
      const url = pngObjectUrl(await loadOriginal(getFirebaseClient().db, a));
      if (tab) {
        tab.location.href = url;
      } else {
        const link = document.createElement("a");
        link.href = url;
        const base = a.file.originalName.replace(/\.png$/i, "") || a.code;
        link.download = a.file.storedIsOriginal ? `${base}.png` : `${base}-${a.file.storedWidthPx}px.png`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  async function onDelete() {
    if (!window.confirm(t.deleteConfirm.replace("{code}", a.code))) return;
    try {
      await deleteArtwork(getFirebaseClient().db, actor, a.code);
      router.replace(`/${lang}/artworks/`);
    } catch (e) {
      fail(e);
    }
  }

  const facts: [string, string][] = [
    [t.technique, t.techniques[a.technique]],
    [t.printSize, a.widthMm && a.heightMm ? `${formatMmAsCm(a.widthMm)} × ${formatMmAsCm(a.heightMm)} cm` : a.widthMm ? `${formatMmAsCm(a.widthMm)} cm` : ""],
    [t.original, `${a.file.originalName} · ${t.fileInfo.replace("{w}", String(a.file.widthPx)).replace("{h}", String(a.file.heightPx)).replace("{mb}", formatMb(a.file.sizeBytes))}`],
    [t.preview, a.file.storedIsOriginal
      ? t.previewIsOriginal
      : t.fileInfo.replace("{w}", String(a.file.storedWidthPx)).replace("{h}", String(a.file.storedHeightPx)).replace("{mb}", formatMb(a.file.storedBytes))],
  ];

  return (
    <div className="grid min-w-0 gap-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm" data-testid="artwork-code">{a.code}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{a.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          {!a.ready ? (
            <Badge variant="destructive">{t.incomplete}</Badge>
          ) : (
            <Badge variant={a.status === "active" ? "secondary" : "outline"}>{t.statuses[a.status]}</Badge>
          )}
          {canWrite && !editing && (
            <Button size="sm" variant="outline" onClick={() => { setEditing(true); setMessage(null); }}>
              <Pencil /> {t.edit}
            </Button>
          )}
          {canDelete && (
            <Button size="sm" variant="outline" onClick={onDelete} aria-label={t.delete} title={t.delete}>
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
      {!canWrite && <p className="text-muted-foreground text-xs">{t.readOnly}</p>}

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex aspect-square items-center justify-center p-4" style={CHECKERBOARD}>
            {a.thumb && <PngImage bytes={a.thumb} alt={a.name} className="max-h-full max-w-full object-contain" />}
          </div>
          {a.ready && (
            <div className="flex flex-wrap gap-2 border-t p-3">
              {a.driveUrl && (
                <Button size="sm" asChild>
                  <a href={a.driveUrl} target="_blank" rel="noreferrer" data-testid="drive-link">
                    <ExternalLink /> {t.openDrive}
                  </a>
                </Button>
              )}
              <Button size="sm" variant={a.driveUrl ? "outline" : "default"} onClick={() => original("download")} disabled={!!busy}>
                {busy === "download" ? <LoaderCircle className="animate-spin" /> : <Download />}
                {busy === "download" ? t.downloading : a.file.storedIsOriginal ? t.download : t.downloadPreview}
              </Button>
              <Button size="sm" variant="outline" onClick={() => original("view")} disabled={!!busy}>
                {busy === "view" ? <LoaderCircle className="animate-spin" /> : <Maximize2 />} {t.viewOriginal}
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.details}</CardTitle>
          </CardHeader>
          <CardContent>
            {editing ? (
              <ArtworkForm
                lang={lang} t={t} initial={a}
                onSubmit={async (input) => {
                  await updateArtwork(getFirebaseClient().db, actor, a.code, input);
                  setEditing(false);
                  setMessage({ kind: "ok", text: t.saved });
                }}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <div className="grid gap-4 text-sm">
                <dl className="grid gap-3">
                  {facts.filter(([, v]) => v).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted-foreground text-xs">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="text-muted-foreground mb-2 text-xs">{t.inks}</p>
                  {a.inkColors.length === 0 ? (
                    <p className="text-muted-foreground text-xs">{t.noInks}</p>
                  ) : (
                    <ul className="grid gap-2" data-testid="ink-list">
                      {a.inkColors.map((ink, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="size-5 rounded-full border" style={{ backgroundColor: ink.hex ?? "transparent" }} aria-hidden />
                          <span>{ink.name}</span>
                          {ink.pantone && <span className="text-muted-foreground font-mono text-xs">Pantone {ink.pantone}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {!a.driveUrl && <p className="text-muted-foreground text-xs">{t.noDrive}</p>}
                {a.description && <p className="whitespace-pre-line">{a.description}</p>}
                {a.updatedAt && (
                  <p className="text-muted-foreground text-xs">
                    {t.lastUpdate.replace("{who}", a.updatedBy).replace("{when}", a.updatedAt.toLocaleString(lang === "es" ? "es-GT" : "en-US"))}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
