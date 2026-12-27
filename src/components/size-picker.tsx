"use client";

/** Elegir sistema de tallas y tallas (mismo comportamiento que en Prendas). */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SIZE_SYSTEMS, sizesForSystem, sortSizes, type SizeSystem } from "@/lib/domain/sizes";

export const DEFAULT_SIZES: Record<SizeSystem, string[]> = {
  letter: ["S", "M", "L", "XL"],
  numeric: ["28", "30", "32", "34", "36"],
  one_size: ["OS"],
};

export function SizePicker({
  idPrefix, system, sizes, onChange, t,
}: {
  idPrefix: string;
  system: SizeSystem;
  sizes: string[];
  onChange: (system: SizeSystem, sizes: string[]) => void;
  t: { sizes: string; sizeSystem: string; sizeSystemHint: string; sizeSystems: Record<SizeSystem, string> };
}) {
  return (
    <fieldset className="grid gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">{t.sizes}</legend>
      <div className="grid content-start gap-2">
        <Label htmlFor={`${idPrefix}-size-system`}>{t.sizeSystem}</Label>
        <NativeSelect
          id={`${idPrefix}-size-system`} value={system}
          onChange={(e) => { const next = e.target.value as SizeSystem; onChange(next, DEFAULT_SIZES[next]); }}
        >
          {SIZE_SYSTEMS.map((s) => (
            <NativeSelectOption key={s} value={s}>{t.sizeSystems[s]}</NativeSelectOption>
          ))}
        </NativeSelect>
        <p className="text-muted-foreground text-xs">{t.sizeSystemHint}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.sizes} data-testid="size-chips">
        {sizesForSystem(system).map((size) => {
          const on = sizes.includes(size);
          return (
            <Button
              key={size} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} className="min-w-11"
              onClick={() => onChange(system, on ? sizes.filter((s) => s !== size) : sortSizes(system, [...sizes, size]))}
            >
              {size}
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}
