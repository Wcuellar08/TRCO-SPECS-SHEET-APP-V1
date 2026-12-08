import { describe, expect, it } from "vitest";

import {
  authEmailFor,
  formatInviteCode,
  generateInviteCode,
  INVITE_PATTERN,
  isValidUsername,
  normalizeInviteCode,
  normalizeUsername,
  usernameFromAuthEmail,
} from "./username";

describe("nombres de usuario", () => {
  it("acepta nombres simples y rechaza los raros", () => {
    expect(isValidUsername("maria")).toBe(true);
    expect(isValidUsername("juan.perez_2")).toBe(true);
    expect(isValidUsername("a")).toBe(false);
    expect(isValidUsername("María")).toBe(false);
    expect(isValidUsername("con-guion")).toBe(false);
    expect(isValidUsername(".punto")).toBe(false);
    expect(isValidUsername("a".repeat(31))).toBe(false);
    expect(normalizeUsername("  William ")).toBe("william");
  });

  it("el correo interno se convierte de vuelta en el usuario", () => {
    const email = authEmailFor("juan.perez");
    expect(email).toMatch(/^juan\.perez-[a-z0-9]{8}@trco-spec-manager\.firebaseapp\.com$/);
    expect(usernameFromAuthEmail(email)).toBe("juan.perez");
    expect(usernameFromAuthEmail("juan-abcdefgh@otro.com")).toBeNull();
    expect(usernameFromAuthEmail("juan@trco-spec-manager.firebaseapp.com")).toBeNull();
    expect(usernameFromAuthEmail(null)).toBeNull();
  });
});

describe("códigos de invitación", () => {
  it("se generan con el formato correcto y sin repetirse", () => {
    const codes = new Set(Array.from({ length: 200 }, generateInviteCode));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(INVITE_PATTERN);
  });

  it("se pueden escribir con guion, espacios o minúsculas", () => {
    expect(formatInviteCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
    expect(normalizeInviteCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
  });
});
