import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { asRole, createEnv } from "./setup";

let env: RulesTestEnvironment;
const bytes = new Uint8Array([137, 80, 78, 71]);
const png = { contentType: "image/png" };
const jpg = { contentType: "image/jpeg" };

const garmentImg = "garments/g1/variants/v1/images/f1.png";
const artwork = "artworks/a1/original/f1.png";

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await uploadBytes(ref(ctx.storage(), "artworks/a0/original/existing.png"), bytes, png);
    await uploadBytes(ref(ctx.storage(), "specSheets/s1/pdf/v0001-es.pdf"), bytes, { contentType: "application/pdf" });
  });
});

describe("Storage", () => {
  it("archivos privados: sin sesión no se leen", async () => {
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), "artworks/a0/original/existing.png")));
    await assertSucceeds(getBytes(ref(asRole(env, "viewer").storage(), "artworks/a0/original/existing.png")));
    await assertSucceeds(getBytes(ref(asRole(env, "viewer").storage(), "specSheets/s1/pdf/v0001-es.pdf")));
  });

  it("Editor y Administrador suben fotos de prendas PNG o JPG", async () => {
    await assertSucceeds(uploadBytes(ref(asRole(env, "editor").storage(), garmentImg), bytes, png));
    await assertSucceeds(uploadBytes(ref(asRole(env, "admin").storage(), "garments/g1/variants/v1/images/f2.jpg"), bytes, jpg));
  });

  it("el Visualizador no puede subir", async () => {
    await assertFails(uploadBytes(ref(asRole(env, "viewer").storage(), garmentImg), bytes, png));
  });

  it("los diseños solo aceptan PNG", async () => {
    await assertSucceeds(uploadBytes(ref(asRole(env, "editor").storage(), artwork), bytes, png));
    await assertFails(uploadBytes(ref(asRole(env, "editor").storage(), "artworks/a1/original/f2.jpg"), bytes, jpg));
    await assertFails(uploadBytes(ref(asRole(env, "editor").storage(), "artworks/a1/original/f3.png"), bytes, jpg));
  });

  it("los originales no se reemplazan ni se borran desde el navegador", async () => {
    const existing = "artworks/a0/original/existing.png";
    await assertFails(uploadBytes(ref(asRole(env, "admin").storage(), existing), bytes, png));
    await assertFails(deleteObject(ref(asRole(env, "admin").storage(), existing)));
  });

  it("miniaturas, PDF y rutas desconocidas: solo el servidor escribe", async () => {
    const s = asRole(env, "admin").storage();
    await assertFails(uploadBytes(ref(s, "artworks/a1/thumbnails/t.webp"), bytes, { contentType: "image/webp" }));
    await assertFails(uploadBytes(ref(s, "specSheets/s1/pdf/v0002-es.pdf"), bytes, { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(s, "otra/carpeta/x.png"), bytes, png));
  });
});
