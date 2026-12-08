import type { ErrorCode } from "@/lib/errors";

/** Traduce los códigos de error de Firebase Authentication (navegador) a errores de la app. */
export function mapFirebaseAuthError(code: string | undefined): ErrorCode {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/invalid-email":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-login-credentials":
      return "INVALID_CREDENTIALS";
    case "auth/user-disabled":
      return "USER_DISABLED";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "WEAK_PASSWORD";
    case "auth/too-many-requests":
      return "TOO_MANY_ATTEMPTS";
    case "auth/network-request-failed":
      return "NETWORK";
    default:
      return "UNKNOWN";
  }
}
