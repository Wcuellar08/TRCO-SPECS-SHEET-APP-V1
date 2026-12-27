/**
 * Utilidades para archivos PNG (biblioteca de diseños).
 * Plan gratuito (sin Storage): el PNG original se guarda tal cual en Firestore,
 * partido en pedazos de 900 KB (un documento admite 1 MiB).
 */

export const PNG_MAX_BYTES = 50 * 1024 * 1024; // decisión de TRCO (2026-12-27): máxima resolución
export const MAX_CHUNKS = 57; // 50 MB / 900 KB
export const CHUNK_BYTES = 900 * 1024;
export const ARTWORK_THUMB_PX = 480;
export const ARTWORK_THUMB_MAX_BYTES = 150_000;

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/** Ancho y alto de un PNG leyendo su encabezado; null si no es un PNG válido. */
export function readPngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  for (let i = 0; i < SIGNATURE.length; i++) if (bytes[i] !== SIGNATURE[i]) return null;
  const type = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (type !== "IHDR") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0) return null;
  return { width, height };
}

export function splitBytes(bytes: Uint8Array, size = CHUNK_BYTES): Uint8Array[] {
  const parts: Uint8Array[] = [];
  for (let start = 0; start < bytes.length; start += size) parts.push(bytes.slice(start, start + size));
  return parts;
}

export function joinBytes(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** Miniatura PNG (conserva la transparencia) para listados. */
export async function makePngThumb(bytes: Uint8Array): Promise<Uint8Array> {
  const blob = new Blob([bytes as BlobPart], { type: "image/png" });
  const size = readPngSize(bytes);
  // Para archivos enormes se pide al navegador que decodifique ya reducido (menos memoria en iPad).
  const scale = size ? Math.min(1, (ARTWORK_THUMB_PX * 2) / Math.max(size.width, size.height)) : 1;
  const bitmap =
    size && scale < 1
      ? await createImageBitmap(blob, {
          resizeWidth: Math.max(1, Math.round(size.width * scale)),
          resizeHeight: Math.max(1, Math.round(size.height * scale)),
          resizeQuality: "high",
        }).catch(() => createImageBitmap(blob))
      : await createImageBitmap(blob);
  try {
    let max = ARTWORK_THUMB_PX;
    for (let attempt = 0; attempt < 6; attempt++) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob && blob.size <= ARTWORK_THUMB_MAX_BYTES) return new Uint8Array(await blob.arrayBuffer());
      max = Math.round(max * 0.75);
    }
  } finally {
    bitmap.close();
  }
  throw new Error("thumb-too-large");
}

export function pngObjectUrl(bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" }));
}
