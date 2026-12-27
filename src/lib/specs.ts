/**
 * Fichas técnicas (Fase 8), versiones (Fase 9), producción y calidad (Fase 10).
 * Una ficha por color: ID = SKU. Las Security Rules validan todo otra vez.
 */
import {
  addDoc,
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { z } from "zod";

import { logActivity } from "@/lib/activity";
import { COLLECTIONS, SUBCOLLECTIONS, versionId } from "@/lib/domain/paths";
import {
  productionNoteSchema,
  qualityCheckSchema,
  specSheetSchema,
  type SketchView,
  type SpecSheetData,
  type SpecStatus,
} from "@/lib/domain/spec-sheet";
import { AppError } from "@/lib/errors";
import type { Actor, Garment, Variant } from "@/lib/garments";
import type { CompressedSketch } from "@/lib/images";
import { toPoints, type Template } from "@/lib/templates";

export type SpecSheet = SpecSheetData & {
  versionCount: number;
  approvedVersion: number;
  updatedAt: Date | null;
  updatedBy: string;
  createdAt: Date | null;
  createdBy: string;
};

export type SpecVersion = SpecSheetData & {
  id: string;
  version: number;
  approvedAt: Date | null;
  approvedBy: string;
  note: string;
};

export type Sketch = { id: string; image: Uint8Array; contentType: string; width: number; height: number };

const toDate = (v: unknown) => (v as { toDate?: () => Date } | undefined)?.toDate?.() ?? null;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);

function toData(id: string, d: Record<string, unknown>): SpecSheetData {
  return {
    sku: str(d.sku) || id,
    garmentCode: str(d.garmentCode),
    styleName: str(d.styleName),
    colorName: str(d.colorName),
    colorHex: typeof d.colorHex === "string" ? d.colorHex : null,
    category: d.category as SpecSheetData["category"],
    sizeSystem: d.sizeSystem as SpecSheetData["sizeSystem"],
    sizes: arr<string>(d.sizes),
    season: str(d.season),
    material: str(d.material),
    weightGsm: typeof d.weightGsm === "number" ? d.weightGsm : null,
    fit: str(d.fit),
    construction: str(d.construction),
    trims: str(d.trims),
    status: (d.status as SpecStatus) ?? "draft",
    templateId: str(d.templateId),
    points: toPoints(d.points),
    placements: arr(d.placements),
    callouts: arr(d.callouts),
    sketchFront: str(d.sketchFront),
    sketchBack: str(d.sketchBack),
    neckLabel: str(d.neckLabel),
    neckLabelArtwork: str(d.neckLabelArtwork),
    careLabel: str(d.careLabel),
    careLabelArtwork: str(d.careLabelArtwork),
    packaging: str(d.packaging),
    notes: str(d.notes),
  };
}

function toSheet(id: string, d: Record<string, unknown>): SpecSheet {
  return {
    ...toData(id, d),
    versionCount: Number(d.versionCount ?? 0),
    approvedVersion: Number(d.approvedVersion ?? 0),
    updatedAt: toDate(d.updatedAt),
    updatedBy: str(d.updatedBy),
    createdAt: toDate(d.createdAt),
    createdBy: str(d.createdBy),
  };
}

/** Solo los campos de contenido (sin auditoría ni contadores). */
export function sheetData(sheet: SpecSheetData): SpecSheetData {
  const parsed = specSheetSchema.safeParse(sheet);
  if (!parsed.success) throw new AppError("VALIDATION");
  return parsed.data;
}

export function watchSheets(db: Firestore, onData: (s: SpecSheet[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTIONS.specSheets),
    (snap) => onData(snap.docs.map((d) => toSheet(d.id, d.data())).sort((a, b) => a.sku.localeCompare(b.sku))),
    onError,
  );
}

export function watchSheet(db: Firestore, sku: string, onData: (s: SpecSheet | null) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(doc(db, COLLECTIONS.specSheets, sku), (snap) => onData(snap.exists() ? toSheet(snap.id, snap.data()) : null), onError);
}

const sketchCache = new Map<string, Sketch>();
export async function loadSketch(db: Firestore, id: string): Promise<Sketch | null> {
  if (!id) return null;
  const cached = sketchCache.get(id);
  if (cached) return cached;
  const snap = await getDoc(doc(db, COLLECTIONS.specSketches, id));
  if (!snap.exists()) return null;
  const d = snap.data();
  const sketch = { id, image: (d.image as Bytes).toUint8Array(), contentType: str(d.contentType), width: Number(d.width), height: Number(d.height) };
  sketchCache.set(id, sketch); // los dibujos nunca cambian
  return sketch;
}

