"use client";

import { LoaderCircle, Palette, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { CHECKERBOARD, PngImage } from "@/components/png-image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Locale } from "@/i18n/config";
import { watchArtworks, type Artwork } from "@/lib/artworks";
import { can } from "@/lib/auth/permissions";
import { formatMmAsCm } from "@/lib/domain/measurements";
import { ARTWORK_STATUS, PRINT_TECHNIQUES } from "@/lib/domain/schemas";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

import { toErrorCode, type ArtworkTexts } from "./shared";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ArtworkList({ lang, t }: { lang: Locale; t: ArtworkTexts }) {
  const auth = useAuth();
  const role = auth.status === "ready" ? auth.profile.role : null;
  const [artworks, setArtworks] = useState<Artwork[] | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [search, setSearch] = useState("");
  const [technique, setTechnique] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!role) return;
    return watchArtworks(getFirebaseClient().db, setArtworks, (e) => setError(toErrorCode(e)));
  }, [role]);

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return (artworks ?? []).filter((a) => {
      if (technique && a.technique !== technique) return false;
      if (status && a.status !== status) return false;
      if (!q) return true;
      const inks = a.inkColors.map((i) => `${i.name} ${i.pantone}`).join(" ");
      return normalize(`${a.code} ${a.name} ${a.description} ${inks}`).includes(q);
    });
  }, [artworks, search, technique, status]);

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">{t.subtitle}</p>
        </div>
        {can(role, "artworks.write") && (
          <Button asChild>
            <Link href={`/${lang}/artworks/new/`}>
              <Plus /> {t.new}
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <Input type="search" aria-label={t.search} placeholder={t.search} className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label={t.technique} value={technique} onChange={(e) => setTechnique(e.target.value)}>
          <NativeSelectOption value="">{t.allTechniques}</NativeSelectOption>
          {PRINT_TECHNIQUES.map((x) => (
            <NativeSelectOption key={x} value={x}>{t.techniques[x]}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t.status} value={status} onChange={(e) => setStatus(e.target.value)}>
          <NativeSelectOption value="">{t.allStatuses}</NativeSelectOption>
          {ARTWORK_STATUS.map((x) => (
            <NativeSelectOption key={x} value={x}>{t.statuses[x]}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}

      {artworks === null && !error ? (
        <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm" data-testid="artworks-empty">
          {(artworks ?? []).length === 0 ? t.empty : t.emptyFiltered}
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">{t.count.replace("{n}", String(filtered.length))}</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((a) => (
              <Link key={a.code} href={`/${lang}/artworks/view/?code=${encodeURIComponent(a.code)}`} data-testid={`artwork-${a.code}`}>
                <Card className="hover:border-foreground/30 h-full gap-0 overflow-hidden py-0 transition-colors">
                  <div className="flex aspect-square items-center justify-center overflow-hidden p-3" style={CHECKERBOARD}>
                    {a.thumb ? (
                      <PngImage bytes={a.thumb} alt={a.name} className="max-h-full max-w-full object-contain" />
                    ) : (
                      <Palette className="text-muted-foreground size-10" aria-hidden />
                    )}
                  </div>
                  <div className="grid gap-1 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs">{a.code}</span>
                      {!a.ready ? (
                        <Badge variant="destructive">{t.incomplete}</Badge>
                      ) : (
                        a.status === "archived" && <Badge variant="outline">{t.statuses.archived}</Badge>
                      )}
                    </div>
                    <span className="truncate text-sm font-medium">{a.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {t.techniques[a.technique]}
                      {a.widthMm && a.heightMm && ` · ${formatMmAsCm(a.widthMm)} × ${formatMmAsCm(a.heightMm)} cm`}
                    </span>
                    {a.inkColors.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1" aria-label={t.inks}>
                        {a.inkColors.map((ink, i) => (
                          <span key={i} title={ink.name} className="size-3.5 rounded-full border" style={{ backgroundColor: ink.hex ?? "transparent" }} />
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
