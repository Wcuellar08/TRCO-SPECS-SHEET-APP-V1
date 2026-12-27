"use client";

import { LoaderCircle, Plus, Ruler, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { GARMENT_CATEGORIES } from "@/lib/domain/sizes";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { watchTemplates, type Template } from "@/lib/templates";

import { sizeRange } from "../garments/shared";
import { toErrorCode, type TemplateTexts } from "./shared";

export function TemplateList({ lang, t }: { lang: Locale; t: TemplateTexts }) {
  const auth = useAuth();
  const role = auth.status === "ready" ? auth.profile.role : null;
  const [items, setItems] = useState<Template[] | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const tt = t.templates;

  useEffect(() => {
    if (!role) return;
    return watchTemplates(getFirebaseClient().db, setItems, (e) => setError(toErrorCode(e)));
  }, [role]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter((x) => (!category || x.category === category) && (!q || x.name.toLowerCase().includes(q)));
  }, [items, search, category]);

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tt.title}</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">{tt.subtitle}</p>
        </div>
        {can(role, "templates.write") && (
          <Button asChild>
            <Link href={`/${lang}/templates/new/`}><Plus /> {tt.new}</Link>
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <Input type="search" aria-label={tt.search} placeholder={tt.search} className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label={tt.category} value={category} onChange={(e) => setCategory(e.target.value)}>
          <NativeSelectOption value="">{t.garments.allCategories}</NativeSelectOption>
          {GARMENT_CATEGORIES.map((c) => (
            <NativeSelectOption key={c} value={c}>{t.garments.categories[c]}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {error && (
        <Alert variant="destructive" role="alert"><AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription></Alert>
      )}
      {items === null && !error ? (
        <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm" data-testid="templates-empty">
          {(items ?? []).length === 0 ? tt.empty : tt.emptyFiltered}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((x) => (
            <Link key={x.id} href={`/${lang}/templates/view/?id=${encodeURIComponent(x.id)}`} data-testid="template-card">
              <Card className="hover:border-foreground/30 h-full gap-2 p-4 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <Ruler className="text-muted-foreground size-5" aria-hidden />
                  <Badge variant={x.status === "active" ? "secondary" : "outline"}>{tt.statuses[x.status]}</Badge>
                </div>
                <span className="font-medium">{x.name}</span>
                <span className="text-muted-foreground text-xs">
                  {t.garments.categories[x.category]} · {sizeRange(x.sizes)} · {tt.pointsCount.replace("{n}", String(x.points.length))}
                </span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
