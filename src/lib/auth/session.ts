/**
 * Sesión del usuario — SOLO SERVIDOR (capa de acceso a datos).
 *
 * Cómo funciona el inicio de sesión:
 *  1. El navegador inicia sesión con Firebase Authentication (correo y contraseña)
 *     y obtiene un "ID token" de corta duración.
 *  2. Envía ese token a /api/auth/session. El servidor lo verifica con el Admin SDK
 *     y crea una COOKIE DE SESIÓN (httpOnly: el JavaScript del navegador no puede leerla).
 *  3. En cada página o acción, el servidor verifica la cookie con `getCurrentUser()`,
 *     incluyendo si el usuario fue desactivado o si su sesión fue revocada.
 *
 * El rol del usuario viene del "custom claim" `role`, que solo el servidor asigna.
 */
import "server-only";

import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { Locale } from "@/i18n/config";
import { AppError } from "@/lib/errors";
import { adminAuth } from "@/lib/firebase/admin";
import { ROLES, type Role } from "@/lib/domain/schemas";

import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./constants";
import { can, type Permission } from "./permissions";

export type CurrentUser = {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
};

function roleFromClaims(claims: Record<string, unknown>): Role | null {
  const role = claims.role;
  return typeof role === "string" && (ROLES as readonly string[]).includes(role) ? (role as Role) : null;
}

/**
 * Crea la cookie de sesión a partir del ID token enviado por el navegador.
 * Exige un inicio de sesión reciente (menos de 5 minutos) y un rol válido.
 */
export async function createSessionCookie(idToken: string): Promise<{ cookie: string; user: CurrentUser }> {
  const auth = adminAuth();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken, true);
  } catch {
    throw new AppError("INVALID_CREDENTIALS");
  }

  const signedInSecondsAgo = Date.now() / 1000 - decoded.auth_time;
  if (signedInSecondsAgo > 5 * 60) throw new AppError("SESSION_EXPIRED");

  const role = roleFromClaims(decoded);
  if (!role) throw new AppError("FORBIDDEN");

  const cookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
  const record = await auth.getUser(decoded.uid);
  return {
    cookie,
    user: {
      uid: decoded.uid,
      email: decoded.email ?? "",
      displayName: record.displayName ?? decoded.email ?? "",
      role,
    },
  };
}

/**
 * Devuelve el usuario actual, o null si no hay sesión válida.
 * Verifica firma, expiración, revocación y si la cuenta está desactivada.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!cookie) return null;

  // La verificación usa la hora actual (expiración); se indica a Next.js que es una operación por petición.
  await io();
  try {
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    const role = roleFromClaims(decoded);
    if (!role) return null;
    return {
      uid: decoded.uid,
      email: decoded.email ?? "",
      displayName: (decoded.name as string | undefined) ?? decoded.email ?? "",
      role,
    };
  } catch {
    // Cookie inválida, expirada, revocada o usuario desactivado.
    return null;
  }
}

/** Para páginas: exige sesión; si no hay, envía al inicio de sesión. */
export async function requireUser(lang: Locale): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login`);
  return user;
}

/** Para páginas: exige un permiso; si falta, envía a la página "Acceso denegado". */
export async function requirePermission(lang: Locale, permission: Permission): Promise<CurrentUser> {
  const user = await requireUser(lang);
  if (!can(user.role, permission)) redirect(`/${lang}/no-access`);
  return user;
}

/** Para acciones de servidor: exige un permiso o lanza un error bilingüe. */
export async function authorize(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED");
  if (!can(user.role, permission)) throw new AppError("FORBIDDEN");
  return user;
}
