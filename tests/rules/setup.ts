import { readFileSync } from "node:fs";

import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";

export const PROJECT_ID = "demo-trco-spec-manager";

export async function createEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync("storage.rules", "utf8"), host: "127.0.0.1", port: 9199 },
  });
}

/** Perfiles de prueba en users/{usuario}. */
export const PROFILES = {
  admin: { role: "admin", active: true },
  editor: { role: "editor", active: true },
  viewer: { role: "viewer", active: true },
  inactive: { role: "editor", active: false },
} as const;

/** `stranger` tiene cuenta de Firebase pero ningún usuario en la app. */
export type Who = keyof typeof PROFILES | "stranger";

export const DOMAIN = "trco-spec-manager.firebaseapp.com";
/** Correo interno con el formato de la app ({usuario}-{8 caracteres}@dominio). */
export const authEmail = (username: string, suffix = "abcd1234") => `${username}-${suffix}@${DOMAIN}`;
export const uidOf = (who: string) => `${who}-uid`;

export async function seedProfiles(env: RulesTestEnvironment) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [who, p] of Object.entries(PROFILES)) {
      await setDoc(doc(ctx.firestore(), "users", who), {
        username: who,
        displayName: who,
        role: p.role,
        active: p.active,
        locale: "es",
        uid: uidOf(who),
      });
    }
    await setDoc(doc(ctx.firestore(), "config/setup"), { adminUsername: "admin" });
  });
}

/** Sesión iniciada con la cuenta unida al usuario `who`. */
export function as(env: RulesTestEnvironment, who: Who) {
  return env.authenticatedContext(uidOf(who), { email: authEmail(who) });
}

/** Sesión con una cuenta cualquiera (uid y correo a elección). */
export function asAccount(env: RulesTestEnvironment, uid: string, email: string) {
  return env.authenticatedContext(uid, { email });
}
