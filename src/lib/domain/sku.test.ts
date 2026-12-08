import { describe, expect, it } from "vitest";

import { suggestSku } from "./sku";

describe("suggestSku", () => {
  it("quita acentos y espacios", () => {
    expect(suggestSku("HD-001", "Negro Ónix")).toBe("HD-001-NEGRO-ONIX");
    expect(suggestSku("TS-1", "  café/claro ")).toBe("TS-1-CAFE-CLARO");
  });
  it("respeta el máximo de 30 caracteres sin terminar en guion", () => {
    const sku = suggestSku("ABCDEFGHIJ-123", "Verde muy muy oscuro intenso");
    expect(sku.length).toBeLessThanOrEqual(30);
    expect(sku.endsWith("-")).toBe(false);
  });
  it("sin color devuelve el código", () => {
    expect(suggestSku("HD-001", "  ")).toBe("HD-001");
  });
});
