"use client";

/** Formulario de diseño: crear (con archivo PNG) o editar (sin `initial.file` editable). */
import { FileImage, LoaderCircle, Plus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { CHECKERBOARD, PngImage } from "@/components/png-image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/config";
import { readPngFile, type Artwork, type ArtworkInput, type InkColor } from "@/lib/artworks";
import { formatMmAsCm, parseCmToMm } from "@/lib/domain/measurements";
import { ARTWORK_STATUS, PRINT_TECHNIQUES, type ArtworkStatus, type PrintTechnique } from "@/lib/domain/schemas";
import { AppError, ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";

import { formatMb, toErrorCode, type ArtworkTexts } from "./shared";

type Picked = { file: File; bytes: Uint8Array; width: number; height: number };

function cmToMm(text: string): number | null {
  if (!text.trim()) return null;
  const r = parseCmToMm(text);
  if (!r.ok) throw new AppError("VALIDATION");
  return r.mm;
}

export function ArtworkForm({
  lang, t, initial, onSubmit, onCancel, progress,
}: {
  lang: Locale;
  t: ArtworkTexts;
  initial?: Artwork;
  onSubmit: (input: ArtworkInput, file: File | null) => Promise<void>;
  onCancel?: () => void;
  progress?: { done: number; total: number } | null;
}) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [inks, setInks] = useState<InkColor[]>(initial?.inkColors ?? []);
  const [width, setWidth] = useState(initial?.widthMm ? formatMmAsCm(initial.widthMm) : "");
  const [height, setHeight] = useState(initial?.heightMm ? formatMmAsCm(initial.heightMm) : "");
  const [heightTouched, setHeightTouched] = useState(!!initial?.heightMm);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ratio = picked ? picked.height / picked.width : initial ? initial.file.heightPx / initial.file.widthPx : null;

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    try {
      setPicked({ file, ...(await readPngFile(file)) });
    } catch (e) {
      setPicked(null);
      setError(toErrorCode(e));
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onWidth(text: string) {
    setWidth(text);
    if (heightTouched || !ratio) return;
    const r = parseCmToMm(text);
    setHeight(r.ok ? formatMmAsCm(Math.max(1, Math.round(r.mm * ratio))) : "");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    setError(null);
    if (!initial && !picked) {
      setError("PNG_INVALID");
      return;
    }
    setPending(true);
    try {
      await onSubmit(
        {
          code: initial?.code ?? field("code"),
          name: field("name"),
          description: field("description"),
          technique: field("technique") as PrintTechnique,
          status: field("status") as ArtworkStatus,
          inkColors: inks.filter((i) => i.name.trim()).map((i) => ({ name: i.name, hex: i.hex, pantone: i.pantone })),
          widthMm: cmToMm(width),
          heightMm: cmToMm(height),
          driveUrl: field("driveUrl").trim(),
        },
        picked?.file ?? null,
      );
    } catch (err) {
      setError(toErrorCode(err));
    } finally {
      setPending(false);
    }
  }

  const fieldCls = "grid content-start gap-2";
  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}

      {!initial && (
        <div className={fieldCls}>
          <Label>{t.file}</Label>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex size-32 items-center justify-center overflow-hidden rounded-md border p-2" style={CHECKERBOARD}>
              {picked ? (
                <PngImage bytes={picked.bytes} alt={picked.file.name} className="max-h-full max-w-full object-contain" />
              ) : (
                <FileImage className="text-muted-foreground size-8" aria-hidden />
              )}
            </div>
            <div className="grid gap-2">
              <input
                ref={fileRef} type="file" accept="image/png" className="hidden" data-testid="artwork-file"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                {t.fileChoose}
              </Button>
              {picked && (
                <p className="text-sm" data-testid="artwork-file-info">
                  {picked.file.name}
                  <br />
                  <span className="text-muted-foreground text-xs">
                    {t.fileInfo.replace("{w}", String(picked.width)).replace("{h}", String(picked.height)).replace("{mb}", formatMb(picked.bytes.length))}
                  </span>
                </p>
              )}
            </div>
          </div>
          <p className="text-muted-foreground text-xs">{t.fileHint}</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={fieldCls}>
          <Label htmlFor="a-code">{t.code}</Label>
          <Input
            id="a-code" name="code" defaultValue={initial?.code} disabled={!!initial} required maxLength={30}
            autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="font-mono uppercase"
          />
          {!initial && <p className="text-muted-foreground text-xs">{t.codeHint}</p>}
        </div>
        <div className={fieldCls}>
          <Label htmlFor="a-name">{t.name}</Label>
          <Input id="a-name" name="name" defaultValue={initial?.name} required maxLength={120} />
        </div>
        <div className={fieldCls}>
          <Label htmlFor="a-technique">{t.technique}</Label>
          <NativeSelect id="a-technique" name="technique" defaultValue={initial?.technique ?? "screen_print"}>
            {PRINT_TECHNIQUES.map((x) => (
              <NativeSelectOption key={x} value={x}>{t.techniques[x]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className={fieldCls}>
          <Label htmlFor="a-status">{t.status}</Label>
          <NativeSelect id="a-status" name="status" defaultValue={initial?.status ?? "active"}>
            {ARTWORK_STATUS.map((x) => (
              <NativeSelectOption key={x} value={x}>{t.statuses[x]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <fieldset className="grid gap-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">{t.printSize}</legend>
        <div className="flex flex-wrap items-end gap-3">
          <div className={fieldCls}>
            <Label htmlFor="a-width">{t.width}</Label>
            <Input id="a-width" inputMode="decimal" className="w-28" value={width} onChange={(e) => onWidth(e.target.value)} placeholder="28" />
          </div>
          <span className="text-muted-foreground pb-2">×</span>
          <div className={fieldCls}>
            <Label htmlFor="a-height">{t.height}</Label>
            <Input
              id="a-height" inputMode="decimal" className="w-28" value={height}
              onChange={(e) => { setHeightTouched(true); setHeight(e.target.value); }}
            />
          </div>
          <span className="text-muted-foreground pb-2 text-sm">cm</span>
        </div>
        <p className="text-muted-foreground text-xs">{t.sizeHint}</p>
      </fieldset>

      <fieldset className="grid gap-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">{t.inks}</legend>
        {inks.length === 0 && <p className="text-muted-foreground text-xs">{t.noInks}</p>}
        {inks.map((ink, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2" data-testid="ink-row">
            <div className="grid min-w-40 flex-1 gap-1">
              <Label htmlFor={`ink-name-${i}`} className="text-xs">{t.inkName}</Label>
              <Input
                id={`ink-name-${i}`} value={ink.name} maxLength={60}
                onChange={(e) => setInks(inks.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`ink-hex-${i}`} className="text-xs">{t.inkHex}</Label>
              <Input
                id={`ink-hex-${i}`} type="color" className="h-9 w-14 p-1" value={ink.hex ?? "#000000"}
                onChange={(e) => setInks(inks.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)))}
              />
            </div>
            <div className="grid w-36 gap-1">
              <Label htmlFor={`ink-pantone-${i}`} className="text-xs">{t.inkPantone}</Label>
              <Input
                id={`ink-pantone-${i}`} value={ink.pantone} maxLength={30} placeholder="186 C"
                onChange={(e) => setInks(inks.map((x, j) => (j === i ? { ...x, pantone: e.target.value } : x)))}
              />
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={t.removeInk} title={t.removeInk} onClick={() => setInks(inks.filter((_, j) => j !== i))}>
              <X />
            </Button>
          </div>
        ))}
        {inks.length < 16 && (
          <Button type="button" size="sm" variant="outline" className="w-fit" onClick={() => setInks([...inks, { name: "", hex: "#000000", pantone: "" }])}>
            <Plus /> {t.addInk}
          </Button>
        )}
      </fieldset>

      <div className={fieldCls}>
        <Label htmlFor="a-drive">{t.driveUrl}</Label>
        <Input
          id="a-drive" name="driveUrl" type="url" inputMode="url" defaultValue={initial?.driveUrl} maxLength={500}
          placeholder="https://drive.google.com/file/d/…" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        />
        <p className="text-muted-foreground text-xs">{t.driveHint}</p>
      </div>

      <div className={fieldCls}>
        <Label htmlFor="a-description">{t.description}</Label>
        <Textarea id="a-description" name="description" defaultValue={initial?.description} maxLength={2000} rows={3} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending
            ? progress
              ? t.uploading.replace("{done}", String(progress.done)).replace("{total}", String(progress.total))
              : t.saving
            : initial
              ? t.save
              : t.create}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>{t.cancel}</Button>
        )}
      </div>
    </form>
  );
}