/** Nueva ficha para un color, con datos de la prenda y (opcional) los puntos de una plantilla. */
export async function createSheet(db: Firestore, actor: Actor, garment: Garment, variant: Variant, template: Template | null) {
  const sizes = garment.sizes;
  const data = sheetData({
    sku: variant.sku,
    garmentCode: garment.code,
    styleName: garment.name,
    colorName: variant.colorName,
    colorHex: variant.colorHex,
    category: garment.category,
    sizeSystem: garment.sizeSystem,
    sizes,
    season: garment.season,
    material: garment.fabric,
    weightGsm: garment.weightGsm,
    fit: "", construction: "", trims: "",
    status: "draft",
    templateId: template?.id ?? "",
    // Copia de los puntos: cambiar la plantilla después no cambia esta ficha.
    points: (template?.points ?? []).map((p) => ({
      ...p,
      values: Object.fromEntries(Object.entries(p.values).filter(([s]) => sizes.includes(s))),
    })),
    placements: [], callouts: [], sketchFront: "", sketchBack: "",
    neckLabel: "", neckLabelArtwork: "", careLabel: "", careLabelArtwork: "", packaging: "", notes: "",
  });
  const ref = doc(db, COLLECTIONS.specSheets, variant.sku);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new AppError("SHEET_EXISTS");
    tx.set(ref, {
      ...data, versionCount: 0, approvedVersion: 0,
      createdAt: serverTimestamp(), createdBy: actor.username, updatedAt: serverTimestamp(), updatedBy: actor.username,
    });
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "specSheet", entityId: variant.sku,
    summary: `Ficha creada / Spec sheet created: ${variant.sku}`,
  });
  return variant.sku;
}

/**
 * Guarda cambios de contenido. Si la ficha estaba aprobada, vuelve a "borrador":
 * la versión aprobada queda intacta en el historial.
 */
export async function saveSheet(db: Firestore, actor: Actor, sheet: SpecSheet, changes: Partial<SpecSheetData>) {
  const status: SpecStatus = sheet.status === "approved" ? "draft" : sheet.status;
  const data = sheetData({ ...sheet, ...changes, status });
  const patch: Record<string, unknown> = { status: data.status, updatedAt: serverTimestamp(), updatedBy: actor.username };
  for (const key of Object.keys(changes) as (keyof SpecSheetData)[]) patch[key] = data[key];
  await updateDoc(doc(db, COLLECTIONS.specSheets, sheet.sku), patch);
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "specSheet", entityId: sheet.sku,
    summary: `Ficha editada / Spec sheet updated: ${sheet.sku} (${Object.keys(changes).join(", ")})`,
  });
}

/** Borrador ↔ En revisión (Editor o Administrador). */
export async function setSheetStatus(db: Firestore, actor: Actor, sku: string, status: "draft" | "in_review") {
  await updateDoc(doc(db, COLLECTIONS.specSheets, sku), { status, updatedAt: serverTimestamp(), updatedBy: actor.username });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: status === "in_review" ? "submit_review" : "update",
    entityType: "specSheet", entityId: sku, summary: `Estado / Status: ${status}`,
  });
}

export async function addSketch(db: Firestore, actor: Actor, sheet: SpecSheet, view: SketchView, sketch: CompressedSketch) {
  const ref = await addDoc(collection(db, COLLECTIONS.specSketches), {
    sku: sheet.sku, view, contentType: sketch.contentType, image: Bytes.fromUint8Array(sketch.image),
    width: sketch.width, height: sketch.height, createdAt: serverTimestamp(), createdBy: actor.username,
  });
  await saveSheet(db, actor, sheet, view === "front" ? { sketchFront: ref.id } : { sketchBack: ref.id });
  return ref.id;
}

export async function deleteSheet(db: Firestore, actor: Actor, sheet: SpecSheet) {
  if (sheet.versionCount > 0) throw new AppError("HAS_VERSIONS");
  await deleteDoc(doc(db, COLLECTIONS.specSheets, sheet.sku));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "specSheet", entityId: sheet.sku,
    summary: `Ficha eliminada / Spec sheet deleted: ${sheet.sku}`,
  });
}

// ---------- Versiones (Fase 9) ----------

/** Aprobar = guardar una copia que NUNCA cambia (solo Administrador). */
export async function approveSheet(db: Firestore, actor: Actor, sheet: SpecSheet, note: string) {
  const version = sheet.versionCount + 1;
  const data = sheetData({ ...sheet, status: "approved" });
  const batch = writeBatch(db);
  batch.set(doc(db, COLLECTIONS.specSheets, sheet.sku, SUBCOLLECTIONS.versions, versionId(version)), {
    ...data, version, note: note.trim().slice(0, 1000), approvedAt: serverTimestamp(), approvedBy: actor.username,
  });
  batch.update(doc(db, COLLECTIONS.specSheets, sheet.sku), {
    status: "approved", versionCount: version, approvedVersion: version, updatedAt: serverTimestamp(), updatedBy: actor.username,
  });
  await batch.commit();
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "approve", entityType: "specSheet", entityId: sheet.sku,
    summary: `Versión aprobada / Version approved: ${sheet.sku} v${version}`,
  });
  return version;
}

