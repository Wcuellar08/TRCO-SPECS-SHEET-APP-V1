/**
 * Utilidades para archivos PNG (biblioteca de diseños).
 *
 * Decisión de TRCO (2026-12-27): los PNG originales (38–40 MB) se quedan en el
 * Google Drive de TRCO y la app guarda el enlace. En la app (Firestore, plan gratuito)
 * se guarda una VISTA de alta calidad: PNG con transparencia, lado mayor hasta 4000 px
 * y máximo 8 MB, partida en pedazos de 900 KB (un documento admite 1 MiB).
 * Si el original ya es pequeño (≤ 8 MB y ≤ 4000 px), se guarda tal cual.
 */

export const PNG_MAX_BYTES = 200 * 1024 * 1024; // archivo que se puede elegir
export const PREVIEW_MAX_PX = 4000;
export const PREVIEW_MAX_BYTES = 8 * 1024 * 1024;
export const PREVIEW_STEPS_PX = [4000, 3200, 2400, 1800, 1400, 1000];
export const MAX_CHUNKS = 10; // 8 MB / 900 KB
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

/** Reduce un PNG a `maxPx` de lado mayor (conserva la transparencia). */
async function resizePng(bytes: Uint8Array, maxPx: number): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const size = readPngSize(bytes);
  if (!size) throw new Error("not-png");
  const scale = Math.min(1, maxPx / Math.max(size.width, size.height));
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  const blob = new Blob([bytes as BlobPart], { type: "image/png" });
  // Se pide al navegador que decodifique ya reducido: usa mucha menos memoria (iPad).
  const bitmap =
    scale < 1
      ? await createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" }).catch(() => createImageBitmap(blob))
      : await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!out) throw new Error("encode");
    return { bytes: new Uint8Array(await out.arrayBuffer()), width, height };
  } finally {
    bitmap.close();
  }
}

export type Preview = { bytes: Uint8Array; width: number; height: number; isOriginal: boolean };

/** Vista que se guarda en la app: el original si ya es pequeño, si no, la mayor que quepa en 8 MB. */
export async function makePreview(bytes: Uint8Array): Promise<Preview> {
  const size = readPngSize(bytes);
  if (!size) throw new Error("not-png");
  if (bytes.length <= PREVIEW_MAX_BYTES && Math.max(size.width, size.height) <= PREVIEW_MAX_PX) {
    return { bytes, ...size, isOriginal: true };
  }
  for (const px of PREVIEW_STEPS_PX) {
    const out = await resizePng(bytes, px);
    if (out.bytes.length <= PREVIEW_MAX_BYTES) return { ...out, isOriginal: false };
  }
  throw new Error("too-large");
}

/** Miniatura PNG (conserva la transparencia) para listados. */
export async function makePngThumb(bytes: Uint8Array): Promise<Uint8Array> {
  for (let px = ARTWORK_THUMB_PX; px >= 120; px = Math.round(px * 0.75)) {
    const out = await resizePng(bytes, px);
    if (out.bytes.length <= ARTWORK_THUMB_MAX_BYTES) return out.bytes;
  }
  throw new Error("thumb-too-large");
}

export function pngObjectUrl(bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" }));
}
