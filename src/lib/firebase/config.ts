/**
 * Configuración pública de Firebase, leída de variables de entorno.
 *
 * Cada entorno (desarrollo / producción) tiene sus propios valores:
 *  - Local: archivo .env.local (no se sube a GitHub).
 *  - Firebase App Hosting: apphosting.yaml + apphosting.<entorno>.yaml.
 *
 * Estos valores identifican el proyecto de Firebase; NO son secretos.
 * La seguridad real la dan Authentication, Security Rules y App Check.
 */
import { z } from "zod";

export const APP_ENVS = ["development", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

const publicConfigSchema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().min(1),
  storageBucket: z.string().min(1),
  messagingSenderId: z.string().min(1),
  appId: z.string().min(1),
});

export type FirebasePublicConfig = z.infer<typeof publicConfigSchema>;

/** Proyecto ficticio para los emuladores: el prefijo "demo-" impide tocar proyectos reales. */
export const EMULATOR_PROJECT_ID = "demo-trco-spec-manager";

// Next.js solo incluye en el navegador las variables NEXT_PUBLIC_* escritas literalmente,
// por eso se leen una por una (no con process.env[nombre]).
function readRawEnv() {
  return {
    appEnv: process.env.NEXT_PUBLIC_APP_ENV,
    useEmulators: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS,
    recaptchaSiteKey: process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY,
    firebase: {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    },
  };
}

export type ResolvedFirebaseEnv = {
  appEnv: AppEnv;
  useEmulators: boolean;
  recaptchaSiteKey?: string;
  /** null = Firebase todavía no está configurado para este entorno. */
  firebase: FirebasePublicConfig | null;
};

/**
 * Valida y devuelve la configuración. Reglas de seguridad:
 *  - Los emuladores NUNCA se permiten con NEXT_PUBLIC_APP_ENV=production.
 *  - Con emuladores se usa un proyecto "demo-" aunque falten las claves reales.
 */
export function resolveFirebaseEnv(raw: ReturnType<typeof readRawEnv> = readRawEnv()): ResolvedFirebaseEnv {
  const appEnv: AppEnv = raw.appEnv === "production" ? "production" : "development";
  const useEmulators = raw.useEmulators === "true";

  if (useEmulators && appEnv === "production") {
    throw new Error(
      "No se pueden usar emuladores en producción / Emulators cannot be used in production",
    );
  }

  const parsed = publicConfigSchema.safeParse(raw.firebase);
  let firebase: FirebasePublicConfig | null = parsed.success ? parsed.data : null;

  if (useEmulators) {
    firebase = {
      apiKey: "demo-api-key",
      authDomain: `${EMULATOR_PROJECT_ID}.firebaseapp.com`,
      projectId: EMULATOR_PROJECT_ID,
      storageBucket: `${EMULATOR_PROJECT_ID}.appspot.com`,
      messagingSenderId: "0",
      appId: "demo-app",
    };
  }

  return {
    appEnv,
    useEmulators,
    recaptchaSiteKey: raw.recaptchaSiteKey || undefined,
    firebase,
  };
}

export const EMULATOR_HOSTS = {
  auth: "http://127.0.0.1:9099",
  firestore: { host: "127.0.0.1", port: 8080 },
  storage: { host: "127.0.0.1", port: 9199 },
} as const;
