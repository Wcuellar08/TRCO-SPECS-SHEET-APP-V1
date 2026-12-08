/**
 * Biblioteca de prendas (Fase 5): lectura y escritura en Firestore desde el navegador.
 * Las Security Rules (firestore.rules) validan permisos y datos otra vez en el servidor.
 */
import {
  addDoc,
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";

import type { z } from "zod";

import { logActivity } from "@/lib/activity";
import { COLLECTIONS } from "@/lib/domain/paths";
import {
  garmentSchema,
  garmentVariantSchema,
  type GarmentStatus,
  type VariantImageView,
} from "@/lib/domain/schemas";
import type { GarmentCategory, SizeSystem } from "@/lib/domain/sizes";
import { AppError } from "@/lib/errors";
import type { CompressedPhoto } from "@/lib/images";

export type Actor = { uid: string; username: string };

export type Garment = {
  code: string;
  name: string;
  category: GarmentCategory;
  sizeSystem: SizeSystem;
  sizes: string[];
  season: string;
  collection: string;
  description: string;
  fabric: string;
  weightGsm: number | null;
  supplier: string;
  status: GarmentStatus;
  coverThumb: Uint8Array | null;
  updatedAt: Date | null;
  updatedBy: string;
};

export type Variant = {
  sku: string;
  garmentCode: string;
  colorName: string;
  colorHex: string | null;
  pantone: string;
  status: GarmentStatus;
};

export type Photo = {
  id: string;
  sku: string;
  view: VariantImageView;
  image: Uint8Array;
  thumb: Uint8Array;
  width: number;
  height: number;
  createdBy: string;
};

export type GarmentInput = z.input<typeof garmentSchema>;
export type VariantInput = z.input<typeof garmentVariantSchema>;

function toGarment(id: string, d: Record<string, unknown>): Garment {
  return {
    code: id,
    name: String(d.name ?? ""),
    category: d.category as GarmentCategory,
    sizeSystem: d.sizeSystem as SizeSystem,
    sizes: Array.isArray(d.sizes) ? (d.sizes as string[]) : [],
    season: String(d.season ?? ""),
    collection: String(d.collection ?? ""),
    description: String(d.description ?? ""),
    fabric: String(d.fabric ?? ""),
    weightGsm: typeof d.weightGsm === "number" ? d.weightGsm : null,
    supplier: String(d.supplier ?? ""),
    status: (d.status as GarmentStatus) ?? "draft",
    coverThumb: d.coverThumb instanceof Bytes ? d.coverThumb.toUint8Array() : null,
    updatedAt: (d.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? null,
    updatedBy: String(d.updatedBy ?? ""),
  };
}

function toVariant(id: string, d: Record<string, unknown>): Variant {
  return {
    sku: id,
    garmentCode: String(d.garmentCode ?? ""),
    colorName: String(d.colorName ?? ""),
    colorHex: typeof d.colorHex === "string" ? d.colorHex : null,
    pantone: String(d.pantone ?? ""),
    status: (d.status as GarmentStatus) ?? "active",
  };
}

export function parseGarment(input: GarmentInput) {
  const parsed = garmentSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  return parsed.data;
}

export function parseVariant(input: VariantInput) {
  const parsed = garmentVariantSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  return parsed.data;
}

// ---------- Escuchar datos en tiempo real ----------

export function watchGarments(db: Firestore, onData: (g: Garment[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTIONS.garments),
    (snap) => onData(snap.docs.map((d) => toGarment(d.id, d.data())).sort((a, b) => a.code.localeCompare(b.code))),
    onError,
  );
}

export function watchGarment(db: Firestore, code: string, onData: (g: Garment | null) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.garments, code),
    (snap) => onData(snap.exists() ? toGarment(snap.id, snap.data()) : null),
    onError,
  );
}

export function watchAllVariants(db: Firestore, onData: (v: Variant[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTIONS.garmentVariants),
    (snap) => onData(snap.docs.map((d) => toVariant(d.id, d.data()))),
    onError,
  );
}

export function watchVariants(db: Firestore, garmentCode: string, onData: (v: Variant[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, COLLECTIONS.garmentVariants), where("garmentCode", "==", garmentCode)),
    (snap) => onData(snap.docs.map((d) => toVariant(d.id, d.data())).sort((a, b) => a.sku.localeCompare(b.sku))),
    onError,
  );
}

export function watchPhotos(db: Firestore, garmentCode: string, onData: (p: Photo[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, COLLECTIONS.garmentPhotos), where("garmentCode", "==", garmentCode)),
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            sku: String(data.sku),
            view: data.view as VariantImageView,
            image: (data.image as Bytes).toUint8Array(),
            thumb: (data.thumb as Bytes).toUint8Array(),
            width: Number(data.width),
            height: Number(data.height),
            createdBy: String(data.createdBy ?? ""),
          };
        }),
      ),
    onError,
  );
}

