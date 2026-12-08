import { describe, expect, it } from "vitest";

import { isPublicPath, safeNextPath } from "./constants";

describe("rutas públicas", () => {
  it("solo el inicio de sesión es público", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("")).toBe(false);
    expect(isPublicPath("/admin/users")).toBe(false);
    expect(isPublicPath("/loginx")).toBe(false);
  });
});

describe("safeNextPath (evita redirecciones a otros sitios)", () => {
  it("acepta rutas internas", () => {
    expect(safeNextPath("/es/admin/users", "/es")).toBe("/es/admin/users");
  });
  it("rechaza sitios externos y valores raros", () => {
    expect(safeNextPath("https://evil.com", "/es")).toBe("/es");
    expect(safeNextPath("//evil.com", "/es")).toBe("/es");
    expect(safeNextPath("/\\evil.com", "/es")).toBe("/es");
    expect(safeNextPath(null, "/es")).toBe("/es");
  });
});
