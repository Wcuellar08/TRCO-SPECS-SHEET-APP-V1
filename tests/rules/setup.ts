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

/** Perfiles de prueba en users/{correo}. */
export const PROFILES = {
  admin: { role: "admin", active: true },
  editor: { role: "editor", active: true },
  viewer: { role: "viewer", active: true },
  inactive: { role: "editor", active: false },
} as const;

export type Who = keyof typeof PROFILES | "stranger";

export const emailOf = (who: Who) => `${who}@trco.test`;

export async function seedProfiles(env: RulesTestEnvironment) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [who, p] of Object.entries(PROFILES)) {
      await setDoc(doc(ctx.firestore(), "users", emailOf(who as Who)), {
        email: emailOf(who as Who),
        displayName: who,
        role: p.role,
        active: p.active,
        locale: "es",
      });
    }
  });
}

/** Usuario con sesión iniciada. `stranger` tiene cuenta pero ningún acceso registrado. */
export function as(env: RulesTestEnvironment, who: Who, { verified = true } = {}) {
  return env.authenticatedContext(`${who}-uid`, { email: emailOf(who), email_verified: verified });
}
