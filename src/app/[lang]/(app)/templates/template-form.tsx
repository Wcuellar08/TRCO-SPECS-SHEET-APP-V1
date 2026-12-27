"use client";

/** Formulario de plantilla: crear (sin `initial.id`) o editar. */
import { LoaderCircle, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import { PointsEditor, problemText } from "@/components/points-editor";
import { DEFAULT_SIZES, SizePicker } from "@/components/size-picker";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/config";
import { suggestedPoints } from "@/lib/domain/pom-library";
import { pointsToRows, rowsToPoints, type PointRow, type RowProblem } from "@/lib/domain/points";
import { TEMPLATE_STATUS } from "@/lib/domain/schemas";
import { defaultSizeSystemFor, GARMENT_CATEGORIES, type GarmentCategory, type SizeSystem } from "@/lib/domain/sizes";
import { ERROR_MESSAGES } from "@/lib/errors";
import type { Template, TemplateInput, TemplateStatus } from "@/lib/templates";

import { toErrorCode, type TemplateTexts } from "./shared";

export function TemplateForm({
  lang, t, initial, onSubmit, onCancel, submitLabel,
}: {
  lang: Locale;
  t: TemplateTexts;
  initial?: Partial<Template>;
  onSubmit: (input: TemplateInput) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const tt = t.templates;
  const startCategory = initial?.category ?? "tshirt";
  const [category, setCategory] = useState<GarmentCategory>(startCategory);
  const [system, setSystem] = useState<SizeSystem>(initial?.sizeSystem ?? defaultSizeSystemFor(startCategory));
  const [sizes, setSizes] = useState<string[]>(initial?.sizes ?? DEFAULT_SIZES[defaultSizeSystemFor(startCategory)]);
  const [rows, setRows] = useState<PointRow[]>(() =>
    pointsToRows(initial?.points ?? (initial ? [] : suggestedPoints(startCategory))),
  );
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<RowProblem | null>(null);
  const [error, setError] = useState<string | null>(null);

  function chooseCategory(next: GarmentCategory) {
    setCategory(next);
    const nextSystem = defaultSizeSystemFor(next);
    if (nextSystem !== system) {
      setSystem(nextSystem);
      setSizes(DEFAULT_SIZES[nextSystem]);
    }
    // Si todavía no se escribió nada, cambiar a los puntos sugeridos del nuevo tipo.
    const untouched = rows.every((r) => Object.values(r.values).every((v) => !v.trim()));
    if (untouched && !initial?.points) setRows(pointsToRows(suggestedPoints(next)));
  }

  function loadSuggested() {
    const suggestions = suggestedPoints(category);
    if (suggestions.length === 0) return window.alert(tt.suggestNone);
    if (rows.length > 0 && !window.confirm(tt.suggestConfirm)) return;
    setRows(pointsToRows(suggestions));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    const converted = rowsToPoints(rows, sizes);
    if (!converted.ok) {
      setProblem(converted.problem);
      setError(problemText(converted.problem, rows, t.points));
      return;
    }
    setProblem(null);
    setPending(true);
    try {
      await onSubmit({
        name: String(data.get("name") ?? ""),
        category,
        sizeSystem: system,
        sizes,
        status: String(data.get("status") ?? "active") as TemplateStatus,
        notes: String(data.get("notes") ?? ""),
        points: converted.points,
      });
    } catch (err) {
      setError(ERROR_MESSAGES[toErrorCode(err)][lang]);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      {error && (
        <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid content-start gap-2 sm:col-span-1">
          <Label htmlFor="t-name">{tt.name}</Label>
          <Input id="t-name" name="name" defaultValue={initial?.name} placeholder={tt.namePlaceholder} required maxLength={120} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="t-category">{tt.category}</Label>
          <NativeSelect id="t-category" className="w-full" value={category} onChange={(e) => chooseCategory(e.target.value as GarmentCategory)}>
            {GARMENT_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>{t.garments.categories[c]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="t-status">{tt.status}</Label>
          <NativeSelect id="t-status" name="status" defaultValue={initial?.status ?? "active"}>
            {TEMPLATE_STATUS.map((s) => (
              <NativeSelectOption key={s} value={s}>{tt.statuses[s]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      <SizePicker
        idPrefix="t" system={system} sizes={sizes} t={t.garments}
        onChange={(nextSystem, nextSizes) => { setSystem(nextSystem); setSizes(nextSizes); }}
      />
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">{tt.points}</h2>
          <Button type="button" variant="outline" size="sm" onClick={loadSuggested}>
            <Sparkles /> {tt.suggest}
          </Button>
        </div>
        <PointsEditor rows={rows} sizes={sizes} onChange={setRows} t={t.points} problem={problem} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="t-notes">{tt.notes}</Label>
        <Textarea id="t-notes" name="notes" defaultValue={initial?.notes} maxLength={2000} rows={2} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? tt.saving : submitLabel}
        </Button>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>{tt.cancel}</Button>}
      </div>
    </form>
  );
}
