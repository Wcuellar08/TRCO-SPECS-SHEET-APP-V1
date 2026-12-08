import { describe, expect, it } from "vitest";

import { AppError, ERROR_MESSAGES, toUserMessage } from "./errors";

describe("errores bilingües", () => {
  it("todos los errores tienen texto en español e inglés", () => {
    for (const msg of Object.values(ERROR_MESSAGES)) {
      expect(msg.es.trim()).not.toBe("");
      expect(msg.en.trim()).not.toBe("");
    }
  });

  it("AppError devuelve el mensaje en el idioma pedido", () => {
    const error = new AppError("FORBIDDEN");
    expect(error.code).toBe("FORBIDDEN");
    expect(error.localized("es")).toBe(ERROR_MESSAGES.FORBIDDEN.es);
    expect(error.localized("en")).toBe(ERROR_MESSAGES.FORBIDDEN.en);
    expect(error.message).toContain("[FORBIDDEN]");
  });

  it("los errores desconocidos muestran un mensaje genérico", () => {
    expect(toUserMessage(new Error("boom"), "es")).toBe(ERROR_MESSAGES.UNKNOWN.es);
    expect(toUserMessage("algo", "en")).toBe(ERROR_MESSAGES.UNKNOWN.en);
  });
});
