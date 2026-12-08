"use client";

import { LoaderCircle, Plus, Search, Shirt } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { BytesImage } from "@/components/bytes-image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { GARMENT_STATUS } from "@/lib/domain/schemas";
import { GARMENT_CATEGORIES } from "@/lib/domain/sizes";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { watchAllVariants, watchGarments, type Garment, type Variant } from "@/lib/garments";

import { sizeRange, toErrorCode, type GarmentTexts } from "./shared";

function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function GarmentList({ lang, t }: { lang: Locale; t: GarmentTexts }) {
  const auth = useAuth();
  const role = auth.status === "ready" ? auth.profile.role : null;
  const [garments, setGarments] = useState<Garment[] | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [season, setSeason] = useState("");

  useEffect(() => {
    if (!role) return;
    const { db } = getFirebaseClient();
    const onError = (e: unknown) => setError(toErrorCode(e));
    const stopG = watchGarments(db, setGarments, onError);
    const stopV = watchAllVariants(db, setVariants, onError);
    return () => {
      stopG();
      stopV();
    };
  }, [role]);

  const colorsByGarment = useMemo(() => {
    const map = new Map<string, Variant[]>();
    for (const v of variants) map.set(v.garmentCode, [...(map.get(v.garmentCode) ?? []), v]);
    return map;
  }, [variants]);

  const seasons = useMemo(
    () => [...new Set((garments ?? []).map((g) => g.season).filter(Boolean))].sort(),
    [garments],
  );

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return (garments ?? []).filter((g) => {
      if (category && g.category !== category) return false;
      if (status && g.status !== status) return false;
      if (season && g.season !== season) return false;
      if (!q) return true;
      const colors = (colorsByGarment.get(g.code) ?? []).map((v) => `${v.colorName} ${v.sku}`).join(" ");
      return normalize(`${g.code} ${g.name} ${g.fabric} ${g.season} ${g.collection} ${g.supplier} ${colors}`).includes(q);
    });
  }, [garments, search, category, status, season, colorsByGarment]);

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">{t.subtitle}</p>
        </div>
        {can(role, "garments.write") && (
          <Button asChild>
            <Link href={`/${lang}/garments/new/`}>
              <Plus /> {t.new}
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <Input
            type="search"
            aria-label={t.search}
            placeholder={t.search}
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <NativeSelect aria-label={t.category} value={category} onChange={(e) => setCategory(e.target.value)}>
          <NativeSelectOption value="">{t.allCategories}</NativeSelectOption>
          {GARMENT_CATEGORIES.map((c) => (
            <NativeSelectOption key={c} value={c}>{t.categories[c]}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t.status} value={status} onChange={(e) => setStatus(e.target.value)}>
          <NativeSelectOption value="">{t.allStatuses}</NativeSelectOption>
          {GARMENT_STATUS.map((s) => (
            <NativeSelectOption key={s} value={s}>{t.statuses[s]}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t.season} value={season} onChange={(e) => setSeason(e.target.value)}>
          <NativeSelectOption value="">{t.allSeasons}</NativeSelectOption>
          {seasons.map((s) => (
            <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}

      {garments === null && !error ? (
        <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm" data-testid="garments-empty">
          {(garments ?? []).length === 0 ? t.empty : t.emptyFiltered}
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">{t.count.replace("{n}", String(filtered.length))}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((g) => {
              const colors = colorsByGarment.get(g.code) ?? [];
              return (
                <Link key={g.code} href={`/${lang}/garments/view/?code=${encodeURIComponent(g.code)}`} data-testid={`garment-${g.code}`}>
                  <Card className="hover:border-foreground/30 h-full gap-0 overflow-hidden py-0 transition-colors">
                    <div className="bg-muted flex aspect-[4/3] items-center justify-center overflow-hidden">
                      {g.coverThumb ? (
                        <BytesImage bytes={g.coverThumb} alt={g.name} className="size-full object-cover" />
                      ) : (
                        <Shirt className="text-muted-foreground size-10" aria-hidden />
                      )}
                    </div>
                    <div className="grid gap-1.5 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs">{g.code}</span>
                        <Badge variant={g.status === "active" ? "secondary" : "outline"}>{t.statuses[g.status]}</Badge>
                      </div>
                      <span className="font-medium">{g.name}</span>
                      <span className="text-muted-foreground text-xs">
                        {t.categories[g.category]} · {sizeRange(g.sizes)}
                        {g.season && ` · ${g.season}`}
                      </span>
                      {colors.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1" aria-label={t.colors}>
                          {colors.map((v) => (
                            <span
                              key={v.sku}
                              title={v.colorName}
                              className="size-4 rounded-full border"
                              style={{ backgroundColor: v.colorHex ?? "transparent" }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
