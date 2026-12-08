/**
 * Gestión de usuarios — SOLO SERVIDOR.
 *
 * Fuente de verdad:
 *  - Firebase Authentication: cuenta, contraseña, desactivación y rol (custom claim).
 *  - Firestore `users/{uid}`: copia del perfil para mostrar listas.
 * Cada cambio de rol o desactivación REVOCA las sesiones del usuario,
 * para que el cambio tenga efecto inmediato.
 */
import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { COLLECTIONS } from "@/lib/domain/paths";
import type { Role } from "@/lib/domain/schemas";
import { AppError } from "@/lib/errors";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export type UserListItem = {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  active: boolean;
};

export async function listUsers(): Promise<UserListItem[]> {
  const snap = await adminDb().collection(COLLECTIONS.users).orderBy("email").limit(500).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      email: data.email,
      displayName: data.displayName,
      role: data.role,
      active: data.active,
    };
  });
}

/** Cuenta administradores activos (para no dejar la app sin administrador). */
async function countActiveAdmins(): Promise<number> {
  const snap = await adminDb()
    .collection(COLLECTIONS.users)
    .where("role", "==", "admin")
    .where("active", "==", true)
    .count()
    .get();
  return snap.data().count;
}

export async function createUser(
  input: { email: string; displayName: string; role: Role; password: string },
  actorUid: string,
): Promise<string> {
  const auth = adminAuth();
  let uid: string;
  try {
    const record = await auth.createUser({
      email: input.email,
      password: input.password,
      displayName: input.displayName,
      emailVerified: false,
      disabled: false,
    });
    uid = record.uid;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "auth/email-already-exists") throw new AppError("EMAIL_IN_USE");
    if (code === "auth/invalid-password") throw new AppError("WEAK_PASSWORD");
    throw error;
  }

  await auth.setCustomUserClaims(uid, { role: input.role });
  await adminDb()
    .collection(COLLECTIONS.users)
    .doc(uid)
    .set({
      email: input.email,
      displayName: input.displayName,
      role: input.role,
      active: true,
      locale: "es",
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actorUid,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: actorUid,
    });
  return uid;
}

async function getUserDoc(uid: string) {
  const snap = await adminDb().collection(COLLECTIONS.users).doc(uid).get();
  if (!snap.exists) throw new AppError("NOT_FOUND");
  return snap.data() as { role: Role; active: boolean; email: string };
}

export async function changeRole(uid: string, role: Role, actorUid: string): Promise<{ email: string; from: Role }> {
  if (uid === actorUid) throw new AppError("CANNOT_MODIFY_SELF");
  const current = await getUserDoc(uid);
  if (current.role === "admin" && role !== "admin" && current.active && (await countActiveAdmins()) <= 1) {
    throw new AppError("LAST_ADMIN");
  }
  const auth = adminAuth();
  await auth.setCustomUserClaims(uid, { role });
  await auth.revokeRefreshTokens(uid);
  await adminDb().collection(COLLECTIONS.users).doc(uid).update({
    role,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actorUid,
  });
  return { email: current.email, from: current.role };
}

export async function setActive(uid: string, active: boolean, actorUid: string): Promise<{ email: string }> {
  if (uid === actorUid) throw new AppError("CANNOT_MODIFY_SELF");
  const current = await getUserDoc(uid);
  if (!active && current.role === "admin" && current.active && (await countActiveAdmins()) <= 1) {
    throw new AppError("LAST_ADMIN");
  }
  const auth = adminAuth();
  await auth.updateUser(uid, { disabled: !active });
  if (!active) await auth.revokeRefreshTokens(uid);
  await adminDb().collection(COLLECTIONS.users).doc(uid).update({
    active,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actorUid,
  });
  return { email: current.email };
}
