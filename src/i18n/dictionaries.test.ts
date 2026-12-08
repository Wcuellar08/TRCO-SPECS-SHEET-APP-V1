import { describe, expect, it } from "vitest";

import en from "./dictionaries/en.json";
import es from "./dictionaries/es.json";

/** Lista todas las claves de un objeto anidado, p. ej. "home.modules.pdf.title". */
function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === "object" ? keys(value, path) : [path];
  });
}

describe("diccionarios", () => {
  it("español e inglés tienen exactamente las mismas claves", () => {
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });

  it("ningún texto está vacío", () => {
    for (const dict of [es, en]) {
      const flat = keys(dict).map((k) => k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], dict));
      expect(flat.every((v) => typeof v === "string" && v.trim().length > 0)).toBe(true);
    }
  });
});
