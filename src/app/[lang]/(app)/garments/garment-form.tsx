"use client";

/** Formulario de prenda: crear (sin `initial`) o editar (con `initial`; el código no cambia). */
import { LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/config";
import { GARMENT_STATUS, type GarmentStatus } from "@/lib/domain/schemas";
import {
  defaultSizeSystemFor,
  GARMENT_CATEGORIES,
  SIZE_SYSTEMS,
  sizesForSystem,
  sortSizes,
  type GarmentCategory,
  type SizeSystem,
} from "@/lib/domain/sizes";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import type { Garment, GarmentInput } from "@/lib/garments";

import { toErrorCode, type GarmentTexts } from "./shared";

/** Tallas marcadas al elegir un sistema (se pueden cambiar). */
export const DEFAULT_SIZES: Record<SizeSystem, string[]> = {
  letter: ["S", "M", "L", "XL"],
  numeric: ["28", "30", "32", "34", "36"],
  one_size: ["OS"],
};

export function GarmentForm({
  lang, t, initial, onSubmit, onCancel,
}: {
  lang: Locale;
  t: GarmentTexts;
  initial?: Garment;
  onSubmit: (input: GarmentInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [category, setCategory] = useState<GarmentCategory>(initial?.category ?? "tshirt");
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>(initial?.sizeSystem ?? "letter");
  const [sizes, setSizes] = useState<string[]>(initial?.sizes ?? DEFAULT_SIZES.letter);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  function chooseCategory(next: GarmentCategory) {
    setCategory(next);
    const system = defaultSizeSystemFor(next);
    if (system !== sizeSystem) chooseSystem(system);
  }

  function chooseSystem(next: SizeSystem) {
    setSizeSystem(next);
    setSizes(DEFAULT_SIZES[next]);
  }

  function toggleSize(size: string) {
    setSizes((current) =>
      current.includes(size) ? current.filter((s) => s !== size) : sortSizes(sizeSystem, [...current, size]),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    const weight = field("weightGsm").trim();
    setPending(true);
    setError(null);
    try {
      await onSubmit({
        code: initial?.code ?? field("code"),
        name: field("name"),
        category,
        sizeSystem,
        sizes,
        season: field("season"),
        collection: field("collection"),
        description: field("description"),
        fabric: field("fabric"),
        weightGsm: weight ? Number(weight) : null,
        supplier: field("supplier"),
        status: field("status") as GarmentStatus,
      });
    } catch (err) {
      setError(toErrorCode(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-2">
          <Label htmlFor="g-code">{t.code}</Label>
          <Input
            id="g-code" name="code" defaultValue={initial?.code} disabled={!!initial} required maxLength={30}
            autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="font-mono uppercase"
          />
          {!initial && <p className="text-muted-foreground text-xs">{t.codeHint}</p>}
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-name">{t.name}</Label>
          <Input id="g-name" name="name" defaultValue={initial?.name} required maxLength={120} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-category">{t.category}</Label>
          <NativeSelect id="g-category" className="w-full" value={category} onChange={(e) => chooseCategory(e.target.value as GarmentCategory)}>
            {GARMENT_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>{t.categories[c]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-status">{t.status}</Label>
          <NativeSelect id="g-status" name="status" defaultValue={initial?.status ?? "draft"}>
            {GARMENT_STATUS.map((s) => (
              <NativeSelectOption key={s} value={s}>{t.statuses[s]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <fieldset className="grid gap-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">{t.sizes}</legend>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-size-system">{t.sizeSystem}</Label>
          <NativeSelect id="g-size-system" value={sizeSystem} onChange={(e) => chooseSystem(e.target.value as SizeSystem)}>
            {SIZE_SYSTEMS.map((s) => (
              <NativeSelectOption key={s} value={s}>{t.sizeSystems[s]}</NativeSelectOption>
            ))}
          </NativeSelect>
          <p className="text-muted-foreground text-xs">{t.sizeSystemHint}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.sizes} data-testid="size-chips">
          {sizesForSystem(sizeSystem).map((size) => {
            const on = sizes.includes(size);
            return (
              <Button
                key={size} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on}
                className="min-w-11" onClick={() => toggleSize(size)}
              >
                {size}
              </Button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-2">
          <Label htmlFor="g-season">{t.season}</Label>
          <Input id="g-season" name="season" defaultValue={initial?.season} maxLength={60} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-collection">{t.collection}</Label>
          <Input id="g-collection" name="collection" defaultValue={initial?.collection} maxLength={60} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-fabric">{t.fabric}</Label>
          <Input id="g-fabric" name="fabric" defaultValue={initial?.fabric} placeholder={t.fabricPlaceholder} maxLength={300} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="g-weight">{t.weightGsm}</Label>
          <Input id="g-weight" name="weightGsm" type="number" inputMode="numeric" min={1} max={2000} step={1} defaultValue={initial?.weightGsm ?? ""} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="g-supplier">{t.supplier}</Label>
          <Input id="g-supplier" name="supplier" defaultValue={initial?.supplier} maxLength={120} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="g-description">{t.description}</Label>
          <Textarea id="g-description" name="description" defaultValue={initial?.description} maxLength={2000} rows={3} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? t.saving : initial ? t.save : t.create}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>{t.cancel}</Button>
        )}
      </div>
    </form>
  );
}
