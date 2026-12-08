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
const USERS = [
  { email: "admin@trco.test", password: "Admin-Local-2026", displayName: "Admin TRCO", role: "admin" },
  { email: "editor@trco.test", password: "Editor-Local-2026", displayName: "Editor TRCO", role: "editor" },
  { email: "viewer@trco.test", password: "Viewer-Local-2026", displayName: "Visualizador TRCO", role: "viewer" },
];

initializeApp({ projectId: PROJECT_ID });
const auth = getAuth();
const db = getFirestore();

for (const u of USERS) {
  let uid;
  try {
    uid = (await auth.getUserByEmail(u.email)).uid;
  } catch {
    uid = (await auth.createUser({ email: u.email, password: u.password, displayName: u.displayName, emailVerified: true })).uid;
  }
  // El acceso se guarda con el correo como ID (ver firestore.rules).
  await db.collection("users").doc(u.email).set(
    {
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      active: true,
      locale: "es",
      createdAt: FieldValue.serverTimestamp(),
      createdBy: "seed",
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: "seed",

    },
    { merge: true },
  );
  console.log(`✔ ${u.role.padEnd(6)} ${u.email}  /  ${u.password}  (uid ${uid})`);
}
console.log("Usuarios de prueba listos / Test users ready.");
