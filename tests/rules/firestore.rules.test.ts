import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { asRole, createEnv } from "./setup";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  // Datos de ejemplo creados "desde el servidor" (sin reglas).
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "garments/g1"), { code: "HD-001" });
    await setDoc(doc(db, "specSheets/v1"), { status: "approved" });
    await setDoc(doc(db, "specSheets/v1/measurements/A"), { values: { M: 520 } });
    await setDoc(doc(db, "specSheets/v1/versions/v0001"), { status: "approved" });
    await setDoc(doc(db, "specSheets/v1/versions/v0001/measurements/A"), { values: { M: 520 } });
    await setDoc(doc(db, "activityLogs/l1"), { action: "create" });
    await setDoc(doc(db, "users/viewer-uid"), { role: "viewer" });
    await setDoc(doc(db, "users/editor-uid"), { role: "editor" });
  });
});

describe("Firestore: lectura", () => {
  it("sin sesión no se puede leer nada", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "garments/g1")));
    await assertFails(getDoc(doc(db, "specSheets/v1")));
  });

  it("con sesión pero sin rol no se puede leer", async () => {
    const db = asRole(env, "none").firestore();
    await assertFails(getDoc(doc(db, "garments/g1")));
  });

  it("los tres roles pueden leer catálogo, fichas, medidas y versiones", async () => {
    for (const role of ["admin", "editor", "viewer"] as const) {
      const db = asRole(env, role).firestore();
      await assertSucceeds(getDoc(doc(db, "garments/g1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/measurements/A")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/versions/v0001/measurements/A")));
    }
  });

  it("solo el Administrador lee el registro de actividades", async () => {
    await assertSucceeds(getDoc(doc(asRole(env, "admin").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(asRole(env, "editor").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(asRole(env, "viewer").firestore(), "activityLogs/l1")));
  });

  it("cada usuario ve su perfil; solo el Administrador ve los demás", async () => {
    await assertSucceeds(getDoc(doc(asRole(env, "viewer").firestore(), "users/viewer-uid")));
    await assertFails(getDoc(doc(asRole(env, "viewer").firestore(), "users/editor-uid")));
    await assertSucceeds(getDoc(doc(asRole(env, "admin").firestore(), "users/editor-uid")));
  });

  it("colecciones desconocidas están prohibidas", async () => {
    await assertFails(getDoc(doc(asRole(env, "admin").firestore(), "otra/x")));
  });
});

describe("Firestore: escritura desde el navegador (siempre bloqueada)", () => {
  it("nadie, ni el Administrador, escribe directo en la base de datos", async () => {
    for (const role of ["admin", "editor", "viewer"] as const) {
      const db = asRole(env, role).firestore();
      await assertFails(setDoc(doc(db, "garments/g2"), { code: "X" }));
      await assertFails(updateDoc(doc(db, "garments/g1"), { code: "Y" }));
      await assertFails(deleteDoc(doc(db, "garments/g1")));
      await assertFails(setDoc(doc(db, "specSheets/v1/measurements/A"), { values: { M: 1 } }));
    }
  });

  it("un usuario no puede cambiarse su propio rol", async () => {
    const db = asRole(env, "viewer").firestore();
    await assertFails(updateDoc(doc(db, "users/viewer-uid"), { role: "admin" }));
  });

  it("las versiones aprobadas son inmutables", async () => {
    const db = asRole(env, "admin").firestore();
    await assertFails(updateDoc(doc(db, "specSheets/v1/versions/v0001"), { status: "draft" }));
    await assertFails(deleteDoc(doc(db, "specSheets/v1/versions/v0001")));
    await assertFails(updateDoc(doc(db, "specSheets/v1/versions/v0001/measurements/A"), { values: { M: 1 } }));
  });
});
