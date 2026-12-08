/**
 * Errores de la aplicación.
 *
 * Requisito de TRCO: todo mensaje de error debe existir en español e inglés.
 * Cada error tiene un código estable (útil para registros y soporte) y su texto
 * en ambos idiomas. La interfaz muestra el idioma activo.
 */
import type { Locale } from "@/i18n/config";

export type BilingualMessage = { es: string; en: string };

export const ERROR_MESSAGES = {
  UNKNOWN: {
    es: "Ocurrió un error inesperado. Inténtalo de nuevo.",
    en: "An unexpected error occurred. Please try again.",
  },
  UNAUTHENTICATED: {
    es: "Debes iniciar sesión para continuar.",
    en: "You must sign in to continue.",
  },
  FORBIDDEN: {
    es: "No tienes permiso para realizar esta acción.",
    en: "You do not have permission to perform this action.",
  },
  NOT_FOUND: {
    es: "El elemento solicitado no existe.",
    en: "The requested item does not exist.",
  },
  VALIDATION: {
    es: "Revisa los datos del formulario.",
    en: "Please review the form data.",
  },
  INVALID_FILE_TYPE: {
    es: "Tipo de archivo no permitido.",
    en: "File type not allowed.",
  },
  FIREBASE_NOT_CONFIGURED: {
    es: "Firebase no está configurado para este entorno.",
    en: "Firebase is not configured for this environment.",
  },
  INVALID_CREDENTIALS: {
    es: "Correo o contraseña incorrectos.",
    en: "Incorrect email or password.",
  },
  USER_DISABLED: {
    es: "Tu cuenta está desactivada. Contacta a un administrador.",
    en: "Your account is disabled. Contact an administrator.",
  },
  SESSION_EXPIRED: {
    es: "Tu sesión expiró. Inicia sesión de nuevo.",
    en: "Your session has expired. Please sign in again.",
  },
  TOO_MANY_ATTEMPTS: {
    es: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    en: "Too many attempts. Wait a few minutes and try again.",
  },
  EMAIL_IN_USE: {
    es: "Ya existe un usuario con ese correo.",
    en: "A user with that email already exists.",
  },
  WEAK_PASSWORD: {
    es: "La contraseña debe tener al menos 10 caracteres.",
    en: "The password must be at least 10 characters long.",
  },
  LAST_ADMIN: {
    es: "Debe quedar al menos un administrador activo.",
    en: "At least one active administrator must remain.",
  },
  CANNOT_MODIFY_SELF: {
    es: "No puedes cambiar tu propio rol ni desactivar tu propia cuenta.",
    en: "You cannot change your own role or disable your own account.",
  },
  NETWORK: {
    es: "No hay conexión con el servidor.",
    en: "Cannot reach the server.",
  },
} as const satisfies Record<string, BilingualMessage>;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly messages: BilingualMessage;

  constructor(code: ErrorCode, messages: BilingualMessage = ERROR_MESSAGES[code]) {
    // El mensaje técnico interno combina ambos idiomas para los registros.
    super(`[${code}] ${messages.es} / ${messages.en}`);
    this.name = "AppError";
    this.code = code;
    this.messages = messages;
  }

  /** Mensaje para mostrar al usuario en el idioma activo. */
  localized(locale: Locale): string {
    return this.messages[locale];
  }
}

/** Convierte cualquier error en un mensaje legible para el usuario. */
export function toUserMessage(error: unknown, locale: Locale): string {
  if (error instanceof AppError) return error.localized(locale);
  return ERROR_MESSAGES.UNKNOWN[locale];
}
