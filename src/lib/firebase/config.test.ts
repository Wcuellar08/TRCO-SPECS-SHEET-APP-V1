import { describe, expect, it } from "vitest";

import { EMULATOR_PROJECT_ID, resolveFirebaseEnv } from "./config";

const full = {
  apiKey: "k",
  authDomain: "p.firebaseapp.com",
  projectId: "trco-spec-manager-dev",
  storageBucket: "p.firebasestorage.app",
  messagingSenderId: "1",
  appId: "1:1:web:1",
};
const empty = { apiKey: undefined, authDomain: undefined, projectId: undefined, storageBucket: undefined, messagingSenderId: undefined, appId: undefined };

describe("resolveFirebaseEnv", () => {
  it("sin variables: entorno de desarrollo y Firebase sin configurar (la app no se rompe)", () => {
    const env = resolveFirebaseEnv({ appEnv: undefined, useEmulators: undefined, recaptchaSiteKey: undefined, firebase: empty });
    expect(env.appEnv).toBe("development");
    expect(env.firebase).toBeNull();
  });

  it("con todas las variables usa el proyecto indicado", () => {
    const env = resolveFirebaseEnv({ appEnv: "development", useEmulators: "false", recaptchaSiteKey: "", firebase: full });
    expect(env.firebase?.projectId).toBe("trco-spec-manager-dev");
    expect(env.recaptchaSiteKey).toBeUndefined();
  });

  it("los emuladores siempre usan un proyecto demo-, nunca uno real", () => {
    const env = resolveFirebaseEnv({ appEnv: "development", useEmulators: "true", recaptchaSiteKey: undefined, firebase: full });
    expect(env.firebase?.projectId).toBe(EMULATOR_PROJECT_ID);
    expect(EMULATOR_PROJECT_ID.startsWith("demo-")).toBe(true);
  });

  it("prohíbe emuladores en producción", () => {
    expect(() =>
      resolveFirebaseEnv({ appEnv: "production", useEmulators: "true", recaptchaSiteKey: undefined, firebase: full }),
    ).toThrow(/producción/);
  });
});
