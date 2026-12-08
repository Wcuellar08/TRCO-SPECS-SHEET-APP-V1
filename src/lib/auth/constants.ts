/**
 * Nombre de la cookie de sesión. Se usa "__session" porque es el único nombre
 * que Firebase Hosting / App Hosting deja pasar al servidor a través de su CDN.
 */
export const SESSION_COOKIE = "__session";

/** Duración de la sesión: 5 días (máximo permitido por Firebase: 14). */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5;

/** Rutas que se pueden ver sin iniciar sesión (después del idioma: /es/login). */
export const PUBLIC_PATHS = ["/login"] as const;

export function isPublicPath(pathWithoutLocale: string): boolean {
  return PUBLIC_PATHS.some((p) => pathWithoutLocale === p || pathWithoutLocale.startsWith(`${p}/`));
}

/**
 * Valida el destino después de iniciar sesión para evitar redirecciones a otros sitios
 * ("open redirect"). Solo se aceptan rutas internas como "/es/prendas".
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
