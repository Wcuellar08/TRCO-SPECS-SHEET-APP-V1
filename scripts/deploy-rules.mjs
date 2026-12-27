/**
 * Publica firestore.rules en el proyecto real de Firebase (lo usa GitHub Actions).
 *
 * Así William no tiene que copiar y pegar las reglas en la consola cada vez.
 * La credencial es una cuenta de servicio guardada como SECRETO de GitHub
 * (FIREBASE_SERVICE_ACCOUNT). Nunca se guarda en el repositorio.
 */
import { readFileSync } from "node:fs";

import { cert, initializeApp } from "firebase-admin/app";
import { getSecurityRules } from "firebase-admin/security-rules";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) {
  console.log("Sin FIREBASE_SERVICE_ACCOUNT: no se publican reglas / No credentials: rules not deployed.");
  process.exit(0);
}

const account = JSON.parse(raw);
const PROJECT_ID = "trco-spec-manager";
if (account.project_id !== PROJECT_ID) throw new Error(`La cuenta de servicio no es de ${PROJECT_ID}`);

initializeApp({ credential: cert(account), projectId: PROJECT_ID });
const source = readFileSync("firestore.rules", "utf8");
const ruleset = await getSecurityRules().releaseFirestoreRulesetFromSource(source);
console.log(`✔ Reglas de Firestore publicadas / Firestore rules released: ${ruleset.name}`);
