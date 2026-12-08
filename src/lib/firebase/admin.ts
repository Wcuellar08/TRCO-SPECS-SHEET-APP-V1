/**
 * Firebase Admin SDK — SOLO SERVIDOR.
 *
 * `import "server-only"` hace que la compilación falle si alguien intenta usar
 * este archivo en el navegador. Así las credenciales administrativas nunca
 * llegan al navegador.
 *
 * Credenciales:
 *  - En Firebase App Hosting: automáticas (cuenta de servicio del backend). No hay claves en archivos.
 *  - En local con emuladores: no se necesitan credenciales.
 *  - En local contra el proyecto de desarrollo: `gcloud auth application-default login`.
 * Nunca se guarda un archivo de cuenta de servicio en el repositorio.
 */
import "server-only";

import { applicationDefault, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

import { AppError } from "@/lib/errors";

import { EMULATOR_HOSTS, resolveFirebaseEnv } from "./config";

function getAdminApp(): App {
  if (getApps().length) return getApp();

  const env = resolveFirebaseEnv();
  if (!env.firebase) throw new AppError("FIREBASE_NOT_CONFIGURED");

  if (env.useEmulators) {
    // El Admin SDK detecta los emuladores mediante estas variables.
    process.env.FIRESTORE_EMULATOR_HOST ??= `${EMULATOR_HOSTS.firestore.host}:${EMULATOR_HOSTS.firestore.port}`;
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= EMULATOR_HOSTS.auth.replace("http://", "");
    process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= `${EMULATOR_HOSTS.storage.host}:${EMULATOR_HOSTS.storage.port}`;
    return initializeApp({ projectId: env.firebase.projectId, storageBucket: env.firebase.storageBucket });
  }

  return initializeApp({
    credential: applicationDefault(),
    projectId: env.firebase.projectId,
    storageBucket: env.firebase.storageBucket,
  });
}

export function adminAuth() {
  return getAuth(getAdminApp());
}
export function adminDb() {
  return getFirestore(getAdminApp());
}
export function adminStorage() {
  return getStorage(getAdminApp());
}
