/**
 * Rutas de Cloud Firestore y Firebase Storage en un solo lugar,
 * para no escribir textos sueltos por el código.
 */

export const COLLECTIONS = {
  users: "users",
  invites: "invites",
  logins: "logins",
  config: "config",
  garments: "garments",
  garmentVariants: "garmentVariants",
  garmentPhotos: "garmentPhotos",
  artworks: "artworks",
  measurementTemplates: "measurementTemplates",
  specSheets: "specSheets",
  specSketches: "specSketches",
  activityLogs: "activityLogs",
} as const;

export const SUBCOLLECTIONS = {
  artworkChunks: "chunks",
  templateFields: "fields",
  measurements: "measurements",
  placements: "placements",
  productionNotes: "productionNotes",
  qualityChecks: "qualityChecks",
  versions: "versions",
} as const;

/**
 * Decisión de TRCO: una ficha técnica por color.
 * Por eso el ID de la ficha ES el ID de la variante: así es imposible crear
 * dos fichas para el mismo color por error.
 */
export function specSheetIdForVariant(variantId: string): string {
  return variantId;
}

/** ID de una versión con ceros a la izquierda para que se ordene bien: 7 -> "v0007". */
export function versionId(versionNumber: number): string {
  if (!Number.isInteger(versionNumber) || versionNumber < 1 || versionNumber > 9999) {
    throw new RangeError("Número de versión inválido / Invalid version number");
  }
  return `v${String(versionNumber).padStart(4, "0")}`;
}

/** Rutas de Storage organizadas por identificador. */
export const storagePaths = {
  garmentImage: (garmentId: string, variantId: string, fileId: string, ext: "png" | "jpg" | "jpeg") =>
    `garments/${garmentId}/variants/${variantId}/images/${fileId}.${ext}`,
  garmentThumbnail: (garmentId: string, variantId: string, fileId: string) =>
    `garments/${garmentId}/variants/${variantId}/thumbnails/${fileId}.webp`,
  artworkOriginal: (artworkId: string, fileId: string) => `artworks/${artworkId}/original/${fileId}.png`,
  artworkThumbnail: (artworkId: string, fileId: string) => `artworks/${artworkId}/thumbnails/${fileId}.webp`,
  specSheetPdf: (specSheetId: string, versionNumber: number, locale: "es" | "en") =>
    `specSheets/${specSheetId}/pdf/${versionId(versionNumber)}-${locale}.pdf`,
};
