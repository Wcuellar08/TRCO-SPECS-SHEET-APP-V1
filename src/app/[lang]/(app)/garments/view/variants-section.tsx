"use client";

/** Colores (variantes) de una prenda y sus fotos. */
import { FileText, ImagePlus, LoaderCircle, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { BytesImage, BytesImageLink } from "@/components/bytes-image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Locale } from "@/i18n/config";
import { GARMENT_STATUS, VARIANT_IMAGE_VIEWS, type GarmentStatus, type VariantImageView } from "@/lib/domain/schemas";
import { suggestSku } from "@/lib/domain/sku";
import { AppError, ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import {
  addPhoto,
  createVariant,
  deletePhoto,
  deleteVariant,
  setCover,
  updateVariant,
  watchPhotos,
  watchVariants,
  type Actor,
  type Garment,
  type Photo,
  type Variant,
} from "@/lib/garments";
import { ACCEPTED_IMAGE_TYPES, compressPhoto, MAX_INPUT_BYTES } from "@/lib/images";

import { toErrorCode, type GarmentTexts } from "../shared";

type Props = { lang: Locale; t: GarmentTexts; garment: Garment; actor: Actor; canWrite: boolean; canDelete: boolean };
type Notify = (kind: "ok" | "error", text: string) => void;

export function VariantsSection({ lang, t, garment, actor, canWrite, canDelete }: Props) {
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const notify: Notify = (kind, text) => setMessage({ kind, text });
  const fail = (e: unknown) => notify("error", ERROR_MESSAGES[toErrorCode(e)][lang]);

  useEffect(() => {
    const { db } = getFirebaseClient();
    const onError = (e: unknown) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] });
    const stopV = watchVariants(db, garment.code, setVariants, onError);
    const stopP = watchPhotos(db, garment.code, setPhotos, onError);
    return () => {
      stopV();
      stopP();
    };
  }, [garment.code, lang]);

  const photosBySku = useMemo(() => {
    const map = new Map<string, Photo[]>();
    const order = (v: VariantImageView) => VARIANT_IMAGE_VIEWS.indexOf(v);
    for (const p of photos) map.set(p.sku, [...(map.get(p.sku) ?? []), p]);
    for (const list of map.values()) list.sort((a, b) => order(a.view) - order(b.view));
    return map;
  }, [photos]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{t.variants.title}</CardTitle>
          <CardDescription className="mt-1">{t.variants.subtitle}</CardDescription>
        </div>
        {canWrite && !adding && (
          <Button size="sm" onClick={() => { setAdding(true); setMessage(null); }}>
            <Plus /> {t.variants.add}
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        {message && (
          <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}
        {adding && (
          <VariantForm
            lang={lang} t={t} garment={garment}
            onCancel={() => setAdding(false)}
            onSubmit={async (input) => {
              await createVariant(getFirebaseClient().db, actor, { ...input, garmentCode: garment.code });
              setAdding(false);
              notify("ok", t.variants.added);
            }}
          />
        )}
        {variants === null ? (
          <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
        ) : variants.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.variants.empty}</p>
        ) : (
          variants.map((v) => (
            <VariantCard
              key={v.sku} lang={lang} t={t} garment={garment} variant={v} actor={actor}
              photos={photosBySku.get(v.sku) ?? []} canWrite={canWrite} canDelete={canDelete}
              notify={notify} fail={fail}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}

type VariantFields = { sku: string; colorName: string; colorHex: string | null; pantone: string; status: GarmentStatus };

function VariantForm({
  lang, t, garment, initial, onSubmit, onCancel,
}: {
  lang: Locale; t: GarmentTexts; garment: Garment; initial?: Variant;
  onSubmit: (input: VariantFields) => Promise<void>; onCancel: () => void;
}) {
  const [colorName, setColorName] = useState(initial?.colorName ?? "");
  const [sku, setSku] = useState(initial?.sku ?? "");
  const [skuTouched, setSkuTouched] = useState(!!initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownSku = skuTouched ? sku : suggestSku(garment.code, colorName);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await onSubmit({
        sku: initial?.sku ?? shownSku,
        colorName,
        colorHex: String(data.get("colorHex") ?? "") || null,
        pantone: String(data.get("pantone") ?? ""),
        status: String(data.get("status")) as GarmentStatus,
      });
    } catch (e) {
      setError(ERROR_MESSAGES[toErrorCode(e)][lang]);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-muted/40 grid gap-4 rounded-lg border p-4" noValidate data-testid="variant-form">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="grid content-start gap-2">
          <Label htmlFor="v-name">{t.variants.colorName}</Label>
          <Input id="v-name" value={colorName} onChange={(e) => setColorName(e.target.value)} required maxLength={60} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="v-hex">{t.variants.colorHex}</Label>
          <Input id="v-hex" name="colorHex" type="color" defaultValue={initial?.colorHex ?? "#000000"} className="h-9 w-16 p-1" />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="v-sku">{t.variants.sku}</Label>
          <Input
            id="v-sku" value={shownSku} disabled={!!initial} maxLength={30} className="font-mono uppercase"
            autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            onChange={(e) => { setSkuTouched(true); setSku(e.target.value.toUpperCase()); }}
          />
          {!initial && <p className="text-muted-foreground text-xs">{t.variants.skuHint}</p>}
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="v-status">{t.status}</Label>
          <NativeSelect id="v-status" name="status" defaultValue={initial?.status ?? "active"}>
            {GARMENT_STATUS.map((s) => (
              <NativeSelectOption key={s} value={s}>{t.statuses[s]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="v-pantone">{t.variants.pantone}</Label>
          <Input id="v-pantone" name="pantone" defaultValue={initial?.pantone} maxLength={30} placeholder="19-4007 TCX" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? t.variants.adding : initial ? t.variants.save : t.variants.add}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>{t.cancel}</Button>
      </div>
    </form>
  );
}

function VariantCard({
  lang, t, garment, variant, actor, photos, canWrite, canDelete, notify, fail,
}: {
  lang: Locale; t: GarmentTexts; garment: Garment; variant: Variant; actor: Actor; photos: Photo[];
  canWrite: boolean; canDelete: boolean; notify: Notify; fail: (e: unknown) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [view, setView] = useState<VariantImageView>("front");
  const fileRef = useRef<HTMLInputElement>(null);
  const { db } = getFirebaseClient();

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type) || file.size > MAX_INPUT_BYTES) {
      notify("error", ERROR_MESSAGES.IMAGE_INVALID[lang]);
      return;
    }
    setUploading(true);
    try {
      let photo;
      try {
        photo = await compressPhoto(file);
      } catch {
        throw new AppError("IMAGE_INVALID");
      }
      await addPhoto(db, actor, { garmentCode: garment.code, sku: variant.sku, view }, photo, !garment.coverThumb);
      notify("ok", t.photos.added);
    } catch (e) {
      fail(e);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (editing) {
    return (
      <VariantForm
        lang={lang} t={t} garment={garment} initial={variant}
        onCancel={() => setEditing(false)}
        onSubmit={async (input) => {
          await updateVariant(db, actor, variant, input);
          setEditing(false);
          notify("ok", t.saved);
        }}
      />
    );
  }

  return (
    <div className="grid gap-3 rounded-lg border p-4" data-testid={`variant-${variant.sku}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="size-8 shrink-0 rounded-full border" style={{ backgroundColor: variant.colorHex ?? "transparent" }} aria-hidden />
          <div>
            <p className="font-medium">{variant.colorName}</p>
            <p className="text-muted-foreground font-mono text-xs">
              {variant.sku}
              {variant.pantone && ` · Pantone ${variant.pantone}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={variant.status === "active" ? "secondary" : "outline"}>{t.statuses[variant.status]}</Badge>
          <Button size="sm" variant="outline" asChild>
            <Link href={`/${lang}/specs/view/?sku=${encodeURIComponent(variant.sku)}`} data-testid={`spec-link-${variant.sku}`}>
              <FileText /> {t.variants.specSheet}
            </Link>
          </Button>
          {canWrite && (
            <Button size="icon" variant="ghost" className="size-8" onClick={() => setEditing(true)} aria-label={t.variants.edit} title={t.variants.edit}>
              <Pencil />
            </Button>
          )}
          {canDelete && (
            <Button
              size="icon" variant="ghost" className="size-8" aria-label={t.variants.delete} title={t.variants.delete}
              onClick={async () => {
                if (!window.confirm(t.variants.deleteConfirm.replace("{sku}", variant.sku))) return;
                try {
                  await deleteVariant(db, actor, variant.sku);
                } catch (e) {
                  fail(e);
                }
              }}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {photos.length === 0 && !canWrite && <p className="text-muted-foreground text-xs">{t.photos.empty}</p>}
        {photos.map((p) => (
          <figure key={p.id} className="grid w-28 gap-1" data-testid="photo">
            <BytesImageLink bytes={p.image} className="bg-muted block aspect-square overflow-hidden rounded-md border">
              <BytesImage bytes={p.thumb} alt={`${variant.colorName} – ${t.photos.views[p.view]}`} className="size-full object-cover" />
            </BytesImageLink>
            <figcaption className="flex items-center justify-between text-xs">
              <span>{t.photos.views[p.view]}</span>
              <span className="flex">
                {canWrite && (
                  <button
                    type="button" className="text-muted-foreground hover:text-foreground p-1" title={t.photos.setCover} aria-label={t.photos.setCover}
                    onClick={async () => {
                      try {
                        await setCover(db, actor, garment.code, p.thumb);
                        notify("ok", t.photos.cover);
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    <Star className="size-3.5" />
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button" className="text-muted-foreground hover:text-destructive p-1" title={t.photos.delete} aria-label={t.photos.delete}
                    onClick={async () => {
                      if (!window.confirm(t.photos.deleteConfirm)) return;
                      try {
                        await deletePhoto(db, actor, p.id);
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>

      {canWrite && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor={`view-${variant.sku}`} className="text-xs">{t.photos.view}</Label>
            <NativeSelect id={`view-${variant.sku}`} size="sm" value={view} onChange={(e) => setView(e.target.value as VariantImageView)}>
              {VARIANT_IMAGE_VIEWS.map((v) => (
                <NativeSelectOption key={v} value={v}>{t.photos.views[v]}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <input
            ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden"
            data-testid={`photo-input-${variant.sku}`} onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <LoaderCircle className="animate-spin" /> : <ImagePlus />}
            {uploading ? t.photos.uploading : t.photos.add}
          </Button>
          <p className="text-muted-foreground w-full text-xs">{t.photos.hint}</p>
        </div>
      )}
    </div>
  );
}
