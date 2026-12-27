/**
 * Esquemas de datos de Cloud Firestore (validación con Zod).
 *
 * Cada esquema describe los campos que el usuario puede escribir en un documento.
 * Los mismos esquemas se usarán en los formularios (navegador) y en el servidor
 * antes de guardar, para que ninguna información inválida llegue a la base de datos.
 *
 * Los campos de auditoría (createdAt, createdBy, updatedAt, updatedBy) los pone
 * siempre el servidor; ver `AuditFields`.
 *
 * Límites (.max) en todos los arreglos: Firestore funciona mejor con documentos
 * pequeños, y lo que puede crecer sin límite va en subcolecciones (ver DATABASE.md).
 */
import { z } from "zod";

import { MAX_MEASUREMENT_MM } from "./measurements";
import { pointListSchema } from "./points";
import { GARMENT_CATEGORIES, SIZE_SYSTEMS, isValidSizeRun } from "./sizes";

// ---------- Piezas comunes ----------

/** Texto en los dos idiomas. El español es obligatorio; el inglés es opcional. */
export const bilingualText = z.object({
  es: z.string().trim().min(1).max(500),
  en: z.string().trim().max(500).default(""),
});

/** Código interno: mayúsculas, números y guiones. Ej.: "HD-001". */
export const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9-]{1,29}$/, "Código inválido / Invalid code");

/** Medida en milímetros enteros (ver measurements.ts). */
export const millimeters = z.number().int().positive().max(MAX_MEASUREMENT_MM);
/** Tolerancia: puede ser 0, máximo 10 cm. */
export const toleranceMm = z.number().int().min(0).max(100);

export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

/** Ruta de un archivo en Firebase Storage (nunca una URL pública). */
export const storagePath = z.string().min(1).max(500).regex(/^[a-zA-Z0-9/_.-]+$/);

export const storedFile = z.object({
  path: storagePath,
  thumbnailPath: storagePath.optional(),
  contentType: z.enum(["image/png", "image/jpeg", "application/pdf"]),
  sizeBytes: z.number().int().positive(),
  widthPx: z.number().int().positive().optional(),
  heightPx: z.number().int().positive().optional(),
  originalName: z.string().max(200),
});

const sizeRun = z
  .object({
    sizeSystem: z.enum(SIZE_SYSTEMS),
    sizes: z.array(z.string()).min(1).max(25),
  })
  .refine((v) => isValidSizeRun(v.sizeSystem, v.sizes), {
    message: "Tallas inválidas o desordenadas / Invalid or unordered sizes",
    path: ["sizes"],
  });

// ---------- users ----------

