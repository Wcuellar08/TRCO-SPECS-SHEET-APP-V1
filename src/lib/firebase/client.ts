/**
 * Firebase en el NAVEGADOR (Firebase JS SDK).
 *
 * La app se publica en GitHub Pages (sin servidor), así que el navegador habla
 * directamente con Firebase. La seguridad la aplican las Security Rules
 * (firestore.rules y storage.rules), que Firebase evalúa en sus servidores.
 */
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

import { AppError } from "@/lib/errors";

import { EMULATOR_HOSTS, resolveFirebaseEnv } from "./config";

type ClientServices = { app: FirebaseApp; auth: Auth; db: Firestore; storage: FirebaseStorage };

let services: ClientServices | null = null;

/** Devuelve los servicios de Firebase del navegador (se crean una sola vez). */
export function getFirebaseClient(): ClientServices {
  if (services) return services;
  if (typeof window === "undefined") {
    throw new Error("firebase/client solo se usa en el navegador / browser only");
  }

  const env = resolveFirebaseEnv();
  if (!env.firebase) throw new AppError("FIREBASE_NOT_CONFIGURED");

  const app = getApps().length ? getApp() : initializeApp(env.firebase);

  // App Check: solo la app oficial puede hablar con Firebase.
  // En desarrollo se usa un "token de depuración" (ver FIREBASE_SETUP.md).
  if (!env.useEmulators && env.recaptchaSiteKey) {
    if (env.appEnv === "development") {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  if (env.useEmulators) {
    connectAuthEmulator(auth, EMULATOR_HOSTS.auth, { disableWarnings: true });
    connectFirestoreEmulator(db, EMULATOR_HOSTS.firestore.host, EMULATOR_HOSTS.firestore.port);
    connectStorageEmulator(storage, EMULATOR_HOSTS.storage.host, EMULATOR_HOSTS.storage.port);
  }

  services = { app, auth, db, storage };
  return services;
}
