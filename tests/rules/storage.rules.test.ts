import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { as, createEnv, seedProfiles } from "./setup";

let env: RulesTestEnvironment;
const bytes = new Uint8Array([137, 80, 78, 71]);
const png = { contentType: "image/png" };
const jpg = { contentType: "image/jpeg" };
const garmentImg = "garments/g1/variants/v1/images/f1.png";
const artwork = "artworks/a1/original/f1.png";
const existing = "artworks/a0/original/existing.png";

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await seedProfiles(env);
  await env.withSecurityRulesDisabled(async (ctx) => {
    await uploadBytes(ref(ctx.storage(), existing), bytes, png);
  });
});

describe("Storage", () => {
  it("archivos privados: sin sesión o sin acceso no se leen", async () => {
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), existing)));
    await assertFails(getBytes(ref(as(env, "stranger").storage(), existing)));
    await assertFails(getBytes(ref(as(env, "inactive").storage(), existing)));
    await assertSucceeds(getBytes(ref(as(env, "viewer").storage(), existing)));
  });

  it("Editor y Administrador suben fotos de prendas PNG o JPG; el Visualizador no", async () => {
    await assertSucceeds(uploadBytes(ref(as(env, "editor").storage(), garmentImg), bytes, png));
    await assertSucceeds(uploadBytes(ref(as(env, "admin").storage(), "garments/g1/variants/v1/images/f2.jpg"), bytes, jpg));
    await assertFails(uploadBytes(ref(as(env, "viewer").storage(), "garments/g1/variants/v1/images/f3.png"), bytes, png));
  });

  it("los diseños solo aceptan PNG", async () => {
    await assertSucceeds(uploadBytes(ref(as(env, "editor").storage(), artwork), bytes, png));
    await assertFails(uploadBytes(ref(as(env, "editor").storage(), "artworks/a1/original/f2.jpg"), bytes, jpg));
    await assertFails(uploadBytes(ref(as(env, "editor").storage(), "artworks/a1/original/f3.png"), bytes, jpg));
  });

  it("los originales no se reemplazan ni se borran", async () => {
    await assertFails(uploadBytes(ref(as(env, "admin").storage(), existing), bytes, png));
    await assertFails(deleteObject(ref(as(env, "admin").storage(), existing)));
  });

  it("rutas reservadas o desconocidas: escritura prohibida", async () => {
    const s = as(env, "admin").storage();
    await assertFails(uploadBytes(ref(s, "artworks/a1/thumbnails/t.webp"), bytes, { contentType: "image/webp" }));
    await assertFails(uploadBytes(ref(s, "specSheets/s1/pdf/v0002-es.pdf"), bytes, { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(s, "otra/carpeta/x.png"), bytes, png));
  });
});