export const ROLES = ["admin", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const userSchema = z.object({
  username: z.string().regex(/^[a-z0-9][a-z0-9._]{1,29}$/),
  displayName: z.string().trim().min(1).max(100),
  role: z.enum(ROLES),
  active: z.boolean(),
  locale: z.enum(["es", "en"]).default("es"),
});

// ---------- garments ----------
// ID del documento = código (único y no cambia). Ver firestore.rules (validGarment).

export const GARMENT_STATUS = ["draft", "active", "discontinued"] as const;
export type GarmentStatus = (typeof GARMENT_STATUS)[number];

export const garmentSchema = z
  .object({
    code,
    name: z.string().trim().min(1).max(120),
    category: z.enum(GARMENT_CATEGORIES),
    season: z.string().trim().max(60).default(""),
    collection: z.string().trim().max(60).default(""),
    description: z.string().trim().max(2000).default(""),
    fabric: z.string().trim().max(300).default(""), // p. ej. "100% algodón peinado"
    weightGsm: z.number().int().positive().max(2000).nullable().default(null), // gramaje g/m²
    supplier: z.string().trim().max(120).default(""),
    status: z.enum(GARMENT_STATUS).default("draft"),
  })
  .and(sizeRun);

// ---------- garmentVariants (una por color) ----------
// ID del documento = SKU de la variante (único y no cambia). También es el ID de su ficha técnica.

export const VARIANT_IMAGE_VIEWS = ["front", "back", "side", "detail", "other"] as const;
export type VariantImageView = (typeof VARIANT_IMAGE_VIEWS)[number];

export const garmentVariantSchema = z.object({
  garmentCode: code,
  sku: code,
  colorName: z.string().trim().min(1).max(60),
  colorHex: hexColor.nullable().default(null),
  pantone: z.string().trim().max(30).default(""),
  status: z.enum(GARMENT_STATUS).default("active"),
});

// ---------- artworks (solo PNG) ----------
// ID del documento = código del diseño (único y no cambia).
// Original en Google Drive (enlace); en Firestore va una vista PNG de hasta 4000 px / 8 MB
// en pedazos de 900 KB en artworks/{código}/chunks (ver DATABASE.md).

export const PRINT_TECHNIQUES = ["screen_print", "dtf", "embroidery", "sublimation", "vinyl", "puff", "other"] as const;
export type PrintTechnique = (typeof PRINT_TECHNIQUES)[number];
export const ARTWORK_STATUS = ["active", "archived"] as const;
export type ArtworkStatus = (typeof ARTWORK_STATUS)[number];

export const inkColorSchema = z.object({
  name: z.string().trim().min(1).max(60),
  hex: hexColor.nullable().default(null),
  pantone: z.string().trim().max(30).default(""),
});

/** Enlace al PNG original en Google Drive (decisión de TRCO, 2026-12-27). */
export const driveUrl = z
  .string()
  .trim()
  .max(500)
  .regex(/^https:\/\/(drive|docs)\.google\.com\/\S*$/, "Enlace de Google Drive inválido / Invalid Google Drive link");

/** Datos que se pueden editar (el archivo no se reemplaza). */
export const artworkSchema = z.object({
  code,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(""),
  technique: z.enum(PRINT_TECHNIQUES),
  inkColors: z.array(inkColorSchema).max(16).default([]),
  widthMm: millimeters.nullable().default(null), // tamaño de impresión
  heightMm: millimeters.nullable().default(null),
  status: z.enum(ARTWORK_STATUS).default("active"),
  driveUrl: z.union([driveUrl, z.literal("")]).default(""),
});

/** Datos del archivo (los pone la app al subirlo; no cambian). */
export const artworkFileSchema = z.object({
  // PNG original (el que está en Google Drive)
  originalName: z.string().min(1).max(200),
  sizeBytes: z.number().int().positive(),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  // Vista guardada en la app
  storedBytes: z.number().int().positive().max(8 * 1024 * 1024),
  storedWidthPx: z.number().int().positive().max(4000),
  storedHeightPx: z.number().int().positive().max(4000),
  storedIsOriginal: z.boolean(),
  chunkCount: z.number().int().min(1).max(10),
});

// ---------- measurementTemplates ----------
// Los puntos de medida van DENTRO del documento (máx. 60), ver points.ts.

export const TEMPLATE_STATUS = ["active", "archived"] as const;

export const measurementTemplateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    category: z.enum(GARMENT_CATEGORIES),
    status: z.enum(TEMPLATE_STATUS).default("active"),
    notes: z.string().trim().max(2000).default(""),
    points: pointListSchema,
  })
  .and(sizeRun);

/** Punto de medida (POM) antiguo; se mantiene para las subcolecciones de versiones. */
export const measurementFieldSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/), // p. ej. "A", "B1"
  name: bilingualText,
  howToMeasure: bilingualText.optional(),
  toleranceMm,
  order: z.number().int().min(0).max(999),
  guideImage: storedFile.optional(),
});

// ---------- specSheets (una por variante/color) ----------

export const SPEC_SHEET_STATUS = ["draft", "in_review", "approved", "archived"] as const;

export const specSheetSchema = z
  .object({
    garmentId: z.string().min(1),
    variantId: z.string().min(1),
    garmentCode: code,
    garmentName: z.string().max(120),
    colorName: z.string().max(60),
    sourceTemplateId: z.string().optional(), // solo informativo: los campos ya fueron copiados
    unit: z.literal("cm").default("cm"),
    status: z.enum(SPEC_SHEET_STATUS).default("draft"),
    materials: z
      .array(z.object({ item: z.string().trim().min(1).max(120), detail: z.string().trim().max(300).default(""), quantity: z.string().max(40).default("") }))
      .max(40)
      .default([]),
    careInstructions: bilingualText.optional(),
    labelInstructions: bilingualText.optional(),
    notes: z.string().trim().max(5000).default(""),
  })
  .and(sizeRun);

/** Punto de medida de una ficha, con el valor por talla: { "S": 500, "M": 520 } (mm). */
export const specMeasurementSchema = measurementFieldSchema.extend({
  values: z.record(z.string(), millimeters),
});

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
  "other",
] as const;

