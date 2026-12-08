/**
 * Registro de actividades — SOLO SERVIDOR.
 * Las Security Rules impiden que el navegador escriba o modifique estos registros.
 */
import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { activityLogSchema } from "@/lib/domain/schemas";
import { COLLECTIONS } from "@/lib/domain/paths";
import { adminDb } from "@/lib/firebase/admin";

type ActivityInput = Parameters<typeof activityLogSchema.parse>[0];

export async function logActivity(entry: ActivityInput): Promise<void> {
  const data = activityLogSchema.parse(entry);
  await adminDb()
    .collection(COLLECTIONS.activityLogs)
    .add({ ...data, at: FieldValue.serverTimestamp() });
}
