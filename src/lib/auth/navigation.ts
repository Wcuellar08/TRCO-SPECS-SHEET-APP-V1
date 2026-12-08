/**
 * Valida el destino después de iniciar sesión para evitar redirecciones a otros sitios
 * ("open redirect"). Solo se aceptan rutas internas como "/es/admin/users/".
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

/**
 * ID del documento `users/{id}`: el correo en minúsculas.
 * Decisión (GitHub Pages, sin servidor): el Administrador registra el correo y el rol
 * en la app; las Security Rules buscan el rol con el correo verificado del usuario.
 */
export function userDocId(email: string): string {
  return email.trim().toLowerCase();
}
