/**
 * Permisos por rol (fuente única de verdad).
 *
 * La interfaz usa esta tabla para OCULTAR botones, pero la seguridad real está en
 * el servidor: cada acción vuelve a comprobar el permiso con `can()` antes de
 * hacer cualquier cambio, y las Security Rules bloquean el acceso directo.
 */
import type { Role } from "@/lib/domain/schemas";

export const PERMISSIONS = {
  /** Consultar prendas, diseños, fichas y PDF. */
  "catalog.read": ["admin", "editor", "viewer"],
  /** Descargar documentos autorizados. */
  "files.download": ["admin", "editor", "viewer"],
  /** Crear y editar prendas y variantes. */
  "garments.write": ["admin", "editor"],
  /** Crear y editar diseños. */
  "artworks.write": ["admin", "editor"],
  /** Crear y editar plantillas de medición. */
  "templates.write": ["admin", "editor"],
  /** Crear fichas técnicas y registrar medidas. */
  "specSheets.write": ["admin", "editor"],
  /** Subir archivos. */
  "files.upload": ["admin", "editor"],
  /** Registrar producción y control de calidad. */
  "production.write": ["admin", "editor"],
  /** Aprobar y archivar versiones de fichas. */
  "specSheets.approve": ["admin"],
  /** Eliminar registros. */
  "records.delete": ["admin"],
  /** Gestionar usuarios, roles y permisos. */
  "users.manage": ["admin"],
  /** Ver el registro de actividades completo. */
  "activity.read": ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
