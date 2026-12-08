import { describe, expect, it } from "vitest";

import { specSheetIdForVariant, storagePaths, versionId } from "./paths";

describe("rutas", () => {
  it("una ficha por color: el ID de la ficha es el de la variante", () => {
    expect(specSheetIdForVariant("var123")).toBe("var123");
  });
  it("versionId se ordena bien", () => {
    expect(versionId(1)).toBe("v0001");
    expect(versionId(12)).toBe("v0012");
    expect([versionId(10), versionId(9)].sort()).toEqual(["v0009", "v0010"]);
    expect(() => versionId(0)).toThrow();
    expect(() => versionId(1.5)).toThrow();
  });
  it("rutas de Storage por identificador", () => {
    expect(storagePaths.artworkOriginal("a1", "f1")).toBe("artworks/a1/original/f1.png");
    expect(storagePaths.specSheetPdf("s1", 3, "en")).toBe("specSheets/s1/pdf/v0003-en.pdf");
  });
});
