import { describe, expect, it } from "vitest";

import { defaultLocale, isLocale, resolveLocale, stripLocale, switchLocaleInPath } from "./config";

describe("isLocale", () => {
  it("acepta solo los idiomas soportados", () => {
    expect(isLocale("es")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("resolveLocale", () => {
  it("usa español por defecto", () => {
    expect(defaultLocale).toBe("es");
    expect(resolveLocale(undefined, undefined)).toBe("es");
    expect(resolveLocale(undefined, "fr-FR,de;q=0.8")).toBe("es");
  });

  it("respeta el idioma guardado antes que el navegador", () => {
    expect(resolveLocale("en", "es-MX,es;q=0.9")).toBe("en");
  });

  it("ignora un valor guardado inválido", () => {
    expect(resolveLocale("xx", "en-US")).toBe("en");
  });

  it("elige según la prioridad (q) del navegador", () => {
    expect(resolveLocale(null, "fr;q=1, en;q=0.5, es;q=0.9")).toBe("es");
    expect(resolveLocale(null, "en-GB,en;q=0.9")).toBe("en");
  });
});

describe("switchLocaleInPath", () => {
  it("reemplaza el idioma de la ruta", () => {
    expect(switchLocaleInPath("/es", "en")).toBe("/en");
    expect(switchLocaleInPath("/es/prendas/123", "en")).toBe("/en/prendas/123");
  });

  it("agrega el idioma si falta", () => {
    expect(switchLocaleInPath("/", "en")).toBe("/en");
    expect(switchLocaleInPath("/prendas", "es")).toBe("/es/prendas");
  });
});

describe("stripLocale", () => {
  it("quita el idioma de la ruta", () => {
    expect(stripLocale("/es/admin/users/")).toBe("/admin/users/");
    expect(stripLocale("/en")).toBe("/");
    expect(stripLocale("/otra")).toBe("/otra");
  });
});
