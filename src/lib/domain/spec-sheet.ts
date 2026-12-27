/**
 * Ficha técnica (spec sheet / tech pack). Decisión de TRCO: UNA FICHA POR COLOR.
 * ID de la ficha = SKU del color (garmentVariants/{sku}).
 *
 * Todo lo de la ficha va en un solo documento (medidas, estampados, notas del dibujo,
 * etiquetas). Los dibujos técnicos (frente/espalda) son imágenes aparte en specSketches,
 * que NUNCA se modifican: así una versión aprobada siempre apunta al dibujo exacto.
 */
import { z } from "zod";

import { MAX_MEASUREMENT_MM } from "./measurements";
import { pointListSchema } from "./points";
import { hexColor, millimeters, PRINT_TECHNIQUES } from "./schemas";
import { GARMENT_CATEGORIES, isValidSizeRun, SIZE_SYSTEMS } from "./sizes";

export const SPEC_STATUS = ["draft", "in_review", "approved"] as const;
export type SpecStatus = (typeof SPEC_STATUS)[number];

export const SKETCH_VIEWS = ["front", "back"] as const;
export type SketchView = (typeof SKETCH_VIEWS)[number];

export const PLACEMENT_LOCATIONS = [
  "front_center",
  "front_left_chest",
  "front_right_chest",
  "back_center",
  "back_neck",
  "left_sleeve",
  "right_sleeve",
  "hood",
  "leg_left",
  "leg_right",
  "inside_label",
  "other",
] as const;
export type PlacementLocation = (typeof PLACEMENT_LOCATIONS)[number];

export const MAX_PLACEMENTS = 20;
export const MAX_CALLOUTS = 40;

const text = (max: number) => z.string().trim().max(max).default("");

export const placementSchema = z.object({
  id: z.string().min(1).max(40),
  artworkCode: z.string().min(1).max(30),
  artworkName: text(120),
  location: z.enum(PLACEMENT_LOCATIONS),
  customLocation: text(120),
  widthMm: millimeters.nullable().default(null),
  heightMm: millimeters.nullable().default(null),
  /** Referencia de posición: "debajo de la costura del cuello" + distancia. */
  fromText: text(120),
  distanceMm: z.number().int().min(0).max(MAX_MEASUREMENT_MM).nullable().default(null),
  technique: z.enum(PRINT_TECHNIQUES),
  inks: z
    .array(z.object({ name: z.string().trim().min(1).max(60), hex: hexColor.nullable().default(null), pantone: text(30) }))
    .max(16)
    .default([]),
  notes: text(1000),
});
export type Placement = z.infer<typeof placementSchema>;

/** Nota sobre el dibujo técnico (costuras, ribetes…). x, y de 0 a 1000 (proporción de la imagen). */
export const calloutSchema = z.object({
  id: z.string().min(1).max(40),
  view: z.enum(SKETCH_VIEWS),
  x: z.number().int().min(0).max(1000),
  y: z.number().int().min(0).max(1000),
  text: z.string().trim().min(1).max(200),
});
export type Callout = z.infer<typeof calloutSchema>;

export const specSheetSchema = z
  .object({
    sku: z.string().min(1).max(60),
    garmentCode: z.string().min(1).max(30),
    styleName: z.string().trim().min(1).max(120),
    colorName: text(60),
    colorHex: hexColor.nullable().default(null),
    category: z.enum(GARMENT_CATEGORIES),
    sizeSystem: z.enum(SIZE_SYSTEMS),
    sizes: z.array(z.string()).min(1).max(25),
    season: text(60),
    material: text(300),
    weightGsm: z.number().int().positive().max(2000).nullable().default(null),
    fit: text(120),
    construction: text(2000),
    trims: text(1000),
    status: z.enum(SPEC_STATUS).default("draft"),
    templateId: text(60),
    points: pointListSchema,
    placements: z.array(placementSchema).max(MAX_PLACEMENTS).default([]),
    callouts: z.array(calloutSchema).max(MAX_CALLOUTS).default([]),
    sketchFront: text(60),
    sketchBack: text(60),
    neckLabel: text(500),
    neckLabelArtwork: text(30),
    careLabel: text(1000),
    careLabelArtwork: text(30),
    packaging: text(1000),
    notes: text(5000),
  })
  .refine((v) => isValidSizeRun(v.sizeSystem, v.sizes), { message: "Tallas inválidas / Invalid sizes", path: ["sizes"] });
export type SpecSheetData = z.infer<typeof specSheetSchema>;

/** Paleta de la ficha: color de la prenda + tintas de todos los estampados (sin repetir). */
export function sheetPalette(sheet: Pick<SpecSheetData, "colorName" | "colorHex" | "placements">) {
  const out: { name: string; hex: string | null; pantone: string; source: string }[] = [];
  const seen = new Set<string>();
  const push = (name: string, hex: string | null, pantone: string, source: string) => {
    const key = (hex ?? name).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name, hex, pantone, source });
  };
  if (sheet.colorName) push(sheet.colorName, sheet.colorHex, "", "garment");
  for (const p of sheet.placements) for (const ink of p.inks) push(ink.name, ink.hex, ink.pantone, p.artworkCode);
  return out;
}

/** Qué tan completa está una ficha (para mostrar avance y avisar antes de aprobar). */
export function sheetCompleteness(sheet: Pick<SpecSheetData, "points" | "sizes" | "sketchFront" | "placements">) {
  const totalCells = sheet.points.length * sheet.sizes.length;
  const filled = sheet.points.reduce((n, p) => n + sheet.sizes.filter((s) => p.values[s] !== undefined).length, 0);
  return {
    measurements: totalCells === 0 ? 0 : Math.round((filled / totalCells) * 100),
    missingCells: totalCells - filled,
    hasPoints: sheet.points.length > 0,
    hasSketch: sheet.sketchFront !== "",
    hasPlacements: sheet.placements.length > 0,
  };
}

// ---------- Producción y control de calidad (Fase 10) ----------

export const productionNoteSchema = z.object({
  version: z.number().int().min(0).max(9999),
  factory: text(120),
  date: z.iso.date(),
  quantities: z.record(z.string(), z.number().int().min(0).max(1_000_000)).default({}),
  notes: text(5000),
});

export const QC_RESULTS = ["passed", "failed"] as const;
export const qualityCheckSchema = z.object({
  version: z.number().int().min(0).max(9999),
  date: z.iso.date(),
  inspector: text(120),
  size: z.string().min(1).max(10),
  /** Medida real por punto (código → mm). */
  measured: z.record(z.string(), z.number().int().positive().max(MAX_MEASUREMENT_MM)).default({}),
  result: z.enum(QC_RESULTS),
  defects: text(2000),
  notes: text(5000),
});