export function watchVersions(db: Firestore, sku: string, onData: (v: SpecVersion[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, COLLECTIONS.specSheets, sku, SUBCOLLECTIONS.versions), orderBy("version", "desc")),
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const x = d.data();
          return { ...toData(sku, x), id: d.id, version: Number(x.version), approvedAt: toDate(x.approvedAt), approvedBy: str(x.approvedBy), note: str(x.note) };
        }),
      ),
    onError,
  );
}

// ---------- Producción y calidad (Fase 10) ----------

export type ProductionNote = z.infer<typeof productionNoteSchema> & { id: string; createdBy: string; createdAt: Date | null };
export type QualityCheck = z.infer<typeof qualityCheckSchema> & { id: string; createdBy: string; createdAt: Date | null };

function watchSub<T>(db: Firestore, sku: string, sub: string, map: (id: string, d: Record<string, unknown>) => T, onData: (x: T[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(
    query(collection(db, COLLECTIONS.specSheets, sku, sub), orderBy("date", "desc")),
    (snap) => onData(snap.docs.map((d) => map(d.id, d.data()))),
    onError,
  );
}

export const watchProduction = (db: Firestore, sku: string, onData: (x: ProductionNote[]) => void, onError: (e: unknown) => void) =>
  watchSub(db, sku, SUBCOLLECTIONS.productionNotes, (id, d) => ({
    id, version: Number(d.version ?? 0), factory: str(d.factory), date: str(d.date),
    quantities: (d.quantities ?? {}) as Record<string, number>, notes: str(d.notes), createdBy: str(d.createdBy), createdAt: toDate(d.createdAt),
  }), onData, onError);

export const watchQuality = (db: Firestore, sku: string, onData: (x: QualityCheck[]) => void, onError: (e: unknown) => void) =>
  watchSub(db, sku, SUBCOLLECTIONS.qualityChecks, (id, d) => ({
    id, version: Number(d.version ?? 0), date: str(d.date), inspector: str(d.inspector), size: str(d.size),
    measured: (d.measured ?? {}) as Record<string, number>, result: d.result as "passed" | "failed",
    defects: str(d.defects), notes: str(d.notes), createdBy: str(d.createdBy), createdAt: toDate(d.createdAt),
  }), onData, onError);

async function addSub(db: Firestore, actor: Actor, sku: string, sub: string, data: Record<string, unknown>, summary: string) {
  await addDoc(collection(db, COLLECTIONS.specSheets, sku, sub), {
    ...data, createdAt: serverTimestamp(), createdBy: actor.username, updatedAt: serverTimestamp(), updatedBy: actor.username,
  });
  await logActivity(db, { actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "specSheet", entityId: sku, summary });
}

export async function addProductionNote(db: Firestore, actor: Actor, sku: string, input: z.input<typeof productionNoteSchema>) {
  const parsed = productionNoteSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  await addSub(db, actor, sku, SUBCOLLECTIONS.productionNotes, parsed.data, `Producción / Production: ${sku}`);
}

export async function addQualityCheck(db: Firestore, actor: Actor, sku: string, input: z.input<typeof qualityCheckSchema>) {
  const parsed = qualityCheckSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  await addSub(db, actor, sku, SUBCOLLECTIONS.qualityChecks, parsed.data, `Control de calidad / QC: ${sku} ${parsed.data.result}`);
}

export async function deleteSubRecord(db: Firestore, actor: Actor, sku: string, sub: "productionNotes" | "qualityChecks", id: string) {
  await deleteDoc(doc(db, COLLECTIONS.specSheets, sku, sub, id));
  await logActivity(db, { actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "specSheet", entityId: sku, summary: `${sub} ${id}` });
}

export async function loadVersion(db: Firestore, sku: string, version: number): Promise<SpecVersion | null> {
  const snap = await getDoc(doc(db, COLLECTIONS.specSheets, sku, SUBCOLLECTIONS.versions, versionId(version)));
  if (!snap.exists()) return null;
  const x = snap.data();
  return { ...toData(sku, x), id: snap.id, version: Number(x.version), approvedAt: toDate(x.approvedAt), approvedBy: str(x.approvedBy), note: str(x.note) };
}
