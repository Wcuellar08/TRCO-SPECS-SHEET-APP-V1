/**
 * Crea usuarios de prueba en Firebase Emulator Suite (SOLO LOCAL).
 *
 * Seguridad: este script se niega a ejecutarse si no está conectado a los emuladores
 * y si el proyecto no empieza con "demo-". Nunca puede tocar un proyecto real.
 *
 * Uso: npm run seed   (con los emuladores encendidos)
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const PROJECT_ID = "demo-trco-spec-manager";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";

if (!PROJECT_ID.startsWith("demo-")) throw new Error("Solo se permite un proyecto demo- / demo- project only");

// Contraseñas de prueba SOLO para los emuladores locales (no existen en ningún proyecto real).
// Se entra con usuario + contraseña; el correo interno sigue el formato de src/lib/auth/username.ts.
const DOMAIN = "trco-spec-manager.firebaseapp.com";
const USERS = [
  { username: "admin", password: "Admin-Local-2026", displayName: "Admin TRCO", role: "admin" },
  { username: "editor", password: "Editor-Local-2026", displayName: "Editor TRCO", role: "editor" },
  { username: "viewer", password: "Viewer-Local-2026", displayName: "Visualizador TRCO", role: "viewer" },
];

initializeApp({ projectId: PROJECT_ID });
const auth = getAuth();
const db = getFirestore();

for (const u of USERS) {
  const email = `${u.username}-local001@${DOMAIN}`;
  let uid;
  try {
    uid = (await auth.getUserByEmail(email)).uid;
  } catch {
    uid = (await auth.createUser({ email, password: u.password, displayName: u.displayName })).uid;
  }
  await db.collection("users").doc(u.username).set(
    {
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      active: true,
      locale: "es",
      uid,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: "seed",
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: "seed",
    },
    { merge: true },
  );
  await db.collection("logins").doc(u.username).set({ email });
  console.log(`✔ ${u.role.padEnd(6)} ${u.username}  /  ${u.password}  (uid ${uid})`);
}
await db.collection("config").doc("setup").set({ adminUsername: "admin", at: FieldValue.serverTimestamp() });
console.log("Usuarios de prueba listos / Test users ready.");
