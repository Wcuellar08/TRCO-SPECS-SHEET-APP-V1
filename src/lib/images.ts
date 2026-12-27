/**
 * Compresión de fotos en el navegador (plan gratuito de Firebase, sin Storage).
 *
 * Decisión de TRCO (2026-12-08): las fotos se guardan dentro de Firestore como JPEG
 * comprimido (bytes). Un documento de Firestore admite hasta 1 MiB, así que:
 *  - foto: lado mayor de 1600 px, calidad bajando hasta pesar menos de ~850 KB;
 *  - miniatura: lado mayor de 320 px, menos de ~50 KB.
 * Se aceptan PNG, JPG y JPEG. Las transparencias de un PNG quedan en blanco.
 */

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg"] as const;
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;
export const PHOTO_MAX_PX = 1600;
export const PHOTO_MAX_BYTES = 850_000;
export const THUMB_MAX_PX = 320;
export const THUMB_MAX_BYTES = 50_000;

/** Tamaño final manteniendo la proporción, sin agrandar. */
export function fitWithin(width: number, height: number, maxPx: number): { width: number; height: number } {
  const scale = Math.min(1, maxPx / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function encode(bitmap: ImageBitmap, maxPx: number, maxBytes: number) {
  let { width, height } = fitWithin(bitmap.width, bitmap.height, maxPx);
  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= maxBytes) {
        return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
      }
    }
    // Todavía pesa mucho: reducir 20 % y reintentar.
    width = Math.max(1, Math.round(width * 0.8));
    height = Math.max(1, Math.round(height * 0.8));
  }
  throw new Error("too-large");
}

export type CompressedPhoto = { image: Uint8Array; thumb: Uint8Array; width: number; height: number };

export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const bitmap = await createImageBitmap(file);
  try {
    const photo = await encode(bitmap, PHOTO_MAX_PX, PHOTO_MAX_BYTES);
    const thumb = await encode(bitmap, THUMB_MAX_PX, THUMB_MAX_BYTES);
    return { image: photo.bytes, thumb: thumb.bytes, width: photo.width, height: photo.height };
  } finally {
    bitmap.close();
  }
}

/** URL temporal para mostrar bytes JPEG en una etiqueta <img>. */
export function bytesToObjectUrl(bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/jpeg" }));
}

/**
 * Dibujo técnico (flat sketch) para la ficha: lado mayor de 2000 px, menos de ~880 KB.
 * Primero intenta PNG (líneas nítidas); si pesa mucho, usa JPEG de alta calidad.
 * El fondo transparente queda blanco.
 */
export const SKETCH_MAX_PX = 2000;
export const SKETCH_MAX_BYTES = 880_000;

export type CompressedSketch = { image: Uint8Array; contentType: "image/png" | "image/jpeg"; width: number; height: number };

export async function compressSketch(file: File): Promise<CompressedSketch> {
  const bitmap = await createImageBitmap(file);
  try {
    let { width, height } = fitWithin(bitmap.width, bitmap.height, SKETCH_MAX_PX);
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (png && png.size <= SKETCH_MAX_BYTES) {
        return { image: new Uint8Array(await png.arrayBuffer()), contentType: "image/png", width, height };
      }
      for (const quality of [0.92, 0.85, 0.75]) {
        const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (jpg && jpg.size <= SKETCH_MAX_BYTES) {
          return { image: new Uint8Array(await jpg.arrayBuffer()), contentType: "image/jpeg", width, height };
        }
      }
      width = Math.max(1, Math.round(width * 0.8));
      height = Math.max(1, Math.round(height * 0.8));
    }
    throw new Error("too-large");
  } finally {
    bitmap.close();
  }
}

/** URL temporal para bytes de imagen con su tipo. */
export function imageObjectUrl(bytes: Uint8Array, contentType: string): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: contentType }));
}
