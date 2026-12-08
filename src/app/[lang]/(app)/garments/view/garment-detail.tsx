"use client";

import { ArrowLeft, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { deleteGarment, updateGarment, watchGarment, type Garment } from "@/lib/garments";

import { GarmentForm } from "../garment-form";
import { toErrorCode, type GarmentTexts } from "../shared";
import { VariantsSection } from "./variants-section";

export function GarmentDetail({ lang, t }: { lang: Locale; t: GarmentTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const code = (useSearchParams().get("code") ?? "").toUpperCase();
  const [garment, setGarment] = useState<Garment | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const ready = auth.status === "ready";
  useEffect(() => {
    if (!ready || !code) return;
    return watchGarment(getFirebaseClient().db, code, setGarment, (e) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] }));
  }, [ready, code, lang]);

  if (auth.status !== "ready") return null;
  const role = auth.profile.role;
  const actor = { uid: auth.user.uid, username: auth.profile.username };
  const canWrite = can(role, "garments.write");
  const canDelete = can(role, "records.delete");

  const back = (
    <Link href={`/${lang}/garments/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
      <ArrowLeft className="size-4" aria-hidden /> {t.back}
    </Link>
  );

  if (!code || garment === null) {
    return (
      <div className="grid gap-6">
        {back}
        <p className="text-muted-foreground">{t.notFound}</p>
      </div>
    );
  }
  if (garment === undefined) {
    return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  }

  async function onDelete() {
    if (!garment || !window.confirm(t.deleteConfirm.replace("{code}", garment.code))) return;
    try {
      await deleteGarment(getFirebaseClient().db, actor, garment.code);
      router.replace(`/${lang}/garments/`);
    } catch (e) {
      setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e) as ErrorCode][lang] });
    }
  }

  const facts: [string, string][] = [
    [t.category, t.categories[garment.category]],
    [t.sizeSystem, t.sizeSystems[garment.sizeSystem]],
    [t.sizes, garment.sizes.join(", ")],
    [t.season, garment.season],
    [t.collection, garment.collection],
    [t.fabric, garment.fabric],
    [t.weightGsm, garment.weightGsm ? String(garment.weightGsm) : ""],
    [t.supplier, garment.supplier],
  ];

  return (
    <div className="grid min-w-0 gap-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm" data-testid="garment-code">{garment.code}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{garment.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={garment.status === "active" ? "secondary" : "outline"} data-testid="garment-status">
            {t.statuses[garment.status]}
          </Badge>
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

      <Card>
        <CardHeader>
          <CardTitle>{t.details}</CardTitle>
        </CardHeader>
        <CardContent>
          {editing ? (
            <GarmentForm
              lang={lang}
              t={t}
              initial={garment}
              onSubmit={async (input) => {
                await updateGarment(getFirebaseClient().db, actor, garment.code, input);
                setEditing(false);
                setMessage({ kind: "ok", text: t.saved });
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div className="grid gap-4">
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {facts.filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {garment.description && <p className="text-sm whitespace-pre-line">{garment.description}</p>}
              {garment.updatedAt && (
                <p className="text-muted-foreground text-xs">
                  {t.lastUpdate
                    .replace("{who}", garment.updatedBy)
                    .replace("{when}", garment.updatedAt.toLocaleString(lang === "es" ? "es-GT" : "en-US"))}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <VariantsSection lang={lang} t={t} garment={garment} actor={actor} canWrite={canWrite} canDelete={canDelete} />
    </div>
  );
}
