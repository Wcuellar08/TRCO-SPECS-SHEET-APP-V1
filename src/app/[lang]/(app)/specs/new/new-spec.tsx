"use client";

/** Crear ficha: elegir prenda → color (sin ficha) → plantilla. Con ?sku= ya viene el color elegido. */
import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { watchAllVariants, watchGarments, type Garment, type Variant } from "@/lib/garments";
import { createSheet, watchSheets, type SpecSheet } from "@/lib/specs";
import { watchTemplates, type Template } from "@/lib/templates";

import { toErrorCode, type SpecTexts } from "../shared";

export function NewSpec({ lang, t }: { lang: Locale; t: SpecTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const presetSku = (useSearchParams().get("sku") ?? "").toUpperCase();
  const allowed = auth.status === "ready" && can(auth.profile.role, "specSheets.write");
  const [garments, setGarments] = useState<Garment[] | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [sheets, setSheets] = useState<SpecSheet[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [garmentCode, setGarmentCode] = useState("");
  const [sku, setSku] = useState(presetSku);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ts = t.specs;

  useEffect(() => {
    if (auth.status === "ready" && !allowed) router.replace(`/${lang}/no-access/`);
  }, [auth.status, allowed, lang, router]);
  useEffect(() => {
    if (!allowed) return;
    const { db } = getFirebaseClient();
    const onError = (e: unknown) => setError(ERROR_MESSAGES[toErrorCode(e)][lang]);
    const stops = [watchGarments(db, setGarments, onError), watchAllVariants(db, setVariants, onError), watchSheets(db, setSheets, onError), watchTemplates(db, setTemplates, onError)];
    return () => stops.forEach((s) => s());
  }, [allowed, lang]);

  // Con ?sku=, elegir la prenda de ese color.
  const presetVariant = variants.find((v) => v.sku === presetSku);
  const effectiveGarment = garmentCode || presetVariant?.garmentCode || "";
  const garment = garments?.find((g) => g.code === effectiveGarment) ?? null;
  const taken = useMemo(() => new Set(sheets.map((s) => s.sku)), [sheets]);
  const freeColors = variants.filter((v) => v.garmentCode === effectiveGarment && !taken.has(v.sku));
  const variant = freeColors.find((v) => v.sku === sku) ?? freeColors[0] ?? null;
  const activeTemplates = templates.filter((x) => x.status === "active");
  const sorted = garment
    ? [...activeTemplates.filter((x) => x.category === garment.category), ...activeTemplates.filter((x) => x.category !== garment.category)]
    : activeTemplates;
  const chosenTemplateId = templateId ?? (garment ? sorted.find((x) => x.category === garment.category)?.id ?? "" : "");

  if (auth.status !== "ready" || !allowed) return null;
  if (garments === null) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  const actor = { uid: auth.user.uid, username: auth.profile.username };

  async function create() {
    if (!garment || !variant) return;
    setPending(true);
    setError(null);
    try {
      const tpl = templates.find((x) => x.id === chosenTemplateId) ?? null;
      const id = await createSheet(getFirebaseClient().db, actor, garment, variant, tpl);
      router.replace(`/${lang}/specs/view/?sku=${encodeURIComponent(id)}`);
    } catch (e) {
      setError(ERROR_MESSAGES[toErrorCode(e)][lang]);
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <Link href={`/${lang}/specs/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> {ts.back}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{ts.new}</h1>
      {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="s-garment">{ts.chooseGarment}</Label>
          <NativeSelect id="s-garment" className="w-full" value={effectiveGarment} onChange={(e) => { setGarmentCode(e.target.value); setSku(""); setTemplateId(null); }}>
            <NativeSelectOption value="">—</NativeSelectOption>
            {garments.map((g) => <NativeSelectOption key={g.code} value={g.code}>{g.code} · {g.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        {garment && (
          <div className="grid gap-2">
            <Label htmlFor="s-color">{ts.chooseColor}</Label>
            {freeColors.length === 0 ? (
              <p className="text-muted-foreground text-sm">{ts.noColors}</p>
            ) : (
              <NativeSelect id="s-color" className="w-full" value={variant?.sku ?? ""} onChange={(e) => setSku(e.target.value)}>
                {freeColors.map((v) => <NativeSelectOption key={v.sku} value={v.sku}>{v.colorName} · {v.sku}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </div>
        )}
        {garment && variant && (
          <div className="grid gap-2">
            <Label htmlFor="s-template">{ts.template}</Label>
            <NativeSelect id="s-template" className="w-full" value={chosenTemplateId} onChange={(e) => setTemplateId(e.target.value)}>
              <NativeSelectOption value="">{ts.noTemplate}</NativeSelectOption>
              {sorted.map((x) => (
                <NativeSelectOption key={x.id} value={x.id}>
                  {x.name} ({x.points.length}){x.category !== garment.category ? ` ${ts.otherCategory}` : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <p className="text-muted-foreground text-xs">{ts.templateHint}</p>
          </div>
        )}
      </div>
      <div>
        <Button onClick={create} disabled={!garment || !variant || pending}>
          {pending && <LoaderCircle className="animate-spin" />} {pending ? ts.creating : ts.create}
        </Button>
      </div>
    </div>
  );
}