// ---------- Prendas ----------

export async function createGarment(db: Firestore, actor: Actor, input: GarmentInput): Promise<string> {
  const data = parseGarment(input);
  const ref = doc(db, COLLECTIONS.garments, data.code);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new AppError("CODE_TAKEN");
    tx.set(ref, {
      ...data,
      coverThumb: null,
      createdAt: serverTimestamp(), createdBy: actor.username,
      updatedAt: serverTimestamp(), updatedBy: actor.username,
    });
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "garment", entityId: data.code,
    summary: `Prenda creada / Garment created: ${data.code} ${data.name}`,
  });
  return data.code;
}

/** El código no cambia: es el ID de la prenda. */
export async function updateGarment(db: Firestore, actor: Actor, code: string, input: GarmentInput) {
  const { code: _ignored, ...data } = parseGarment({ ...input, code });
  void _ignored;
  await updateDoc(doc(db, COLLECTIONS.garments, code), { ...data, updatedAt: serverTimestamp(), updatedBy: actor.username });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "garment", entityId: code,
    summary: `Prenda editada / Garment updated: ${code}`,
  });
}

export async function deleteGarment(db: Firestore, actor: Actor, code: string) {
  const variants = await getDocs(query(collection(db, COLLECTIONS.garmentVariants), where("garmentCode", "==", code)));
  if (!variants.empty) throw new AppError("HAS_VARIANTS");
  await deleteDoc(doc(db, COLLECTIONS.garments, code));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "garment", entityId: code,
    summary: `Prenda eliminada / Garment deleted: ${code}`,
  });
}

// ---------- Variantes (colores) ----------

export async function createVariant(db: Firestore, actor: Actor, input: VariantInput): Promise<string> {
  const data = parseVariant(input);
  const ref = doc(db, COLLECTIONS.garmentVariants, data.sku);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new AppError("CODE_TAKEN");
    tx.set(ref, {
      ...data,
      createdAt: serverTimestamp(), createdBy: actor.username,
      updatedAt: serverTimestamp(), updatedBy: actor.username,
    });
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "garmentVariant", entityId: data.sku,
    summary: `Color agregado / Color added: ${data.sku} ${data.colorName}`,
  });
  return data.sku;
}

export async function updateVariant(db: Firestore, actor: Actor, variant: Variant, changes: Partial<Pick<Variant, "colorName" | "colorHex" | "pantone" | "status">>) {
  const data = parseVariant({ ...variant, ...changes });
  await updateDoc(doc(db, COLLECTIONS.garmentVariants, variant.sku), {
    colorName: data.colorName, colorHex: data.colorHex, pantone: data.pantone, status: data.status,
    updatedAt: serverTimestamp(), updatedBy: actor.username,
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "garmentVariant", entityId: variant.sku,
    summary: `Color editado / Color updated: ${variant.sku}`,
  });
}

export async function deleteVariant(db: Firestore, actor: Actor, sku: string) {
  const photos = await getDocs(query(collection(db, COLLECTIONS.garmentPhotos), where("sku", "==", sku)));
  if (!photos.empty) throw new AppError("HAS_PHOTOS");
  await deleteDoc(doc(db, COLLECTIONS.garmentVariants, sku));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "garmentVariant", entityId: sku,
    summary: `Color eliminado / Color deleted: ${sku}`,
  });
}

// ---------- Fotos ----------

export async function addPhoto(
  db: Firestore, actor: Actor,
  target: { garmentCode: string; sku: string; view: VariantImageView },
  photo: CompressedPhoto,
  setAsCover: boolean,
) {
  const ref = await addDoc(collection(db, COLLECTIONS.garmentPhotos), {
    garmentCode: target.garmentCode,
    sku: target.sku,
    view: target.view,
    contentType: "image/jpeg",
    image: Bytes.fromUint8Array(photo.image),
    thumb: Bytes.fromUint8Array(photo.thumb),
    width: photo.width,
    height: photo.height,
    createdAt: serverTimestamp(),
    createdBy: actor.username,
  });
  if (setAsCover) await setCover(db, actor, target.garmentCode, photo.thumb);
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "upload", entityType: "file", entityId: ref.id,
    summary: `Foto agregada / Photo added: ${target.sku} (${target.view})`,
  });
}

export async function setCover(db: Firestore, actor: Actor, garmentCode: string, thumb: Uint8Array) {
  await updateDoc(doc(db, COLLECTIONS.garments, garmentCode), {
    coverThumb: Bytes.fromUint8Array(thumb), updatedAt: serverTimestamp(), updatedBy: actor.username,
  });
}

export async function deletePhoto(db: Firestore, actor: Actor, photoId: string) {
  await deleteDoc(doc(db, COLLECTIONS.garmentPhotos, photoId));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "file", entityId: photoId,
    summary: "Foto eliminada / Photo deleted",
  });
}