/** Ubicación de un estampado y sus medidas. */
export const placementSchema = z.object({
  artworkId: z.string().min(1),
  artworkCode: code,
  artworkName: z.string().max(120),
  artworkFilePath: storagePath, // copia: la ficha conserva el archivo exacto usado
  location: z.enum(PLACEMENT_LOCATIONS),
  customLocation: z.string().trim().max(120).default(""),
  widthMm: millimeters,
  heightMm: millimeters,
  reference: z.object({
    from: z.string().trim().min(1).max(120), // p. ej. "costura del cuello"
    distanceMm: z.number().int().min(0).max(MAX_MEASUREMENT_MM),
  }),
  technique: z.enum(PRINT_TECHNIQUES),
  inkColors: z.array(z.string().trim().max(60)).max(16).default([]),
  notes: z.string().trim().max(1000).default(""),
  order: z.number().int().min(0).max(999),
});

export const productionNoteSchema = z.object({
  versionNumber: z.number().int().positive().optional(),
  factory: z.string().trim().max(120).default(""),
  date: z.iso.date(),
  quantities: z.record(z.string(), z.number().int().min(0)).default({}),
  notes: z.string().trim().max(5000).default(""),
});

export const qualityCheckSchema = z.object({
  versionNumber: z.number().int().positive(),
  date: z.iso.date(),
  inspector: z.string().trim().max(120).default(""),
  size: z.string().min(1),
  /** Medidas reales de la muestra por punto de medida (código -> mm). */
  measured: z.record(z.string(), millimeters).default({}),
  defects: z.array(z.string().trim().max(300)).max(30).default([]),
  result: z.enum(["pending", "passed", "failed"]).default("pending"),
  notes: z.string().trim().max(5000).default(""),
});

// ---------- activityLogs ----------

export const ACTIVITY_ACTIONS = [
  "create",
  "update",
  "delete",
  "upload",
  "submit_review",
  "approve",
  "archive",
  "role_change",
  "login",
] as const;

export const ENTITY_TYPES = ["user", "garment", "garmentVariant", "artwork", "measurementTemplate", "specSheet", "file"] as const;

export const activityLogSchema = z.object({
  actorUid: z.string().min(1).max(128),
  actorUsername: z.string().min(2).max(30),
  action: z.enum(ACTIVITY_ACTIONS),
  entityType: z.enum(ENTITY_TYPES),
  entityId: z.string().min(1),
  summary: z.string().max(500),
});

// ---------- Tipos ----------

/** Campos que agrega el servidor a cada documento. */
export type AuditFields = {
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
  updatedBy: string;
};

export type UserDoc = z.infer<typeof userSchema>;
export type GarmentDoc = z.infer<typeof garmentSchema> & AuditFields;
export type GarmentVariantDoc = z.infer<typeof garmentVariantSchema> & AuditFields & { specSheetId?: string };
export type ArtworkDoc = z.infer<typeof artworkSchema> & { file: z.infer<typeof artworkFileSchema> } & AuditFields;
export type MeasurementTemplateDoc = z.infer<typeof measurementTemplateSchema> & AuditFields;
export type MeasurementFieldDoc = z.infer<typeof measurementFieldSchema>;
export type SpecSheetDoc = z.infer<typeof specSheetSchema> &
  AuditFields & { currentVersionNumber: number; latestApprovedVersionNumber?: number };
export type SpecMeasurementDoc = z.infer<typeof specMeasurementSchema>;
export type PlacementDoc = z.infer<typeof placementSchema>;
export type ProductionNoteDoc = z.infer<typeof productionNoteSchema> & AuditFields;
export type QualityCheckDoc = z.infer<typeof qualityCheckSchema> & AuditFields;
export type ActivityLogDoc = z.infer<typeof activityLogSchema> & { at: Date };

/**
 * Valida que una medida tenga valor para todas las tallas de la ficha y ninguna extra.
 * Devuelve las tallas faltantes y las sobrantes.
 */
export function checkMeasurementSizes(sizes: readonly string[], values: Readonly<Record<string, number>>) {
  const missing = sizes.filter((s) => values[s] === undefined);
  const unexpected = Object.keys(values).filter((s) => !sizes.includes(s));
  return { missing, unexpected, complete: missing.length === 0 && unexpected.length === 0 };
}
