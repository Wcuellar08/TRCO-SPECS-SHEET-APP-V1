import { describe, expect, it } from "vitest";

import { safeNextPath, userDocId } from "./navigation";

describe("safeNextPath (evita redirecciones a otros sitios)", () => {
  it("acepta rutas internas", () => {
    expect(safeNextPath("/es/admin/users/", "/es/")).toBe("/es/admin/users/");
  });
  it("rechaza sitios externos y valores raros", () => {
    expect(safeNextPath("https://evil.com", "/es/")).toBe("/es/");
    expect(safeNextPath("//evil.com", "/es/")).toBe("/es/");
    expect(safeNextPath("/\\evil.com", "/es/")).toBe("/es/");
    expect(safeNextPath(null, "/es/")).toBe("/es/");
  });
});

describe("userDocId", () => {
  it("usa el correo en minúsculas y sin espacios", () => {
    expect(userDocId("  Admin@TRCO.test ")).toBe("admin@trco.test");
  });
});
