"use client";

import { FileText, LoaderCircle, Plus, Search } from "lucide-react";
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
import { sheetCompleteness, SPEC_STATUS } from "@/lib/domain/spec-sheet";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { watchSheets, type SpecSheet } from "@/lib/specs";

import { STATUS_BADGE, toErrorCode, type SpecTexts } from "./shared";

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function SpecList({ lang, t }: { lang: Locale; t: SpecTexts }) {
  const auth = useAuth();
  const role = auth.status === "ready" ? auth.profile.role : null;
  const [items, setItems] = useState<SpecSheet[] | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const ts = t.specs;

  useEffect(() => {
    if (!role) return;
    return watchSheets(getFirebaseClient().db, setItems, (e) => setError(toErrorCode(e)));
  }, [role]);

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return (items ?? []).filter(
      (x) => (!status || x.status === status) && (!q || normalize(`${x.sku} ${x.styleName} ${x.colorName} ${x.season}`).includes(q)),
    );
  }, [items, search, status]);

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{ts.title}</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">{ts.subtitle}</p>
        </div>
        {can(role, "specSheets.write") && (
          <Button asChild><Link href={`/${lang}/specs/new/`}><Plus /> {ts.new}</Link></Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <Input type="search" aria-label={ts.search} placeholder={ts.search} className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label={ts.allStatuses} value={status} onChange={(e) => setStatus(e.target.value)}>
          <NativeSelectOption value="">{ts.allStatuses}</NativeSelectOption>
          {SPEC_STATUS.map((s) => <NativeSelectOption key={s} value={s}>{ts.statuses[s]}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription></Alert>}
      {items === null && !error ? (
        <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm" data-testid="specs-empty">{(items ?? []).length === 0 ? ts.empty : ts.emptyFiltered}</p>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">{ts.count.replace("{n}", String(filtered.length))}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((x) => {
              const c = sheetCompleteness(x);
              return (
                <Link key={x.sku} href={`/${lang}/specs/view/?sku=${encodeURIComponent(x.sku)}`} data-testid={`spec-${x.sku}`}>
                  <Card className="hover:border-foreground/30 h-full gap-2 p-4 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <FileText className="text-muted-foreground size-5" aria-hidden />
                      <Badge variant={STATUS_BADGE[x.status]}>{ts.statuses[x.status]}</Badge>
                    </div>
                    <span className="font-mono text-xs">{x.sku}</span>
                    <span className="flex items-center gap-2 font-medium">
                      <span className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: x.colorHex ?? "transparent" }} aria-hidden />
                      {x.styleName} · {x.colorName}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {x.approvedVersion ? ts.version.replace("{n}", String(x.approvedVersion)) : ts.noVersion} · {ts.progress.replace("{p}", String(c.measurements))}
                    </span>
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
