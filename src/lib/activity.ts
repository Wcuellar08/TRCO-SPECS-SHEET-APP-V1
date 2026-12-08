/**
 * Registro de actividades desde el navegador.
 * Las Security Rules solo permiten crear registros con el correo del propio usuario
 * y la hora del servidor; nadie puede editarlos ni borrarlos, y solo el Administrador los lee.
 */
import { addDoc, collection, serverTimestamp, type Firestore } from "firebase/firestore";

import { COLLECTIONS } from "@/lib/domain/paths";
import { activityLogSchema } from "@/lib/domain/schemas";

type ActivityInput = Parameters<typeof activityLogSchema.parse>[0];

export async function logActivity(db: Firestore, entry: ActivityInput): Promise<void> {
  const data = activityLogSchema.parse(entry);
  try {
    await addDoc(collection(db, COLLECTIONS.activityLogs), { ...data, at: serverTimestamp() });
  } catch (error) {
    // El registro nunca debe impedir que el usuario trabaje.
    console.warn("[activityLogs]", error);
  }
}
