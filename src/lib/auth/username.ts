/**
 * Acceso con NOMBRE DE USUARIO (decisión de William, 2026-12-07): sin correos.
 *
 * Firebase Authentication necesita algo con forma de correo, así que la app crea uno
 * interno e invisible: `{usuario}-{sufijo}@trco-spec-manager.firebaseapp.com`.
 * Ese dominio pertenece al propio proyecto de Firebase y la app nunca envía correos.
 * El sufijo aleatorio cambia cada vez que la persona usa un código de invitación nuevo
 * (por ejemplo, si olvidó su contraseña), así la cuenta anterior deja de servir.
 *
 * Las Security Rules (firestore.rules) repiten estas mismas reglas; si cambias algo
 * aquí, cámbialo también allá.
 */

export const AUTH_EMAIL_DOMAIN = "trco-spec-manager.firebaseapp.com";

/** 2 a 30 caracteres: minúsculas, números, punto o guion bajo. Empieza con letra o número. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{1,29}$/;

/** Código de invitación: 10 caracteres sin letras confusas (sin 0/O, 1/I/L). */
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_PATTERN = /^[A-HJKMNP-Z2-9]{10}$/;

const SUFFIX_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}

/** Acepta el código con espacios, guiones o minúsculas ("abcde-fghjk"). */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}

/** "ABCDEFGHJK" -> "ABCDE-FGHJK" para que sea fácil de dictar. */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

function randomString(alphabet: string, length: number): string {
  // Rechazo de valores sesgados para que todos los caracteres tengan la misma probabilidad.
  const limit = 256 - (256 % alphabet.length);
  let out = "";
  while (out.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length * 2));
    for (const b of bytes) {
      if (b < limit && out.length < length) out += alphabet[b % alphabet.length];
    }
  }
  return out;
}

export function generateInviteCode(): string {
  return randomString(INVITE_ALPHABET, 10);
}

/** Correo interno de Firebase Authentication para un usuario. */
export function authEmailFor(username: string, suffix = randomString(SUFFIX_ALPHABET, 8)): string {
  return `${username}-${suffix}@${AUTH_EMAIL_DOMAIN}`;
}

/** Usuario a partir del correo interno; null si no es un correo de la app. */
export function usernameFromAuthEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const match = /^([a-z0-9][a-z0-9._]{1,29})-[a-z0-9]{8}@(.+)$/.exec(email.toLowerCase());
  if (!match || match[2] !== AUTH_EMAIL_DOMAIN) return null;
  return match[1];
}
