/**
 * Plantillas de medición (Fase 7): puntos de medida reutilizables por tipo de prenda.
 * Las Security Rules (firestore.rules, validTemplate) vuelven a validar en el servidor.
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import type { z } from "zod";

import { logActivity } from "@/lib/activity";
import { COLLECTIONS } from "@/lib/domain/paths";
import type { MeasurementPoint } from "@/lib/domain/points";
import { measurementTemplateSchema } from "@/lib/domain/schemas";
import type { GarmentCategory, SizeSystem } from "@/lib/domain/sizes";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/garments";

export type TemplateStatus = "active" | "archived";

export type Template = {
  id: string;
  name: string;
  category: GarmentCategory;
  sizeSystem: SizeSystem;
  sizes: string[];
  status: TemplateStatus;
  notes: string;
  points: MeasurementPoint[];
  updatedAt: Date | null;
  updatedBy: string;
};

export type TemplateInput = z.input<typeof measurementTemplateSchema>;

export function toPoints(raw: unknown): MeasurementPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((p: Record<string, unknown>) => ({
    code: String(p.code ?? ""),
    name: String(p.name ?? ""),
    nameEn: String(p.nameEn ?? ""),
    howTo: String(p.howTo ?? ""),
    toleranceMm: Number(p.toleranceMm ?? 0),
    values: (p.values && typeof p.values === "object" ? p.values : {}) as Record<string, number>,
  }));
}

function toTemplate(id: string, d: Record<string, unknown>): Template {
  return {
    id,
    name: String(d.name ?? ""),
    category: d.category as GarmentCategory,
    sizeSystem: d.sizeSystem as SizeSystem,
    sizes: Array.isArray(d.sizes) ? (d.sizes as string[]) : [],
    status: (d.status as TemplateStatus) ?? "active",
    notes: String(d.notes ?? ""),
    points: toPoints(d.points),
    updatedAt: (d.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? null,
    updatedBy: String(d.updatedBy ?? ""),
  };
}

export function parseTemplate(input: TemplateInput) {
  const parsed = measurementTemplateSchema.safeParse(input);
  if (!parsed.success) throw new AppError("VALIDATION");
  return parsed.data;
}

export function watchTemplates(db: Firestore, onData: (t: Template[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTIONS.measurementTemplates),
    (snap) => onData(snap.docs.map((d) => toTemplate(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name))),
    onError,
  );
}

export function watchTemplate(db: Firestore, id: string, onData: (t: Template | null) => void, onError: (e: unknown) => void): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.measurementTemplates, id),
    (snap) => onData(snap.exists() ? toTemplate(snap.id, snap.data()) : null),
    onError,
  );
}

export async function createTemplate(db: Firestore, actor: Actor, input: TemplateInput): Promise<string> {
  const data = parseTemplate(input);
  const ref = await addDoc(collection(db, COLLECTIONS.measurementTemplates), {
    ...data,
    createdAt: serverTimestamp(), createdBy: actor.username,
    updatedAt: serverTimestamp(), updatedBy: actor.username,
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "measurementTemplate", entityId: ref.id,
    summary: `Plantilla creada / Template created: ${data.name}`,
  });
  return ref.id;
}

export async function updateTemplate(db: Firestore, actor: Actor, id: string, input: TemplateInput) {
  const data = parseTemplate(input);
  await updateDoc(doc(db, COLLECTIONS.measurementTemplates, id), { ...data, updatedAt: serverTimestamp(), updatedBy: actor.username });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "measurementTemplate", entityId: id,
    summary: `Plantilla editada / Template updated: ${data.name}`,
  });
}

export async function deleteTemplate(db: Firestore, actor: Actor, id: string, name: string) {
  await deleteDoc(doc(db, COLLECTIONS.measurementTemplates, id));
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "delete", entityType: "measurementTemplate", entityId: id,
    summary: `Plantilla eliminada / Template deleted: ${name}`,
  });
}
