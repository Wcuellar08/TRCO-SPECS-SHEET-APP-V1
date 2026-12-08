import { readFileSync } from "node:fs";

import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";

export const PROJECT_ID = "demo-trco-spec-manager";

export async function createEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync("storage.rules", "utf8"), host: "127.0.0.1", port: 9199 },
  });
}

/** Usuario con un rol (custom claim), como lo asignará el servidor. */
export function asRole(env: RulesTestEnvironment, role: "admin" | "editor" | "viewer" | "none", uid = `${role}-uid`) {
  return env.authenticatedContext(uid, role === "none" ? {} : { role });
}
