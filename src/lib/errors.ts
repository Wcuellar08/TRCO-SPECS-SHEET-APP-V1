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
