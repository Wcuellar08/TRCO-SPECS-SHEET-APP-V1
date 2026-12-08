import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { as, createEnv, emailOf, seedProfiles } from "./setup";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedProfiles(env);
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "garments/g1"), { code: "HD-001" });
    await setDoc(doc(db, "specSheets/v1"), { status: "approved" });
    await setDoc(doc(db, "specSheets/v1/measurements/A"), { values: { M: 520 } });
    await setDoc(doc(db, "specSheets/v1/versions/v0001"), { status: "approved" });
    await setDoc(doc(db, "specSheets/v1/versions/v0001/measurements/A"), { values: { M: 520 } });
    await setDoc(doc(db, "activityLogs/l1"), { action: "create" });
  });
});

describe("lectura", () => {
  it("sin sesión no se lee nada", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "garments/g1")));
    await assertFails(getDoc(doc(db, "users", emailOf("admin"))));
  });

  it("con cuenta pero sin acceso registrado no se lee nada", async () => {
    await assertFails(getDoc(doc(as(env, "stranger").firestore(), "garments/g1")));
  });

  it("con correo sin verificar no se lee nada, aunque tenga rol", async () => {
    await assertFails(getDoc(doc(as(env, "admin", { verified: false }).firestore(), "garments/g1")));
  });

  it("una cuenta desactivada no lee nada", async () => {
    await assertFails(getDoc(doc(as(env, "inactive").firestore(), "garments/g1")));
  });

  it("los tres roles leen catálogo, fichas, medidas y versiones", async () => {
    for (const who of ["admin", "editor", "viewer"] as const) {
      const db = as(env, who).firestore();
      await assertSucceeds(getDoc(doc(db, "garments/g1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/measurements/A")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/versions/v0001/measurements/A")));
    }
  });

  it("cada usuario lee su propio acceso; solo el Administrador lee la lista", async () => {
    await assertSucceeds(getDoc(doc(as(env, "viewer").firestore(), "users", emailOf("viewer"))));
    await assertSucceeds(getDoc(doc(as(env, "stranger").firestore(), "users", emailOf("stranger"))));
    await assertFails(getDoc(doc(as(env, "viewer").firestore(), "users", emailOf("admin"))));
    await assertFails(getDocs(collection(as(env, "editor").firestore(), "users")));
    await assertSucceeds(getDocs(collection(as(env, "admin").firestore(), "users")));
  });

  it("solo el Administrador lee el registro de actividades", async () => {
    await assertSucceeds(getDoc(doc(as(env, "admin").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(as(env, "editor").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(as(env, "viewer").firestore(), "activityLogs/l1")));
  });

  it("colecciones desconocidas están prohibidas", async () => {
    await assertFails(getDoc(doc(as(env, "admin").firestore(), "otra/x")));
  });
});

describe("escritura del catálogo", () => {
  it("Administrador y Editor crean y editan; el Visualizador no", async () => {
    await assertSucceeds(setDoc(doc(as(env, "editor").firestore(), "garments/g2"), { code: "X" }));
    await assertSucceeds(updateDoc(doc(as(env, "admin").firestore(), "garments/g1"), { code: "Y" }));
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "garments/g3"), { code: "Z" }));
    await assertFails(updateDoc(doc(as(env, "viewer").firestore(), "garments/g1"), { code: "Z" }));
    await assertFails(setDoc(doc(as(env, "inactive").firestore(), "garments/g4"), { code: "Z" }));
  });

  it("solo el Administrador elimina", async () => {
    await assertFails(deleteDoc(doc(as(env, "editor").firestore(), "garments/g1")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "garments/g1")));
  });

  it("las versiones aprobadas son inmutables y solo el Administrador las crea", async () => {
    const admin = as(env, "admin").firestore();
    await assertFails(updateDoc(doc(admin, "specSheets/v1/versions/v0001"), { status: "draft" }));
    await assertFails(deleteDoc(doc(admin, "specSheets/v1/versions/v0001")));
    await assertFails(setDoc(doc(admin, "specSheets/v1/versions/v0001"), { status: "x" }));
    await assertFails(updateDoc(doc(admin, "specSheets/v1/versions/v0001/measurements/A"), { values: { M: 1 } }));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "specSheets/v1/versions/v0002"), { status: "approved" }));
    await assertSucceeds(setDoc(doc(admin, "specSheets/v1/versions/v0002"), { status: "approved" }));
  });
});

describe("gestión de accesos", () => {
  const newUser = (email: string, role = "editor") => ({ email, displayName: "Nueva", role, active: true, locale: "es" });

  it("solo el Administrador da accesos", async () => {
    await assertSucceeds(setDoc(doc(as(env, "admin").firestore(), "users", "nueva@trco.test"), newUser("nueva@trco.test")));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "users", "otra@trco.test"), newUser("otra@trco.test")));
    await assertFails(setDoc(doc(as(env, "stranger").firestore(), "users", emailOf("stranger")), newUser(emailOf("stranger"), "admin")));
  });

  it("rechaza roles inválidos, correos que no coinciden y campos extra", async () => {
    const db = as(env, "admin").firestore();
    await assertFails(setDoc(doc(db, "users", "a@trco.test"), newUser("a@trco.test", "owner")));
    await assertFails(setDoc(doc(db, "users", "b@trco.test"), newUser("c@trco.test")));
    await assertFails(setDoc(doc(db, "users", "d@trco.test"), { ...newUser("d@trco.test"), superpoder: true }));
  });

  it("nadie se cambia su propio rol (ni el Administrador) ni se desactiva", async () => {
    await assertFails(updateDoc(doc(as(env, "viewer").firestore(), "users", emailOf("viewer")), { role: "admin" }));
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "users", emailOf("admin")), { role: "viewer" }));
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "users", emailOf("admin")), { active: false }));
  });

  it("el Administrador cambia el rol y desactiva a otros", async () => {
    const db = as(env, "admin").firestore();
    await assertSucceeds(updateDoc(doc(db, "users", emailOf("viewer")), { role: "editor" }));
    await assertSucceeds(updateDoc(doc(db, "users", emailOf("editor")), { active: false }));
    await assertFails(updateDoc(doc(db, "users", emailOf("editor")), { email: "x@trco.test" }));
  });

  it("al desactivar a alguien pierde el acceso de inmediato", async () => {
    await updateDoc(doc(as(env, "admin").firestore(), "users", emailOf("editor")), { active: false });
    await assertFails(getDoc(doc(as(env, "editor").firestore(), "garments/g1")));
  });

  it("nadie borra accesos", async () => {
    await assertFails(deleteDoc(doc(as(env, "admin").firestore(), "users", emailOf("viewer"))));
  });
});

describe("registro de actividades", () => {
  const entry = (who: "editor" | "viewer") => ({
    actorUid: `${who}-uid`, actorEmail: emailOf(who), action: "login", entityType: "user",
    entityId: `${who}-uid`, summary: "Inicio de sesión", at: serverTimestamp(),
  });

  it("cada usuario registra sus propias acciones con la hora del servidor", async () => {
    await assertSucceeds(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), entry("viewer")));
  });

  it("no se puede registrar a nombre de otra persona ni con otra hora", async () => {
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), entry("editor")));
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), { ...entry("viewer"), at: new Date(2000, 1, 1) }));
  });

  it("nadie edita ni borra registros", async () => {
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "activityLogs/l1"), { action: "x" }));
    await assertFails(deleteDoc(doc(as(env, "admin").firestore(), "activityLogs/l1")));
  });
});
