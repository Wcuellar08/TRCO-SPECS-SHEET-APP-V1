import { describe, expect, it } from "vitest";

import { PERMISSIONS, can, type Permission } from "./permissions";

const all = Object.keys(PERMISSIONS) as Permission[];

describe("permisos por rol (PROJECT_SPEC §2)", () => {
  it("el Administrador tiene acceso completo", () => {
    for (const p of all) expect(can("admin", p)).toBe(true);
  });

  it("el Editor crea y edita, pero no gestiona usuarios, no aprueba ni elimina", () => {
    expect(can("editor", "garments.write")).toBe(true);
    expect(can("editor", "artworks.write")).toBe(true);
    expect(can("editor", "specSheets.write")).toBe(true);
    expect(can("editor", "files.upload")).toBe(true);
    expect(can("editor", "production.write")).toBe(true);
    expect(can("editor", "users.manage")).toBe(false);
    expect(can("editor", "specSheets.approve")).toBe(false);
    expect(can("editor", "records.delete")).toBe(false);
    expect(can("editor", "activity.read")).toBe(false);
  });

  it("el Visualizador solo consulta y descarga", () => {
    const allowed = all.filter((p) => can("viewer", p));
    expect(allowed.sort()).toEqual(["catalog.read", "files.download"]);
  });

  it("sin rol no hay permisos", () => {
    for (const p of all) {
      expect(can(null, p)).toBe(false);
      expect(can(undefined, p)).toBe(false);
    }
  });
});
