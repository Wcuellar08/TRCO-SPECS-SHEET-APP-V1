/**
 * Valida el destino después de iniciar sesión para evitar redirecciones a otros sitios
 * ("open redirect"). Solo se aceptan rutas internas como "/es/admin/users/".
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

