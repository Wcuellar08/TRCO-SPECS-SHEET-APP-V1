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
    es: "Usuario o contraseña incorrectos.",
    en: "Incorrect username or password.",
  },
  USER_DISABLED: {
    es: "Tu cuenta está desactivada. Contacta a un administrador.",
    en: "Your account is disabled. Contact an administrator.",
  },
  TOO_MANY_ATTEMPTS: {
    es: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    en: "Too many attempts. Wait a few minutes and try again.",
  },
  CODE_TAKEN: {
    es: "Ese código ya existe. Usa otro.",
    en: "That code already exists. Use another one.",
  },
  HAS_VARIANTS: {
    es: "Primero elimina los colores de esta prenda.",
    en: "Delete this garment's colors first.",
  },
  SHEET_EXISTS: {
    es: "Este color ya tiene ficha técnica.",
    en: "This color already has a spec sheet.",
  },
  HAS_VERSIONS: {
    es: "Esta ficha tiene versiones aprobadas y no se puede eliminar.",
    en: "This spec sheet has approved versions and can't be deleted.",
  },
  APPROVED_LOCKED: {
    es: "Solo el Administrador puede aprobar fichas.",
    en: "Only the Administrator can approve spec sheets.",
  },
  HAS_PHOTOS: {
    es: "Primero elimina las fotos de este color.",
    en: "Delete this color's photos first.",
  },
  PNG_INVALID: {
    es: "El diseño debe ser un archivo PNG (hasta 200 MB).",
    en: "The artwork must be a PNG file (up to 200 MB).",
  },
  PNG_TOO_BIG_FOR_DEVICE: {
    es: "Este dispositivo no pudo procesar un PNG tan grande. Inténtalo desde la computadora.",
    en: "This device could not process such a large PNG. Try from a computer.",
  },
  FILE_INCOMPLETE: {
    es: "El archivo está incompleto (la subida se interrumpió). Elimina este diseño y súbelo de nuevo.",
    en: "The file is incomplete (the upload was interrupted). Delete this artwork and upload it again.",
  },
  IMAGE_INVALID: {
    es: "Solo se aceptan fotos PNG, JPG o JPEG de hasta 25 MB.",
    en: "Only PNG, JPG or JPEG photos up to 25 MB are allowed.",
  },
  USERNAME_TAKEN: {
    es: "Ese nombre de usuario ya existe.",
    en: "That username already exists.",
  },
  INVALID_USERNAME: {
    es: "Usuario inválido: usa de 2 a 30 letras minúsculas, números, punto o guion bajo (sin espacios ni acentos).",
    en: "Invalid username: use 2 to 30 lowercase letters, numbers, dots or underscores (no spaces or accents).",
  },
  INVALID_INVITE: {
    es: "El usuario o el código de invitación no son correctos, o el código ya se usó. Pide uno nuevo a tu administrador.",
    en: "The username or invitation code is incorrect, or the code was already used. Ask your administrator for a new one.",
  },
  WEAK_PASSWORD: {
    es: "La contraseña debe tener al menos 8 caracteres.",
    en: "The password must be at least 8 characters long.",
  },
  PASSWORD_MISMATCH: {
    es: "Las contraseñas no coinciden.",
    en: "The passwords do not match.",
  },
  ALREADY_SET_UP: {
    es: "La app ya tiene un administrador. Pídele un código de invitación.",
    en: "The app already has an administrator. Ask them for an invitation code.",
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
