/**
 * Cuentas con nombre de usuario + código de invitación (sin correos).
 * Ver src/lib/auth/username.ts y firestore.rules: las reglas son las que de verdad
 * deciden; estas funciones solo hacen los pasos en el orden correcto.
 */
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

import { logActivity } from "@/lib/activity";
import { COLLECTIONS } from "@/lib/domain/paths";
import type { Role } from "@/lib/domain/schemas";
import { AppError } from "@/lib/errors";

import { mapFirebaseAuthError } from "./client-errors";
import { authEmailFor, generateInviteCode, isValidUsername, normalizeInviteCode, normalizeUsername, INVITE_PATTERN } from "./username";

export const MIN_PASSWORD = 8;

function checkPassword(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD) throw new AppError("WEAK_PASSWORD");
  if (password !== confirm) throw new AppError("PASSWORD_MISMATCH");
}

function checkUsername(input: string): string {
  const username = normalizeUsername(input);
  if (!isValidUsername(username)) throw new AppError("INVALID_USERNAME");
  return username;
}

async function createAuthAccount(auth: Auth, username: string, password: string): Promise<User> {
  try {
    return (await createUserWithEmailAndPassword(auth, authEmailFor(username), password)).user;
  } catch (error) {
    throw new AppError(mapFirebaseAuthError((error as { code?: string }).code));
  }
}

/** Si algo falla después de crear la cuenta de Firebase, se borra para no dejar basura. */
async function discard(user: User) {
  try {
    await deleteUser(user);
  } catch {
    // Sin consecuencias: una cuenta sin usuario unido no tiene acceso a nada.
  }
}

/** ¿La app ya tiene su primer Administrador? */
export async function isSetupDone(db: Firestore): Promise<boolean> {
  return (await getDoc(doc(db, COLLECTIONS.config, "setup"))).exists();
}

/** Iniciar sesión con usuario y contraseña. */
export async function signInWithUsername(auth: Auth, db: Firestore, usernameInput: string, password: string) {
  const username = normalizeUsername(usernameInput);
  if (!isValidUsername(username) || !password) throw new AppError("INVALID_CREDENTIALS");
  const login = await getDoc(doc(db, COLLECTIONS.logins, username));
  const email = login.data()?.email;
  if (typeof email !== "string") throw new AppError("INVALID_CREDENTIALS");
  let user: User;
  try {
    user = (await signInWithEmailAndPassword(auth, email, password)).user;
  } catch (error) {
    throw new AppError(mapFirebaseAuthError((error as { code?: string }).code));
  }
  await logActivity(db, {
    actorUid: user.uid, actorUsername: username, action: "login", entityType: "user", entityId: username,
    summary: "Inicio de sesión / Sign in",
  });
}

/** Primera vez (o contraseña olvidada): usuario + código de invitación + contraseña nueva. */
export async function activateWithInvite(
  auth: Auth, db: Firestore,
  input: { username: string; code: string; password: string; confirm: string },
) {
  const username = checkUsername(input.username);
  const code = normalizeInviteCode(input.code);
  if (!INVITE_PATTERN.test(code)) throw new AppError("INVALID_INVITE");
  checkPassword(input.password, input.confirm);

  const user = await createAuthAccount(auth, username, input.password);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, COLLECTIONS.users, username), { uid: user.uid, claimCode: code, claimedAt: serverTimestamp() });
    batch.delete(doc(db, COLLECTIONS.invites, code));
    batch.set(doc(db, COLLECTIONS.logins, username), { email: user.email });
    await batch.commit();
  } catch {
    await discard(user);
    throw new AppError("INVALID_INVITE");
  }
  await logActivity(db, {
    actorUid: user.uid, actorUsername: username, action: "update", entityType: "user", entityId: username,
    summary: "Cuenta activada con código / Account activated with code",
  });
}

/** Configuración inicial: la primera persona queda como Administrador. */
export async function setupFirstAdmin(
  auth: Auth, db: Firestore,
  input: { username: string; displayName: string; password: string; confirm: string; locale: "es" | "en" },
) {
  const username = checkUsername(input.username);
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 100) throw new AppError("VALIDATION");
  checkPassword(input.password, input.confirm);
  if (await isSetupDone(db)) throw new AppError("ALREADY_SET_UP");

  const user = await createAuthAccount(auth, username, input.password);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, COLLECTIONS.users, username), {
      username, displayName, role: "admin", active: true, locale: input.locale, uid: user.uid,
      createdAt: serverTimestamp(), createdBy: username, updatedAt: serverTimestamp(), updatedBy: username,
    });
    batch.set(doc(db, COLLECTIONS.config, "setup"), { adminUsername: username, at: serverTimestamp() });
    batch.set(doc(db, COLLECTIONS.logins, username), { email: user.email });
    await batch.commit();
  } catch {
    await discard(user);
    throw new AppError("ALREADY_SET_UP");
  }
  await logActivity(db, {
    actorUid: user.uid, actorUsername: username, action: "create", entityType: "user", entityId: username,
    summary: "Configuración inicial: primer administrador / Initial setup: first administrator",
  });
}

type Actor = { uid: string; username: string };

/** Administrador: da acceso a una persona y devuelve su código de invitación. */
export async function createUserWithInvite(
  db: Firestore, actor: Actor,
  input: { username: string; displayName: string; role: Role; locale: "es" | "en" },
): Promise<string> {
  const username = checkUsername(input.username);
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 100) throw new AppError("VALIDATION");
  const code = generateInviteCode();
  await runTransaction(db, async (tx) => {
    const ref = doc(db, COLLECTIONS.users, username);
    if ((await tx.get(ref)).exists()) throw new AppError("USERNAME_TAKEN");
    tx.set(ref, {
      username, displayName, role: input.role, active: true, locale: input.locale, uid: null,
      createdAt: serverTimestamp(), createdBy: actor.username, updatedAt: serverTimestamp(), updatedBy: actor.username,
    });
    tx.set(doc(db, COLLECTIONS.invites, code), { username, createdAt: serverTimestamp(), createdBy: actor.username });
  });
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "create", entityType: "user", entityId: username,
    summary: `Acceso creado / Access granted: ${username} (${input.role})`,
  });
  return code;
}

/**
 * Administrador: código nuevo para alguien (primera vez o contraseña olvidada).
 * Anula su cuenta actual y los códigos anteriores; la persona crea una contraseña nueva.
 */
export async function regenerateInvite(db: Firestore, actor: Actor, username: string): Promise<string> {
  const code = generateInviteCode();
  const old = await getDocs(query(collection(db, COLLECTIONS.invites), where("username", "==", username)));
  const batch = writeBatch(db);
  old.forEach((d) => batch.delete(d.ref));
  batch.update(doc(db, COLLECTIONS.users, username), { uid: null, updatedAt: serverTimestamp(), updatedBy: actor.username });
  batch.set(doc(db, COLLECTIONS.invites, code), { username, createdAt: serverTimestamp(), createdBy: actor.username });
  await batch.commit();
  await logActivity(db, {
    actorUid: actor.uid, actorUsername: actor.username, action: "update", entityType: "user", entityId: username,
    summary: `Código de invitación nuevo / New invitation code: ${username}`,
  });
  return code;
}
