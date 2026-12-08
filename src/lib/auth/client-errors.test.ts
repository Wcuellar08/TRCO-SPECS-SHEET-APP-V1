import { describe, expect, it } from "vitest";

import { mapFirebaseAuthError } from "./client-errors";

describe("mapFirebaseAuthError", () => {
  it("no revela si el correo existe: correo o contraseña incorrectos dan el mismo error", () => {
    expect(mapFirebaseAuthError("auth/user-not-found")).toBe("INVALID_CREDENTIALS");
    expect(mapFirebaseAuthError("auth/wrong-password")).toBe("INVALID_CREDENTIALS");
    expect(mapFirebaseAuthError("auth/invalid-credential")).toBe("INVALID_CREDENTIALS");
  });
  it("otros casos", () => {
    expect(mapFirebaseAuthError("auth/user-disabled")).toBe("USER_DISABLED");
    expect(mapFirebaseAuthError("auth/too-many-requests")).toBe("TOO_MANY_ATTEMPTS");
    expect(mapFirebaseAuthError("auth/network-request-failed")).toBe("NETWORK");
    expect(mapFirebaseAuthError(undefined)).toBe("UNKNOWN");
  });
});
