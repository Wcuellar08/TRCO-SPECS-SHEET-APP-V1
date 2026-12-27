/**
 * Biblioteca de diseños (Fase 6): solo PNG.
 * Decisión de TRCO (2026-12-27): el original vive en Google Drive (driveUrl); en Firestore se
 * guarda una vista PNG de alta calidad en pedazos (ver src/lib/png.ts y firestore.rules).
 */
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { z } from "zod";

import { logActivity } from "@/lib/activity";
import { COLLECTIONS, SUBCOLLECTIONS } from "@/lib/domain/paths";
import { artworkSchema, type ArtworkStatus, type PrintTechnique } from "@/lib/domain/schemas";
import { AppError } from "@/lib/errors";
import { joinBytes, makePngThumb, makePreview, PNG_MAX_BYTES, readPngSize, splitBytes } from "@/lib/png";

export type Actor = { uid: string; username: string };
export type ArtworkInput = z.input<typeof artworkSchema>;
export type InkColor = { name: string; hex: string | null; pantone: string };

export type Artwork = {
  code: string;
  name: string;
  description: string;
  technique: PrintTechnique;
  inkColors: InkColor[];
  widthMm: number | null;
  heightMm: number | null;
  status: ArtworkStatus;
  driveUrl: string;
  file: {
    originalName: string; sizeBytes: number; widthPx: number; heightPx: number;
    storedBytes: number; storedWidthPx: number; storedHeightPx: number; storedIsOriginal: boolean; chunkCount: number;
  };
  thumb: Uint8Array | null;
  ready: boolean;
  updatedAt: Date | null;
  updatedBy: string;
};

function toArtwork(id: string, d: Record<string, unknown>): Artwork {
  const file = (d.file ?? {}) as Artwork["file"];
  return {
    code: id,
    name: String(d.name ?? ""),
    description: String(d.description ?? ""),
    technique: d.technique as PrintTechnique,
    inkColors: Array.isArray(d.inkColors) ? (d.inkColors as InkColor[]) : [],
    widthMm: typeof d.widthMm === "number" ? d.widthMm : null,
    heightMm: typeof d.heightMm === "number" ? d.heightMm : null,
    status: (d.status as ArtworkStatus) ?? "active",
    driveUrl: typeof d.driveUrl === "string" ? d.driveUrl : "",
    file,
    thumb: d.thumb instanceof Bytes && d.thumb.toUint8Array().length > 0 ? d.thumb.toUint8Array() : null,
    ready: d.ready === true,
    updatedAt: (d.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? null,
    updatedBy: String(d.updatedBy ?? ""),
  };
}

function parse(input: ArtworkInput) {
  const parsed = artworkSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  return parsed.data;
}

export function watchArtworks(db: Firestore, onData: (a: Artwork[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTIONS.artworks),
    (snap) => onData(snap.docs.map((d) => toArtwork(d.id, d.data())).sort((a, b) => a.code.localeCompare(b.code))),
    onError,
  );
}

export function watchArtwork(db: Firestore, code: string, onData: (a: Artwork | null) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.artworks, code),
    (snap) => onData(snap.exists() ? toArtwork(snap.id, snap.data()) : null),
    onError,
  );
}

/** Revisa que el archivo sea un PNG real y devuelve sus bytes y tamaño. */
export async function readPngFile(file: File) {
  if (file.size > PNG_MAX_BYTES) throw new AppError("PNG_INVALID");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const size = readPngSize(bytes);
  if (!size) throw new AppError("PNG_INVALID");
  return { bytes, ...size };
}

/**
 * Crea el diseño y sube la vista PNG (el original queda en Google Drive):
 * 1) documento con ready = false, 2) pedazos del archivo, 3) ready = true.
 */
export async function createArtwork(
  db: Firestore, actor: Actor, input: ArtworkInput, file: File,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  const data = parse(input);
  const png = await readPngFile(file);
  let preview;
  try {
    preview = await makePreview(png.bytes);
  } catch {
    throw new AppError("PNG_TOO_BIG_FOR_DEVICE");
  }
  // La miniatura se hace desde la vista (más rápido); si falla, se sube igual sin ella.
  const thumb = await makePngThumb(preview.bytes).catch(() => new Uint8Array(0));
  const parts = splitBytes(preview.bytes);
  const ref = doc(db, COLLECTIONS.artworks, data.code);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new AppError("CODE_TAKEN");
    tx.set(ref, {
      ...data,
      file: {
        originalName: file.name.slice(0, 200) || "diseño.png",
        sizeBytes: png.bytes.length,
        widthPx: png.width,
        heightPx: png.height,
        storedBytes: preview.bytes.length,
        storedWidthPx: preview.width,
        storedHeightPx: preview.height,
        storedIsOriginal: preview.isOriginal,
        chunkCount: parts.length,
      },
      thumb: Bytes.fromUint8Array(thumb),
      ready: false,
      createdAt: serverTimestamp(), createdBy: actor.username,
      updatedAt: serverTimestamp(), updatedBy: actor.username,
    });
  });
  for (let i = 0; i < parts.length; i++) {
    onProgress?.(i, parts.length);
    await setDoc(doc(db, COLLECTIONS.artworks, data.code, SUBCOLLECTIONS.artworkChunks, String(i)), {
      data: Bytes.fromUint8Array(parts[i]),
    });
  }
  await updateDoc(ref, { ready: true, updatedAt: serverTimestamp(), updatedBy: actor.username });
  onProgress?.(parts.length, parts.length);
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "upload", entityType: "artwork", entityId: data.code,
    summary: `Diseño subido / Artwork uploaded: ${data.code} ${data.name} (${png.width}×${png.height} px)`,
  });
  return data.code;
}

/** Edita los datos del diseño. El código y el archivo no cambian. */
export async function updateArtwork(db: Firestore, actor: Actor, code: string, input: ArtworkInput) {
  const { code: _ignored, ...data } = parse({ ...input, code });
  void _ignored;
  await updateDoc(doc(db, COLLECTIONS.artworks, code), { ...data, updatedAt: serverTimestamp(), updatedBy: actor.username });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "artwork", entityId: code,
    summary: `Diseño editado / Artwork updated: ${code}`,
  });
}

/** Descarga la vista PNG guardada en la app (une los pedazos y revisa que esté entera). */
export async function loadOriginal(db: Firestore, artwork: Artwork): Promise<Uint8Array> {
  const snap = await getDocs(collection(db, COLLECTIONS.artworks, artwork.code, SUBCOLLECTIONS.artworkChunks));
  const parts = snap.docs
    .map((d) => ({ n: Number(d.id), bytes: (d.data().data as Bytes).toUint8Array() }))
    .sort((a, b) => a.n - b.n);
  if (parts.length !== artwork.file.chunkCount) throw new AppError("FILE_INCOMPLETE");
  const bytes = joinBytes(parts.map((p) => p.bytes));
  if (bytes.length !== artwork.file.storedBytes) throw new AppError("FILE_INCOMPLETE");
  return bytes;
}

export async function deleteArtwork(db: Firestore, actor: Actor, code: string) {
  const chunks = await getDocs(collection(db, COLLECTIONS.artworks, code, SUBCOLLECTIONS.artworkChunks));
  for (const c of chunks.docs) await deleteDoc(c.ref);
  await deleteDoc(doc(db, COLLECTIONS.artworks, code));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "artwork", entityId: code,
    summary: `Diseño eliminado / Artwork deleted: ${code}`,
  });
}
