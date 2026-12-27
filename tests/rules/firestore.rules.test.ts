import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { addDoc, Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { as, asAccount, authEmail, createEnv, seedProfiles } from "./setup";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await seedProfiles(env);
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "garments/g1"), { code: "HD-001" });
    await setDoc(doc(db, "specSheets/v1"), { status: "approved" });
    await setDoc(doc(db, "specSheets/v1/qualityChecks/q1"), { result: "passed" });
    await setDoc(doc(db, "specSheets/v1/versions/v0001"), { status: "approved" });
    await setDoc(doc(db, "activityLogs/l1"), { action: "create" });
  });
});

describe("lectura", () => {
  it("sin sesión no se lee nada", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "garments/g1")));
    await assertFails(getDoc(doc(db, "users", "admin")));
  });

  it("con cuenta pero sin acceso registrado no se lee nada", async () => {
    await assertFails(getDoc(doc(as(env, "stranger").firestore(), "garments/g1")));
  });

  it("otra cuenta con el mismo nombre de usuario no sirve (el uid no coincide)", async () => {
    const impostor = asAccount(env, "otro-uid", authEmail("admin", "zzzz9999")).firestore();
    await assertFails(getDoc(doc(impostor, "garments/g1")));
    await assertFails(getDoc(doc(impostor, "users", "admin")));
  });

  it("correos que no son de la app no sirven", async () => {
    const db = asAccount(env, "admin-uid", "admin-abcd1234@otro-dominio.com").firestore();
    await assertFails(getDoc(doc(db, "garments/g1")));
  });

  it("una cuenta desactivada no lee nada", async () => {
    await assertFails(getDoc(doc(as(env, "inactive").firestore(), "garments/g1")));
  });

  it("los tres roles leen catálogo, fichas, medidas y versiones", async () => {
    for (const who of ["admin", "editor", "viewer"] as const) {
      const db = as(env, who).firestore();
      await assertSucceeds(getDoc(doc(db, "garments/g1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/qualityChecks/q1")));
      await assertSucceeds(getDoc(doc(db, "specSheets/v1/versions/v0001")));
    }
  });

  it("cada usuario lee su propio acceso; solo el Administrador lee la lista", async () => {
    await assertSucceeds(getDoc(doc(as(env, "viewer").firestore(), "users", "viewer")));
    await assertFails(getDoc(doc(as(env, "viewer").firestore(), "users", "admin")));
    await assertFails(getDocs(collection(as(env, "editor").firestore(), "users")));
    await assertSucceeds(getDocs(collection(as(env, "admin").firestore(), "users")));
  });

  it("solo el Administrador lee el registro de actividades", async () => {
    await assertSucceeds(getDoc(doc(as(env, "admin").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(as(env, "editor").firestore(), "activityLogs/l1")));
    await assertFails(getDoc(doc(as(env, "viewer").firestore(), "activityLogs/l1")));
  });

  it("colecciones desconocidas están prohibidas", async () => {
    await assertFails(getDoc(doc(as(env, "admin").firestore(), "otra/x")));
  });
});

describe("escritura del catálogo", () => {
  const garment = (code: string, who: string, extra: Record<string, unknown> = {}) => ({
    code, name: "Hoodie básico", category: "hoodie", sizeSystem: "letter", sizes: ["S", "M", "L"],
    season: "", collection: "", description: "", fabric: "", weightGsm: null, supplier: "", status: "draft",
    coverThumb: null, createdAt: serverTimestamp(), createdBy: who, updatedAt: serverTimestamp(), updatedBy: who, ...extra,
  });
  const edit = (who: string, extra: Record<string, unknown> = {}) => ({ name: "Nuevo nombre", updatedAt: serverTimestamp(), updatedBy: who, ...extra });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "garments/G1"), { ...garment("G1", "admin"), createdAt: new Date(), updatedAt: new Date() }),
    );
  });

  it("Administrador y Editor crean y editan; el Visualizador no", async () => {
    await assertSucceeds(setDoc(doc(as(env, "editor").firestore(), "garments/HD-002"), garment("HD-002", "editor")));
    await assertSucceeds(updateDoc(doc(as(env, "admin").firestore(), "garments/G1"), edit("admin")));
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "garments/HD-003"), garment("HD-003", "viewer")));
    await assertFails(updateDoc(doc(as(env, "viewer").firestore(), "garments/G1"), edit("viewer")));
    await assertFails(setDoc(doc(as(env, "inactive").firestore(), "garments/HD-004"), garment("HD-004", "inactive")));
  });

  it("valida los datos de la prenda", async () => {
    const db = as(env, "editor").firestore();
    await assertFails(setDoc(doc(db, "garments/HD-010"), garment("HD-011", "editor"))); // código ≠ ID
    await assertFails(setDoc(doc(db, "garments/hd 10"), garment("hd 10", "editor")));
    await assertFails(setDoc(doc(db, "garments/HD-012"), garment("HD-012", "editor", { category: "vestido" })));
    await assertFails(setDoc(doc(db, "garments/HD-013"), garment("HD-013", "editor", { sizes: [] })));
    await assertFails(setDoc(doc(db, "garments/HD-014"), garment("HD-014", "editor", { weightGsm: -5 })));
    await assertFails(setDoc(doc(db, "garments/HD-015"), garment("HD-015", "editor", { extra: true })));
    await assertFails(setDoc(doc(db, "garments/HD-016"), garment("HD-016", "admin"))); // a nombre de otro
  });

  it("no se puede cambiar quién la creó ni firmar como otro", async () => {
    const db = as(env, "editor").firestore();
    await assertFails(updateDoc(doc(db, "garments/G1"), edit("editor", { createdBy: "editor" })));
    await assertFails(updateDoc(doc(db, "garments/G1"), edit("admin")));
    await assertSucceeds(updateDoc(doc(db, "garments/G1"), edit("editor")));
  });

  it("solo el Administrador elimina", async () => {
    await assertFails(deleteDoc(doc(as(env, "editor").firestore(), "garments/G1")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "garments/G1")));
  });
});

describe("colores y fotos", () => {
  const variant = (sku: string, garmentCode: string, who: string, extra: Record<string, unknown> = {}) => ({
    garmentCode, sku, colorName: "Negro", colorHex: "#000000", pantone: "", status: "active",
    createdAt: serverTimestamp(), createdBy: who, updatedAt: serverTimestamp(), updatedBy: who, ...extra,
  });
  const photo = (who: string, extra: Record<string, unknown> = {}) => ({
    garmentCode: "HD-001", sku: "HD-001-NEGRO", view: "front", contentType: "image/jpeg",
    image: Bytes.fromUint8Array(new Uint8Array(1000)), thumb: Bytes.fromUint8Array(new Uint8Array(100)),
    width: 1600, height: 1200, createdAt: serverTimestamp(), createdBy: who, ...extra,
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "garments/HD-001"), { code: "HD-001", name: "Hoodie" });
      await setDoc(doc(db, "garmentVariants/HD-001-NEGRO"), { garmentCode: "HD-001", sku: "HD-001-NEGRO", colorName: "Negro", status: "active", createdAt: new Date(), createdBy: "admin" });
      await setDoc(doc(db, "garmentPhotos/p1"), { garmentCode: "HD-001", sku: "HD-001-NEGRO" });
    });
  });

  it("Editor agrega colores a prendas que existen; el Visualizador no", async () => {
    await assertSucceeds(setDoc(doc(as(env, "editor").firestore(), "garmentVariants/HD-001-AZUL"), variant("HD-001-AZUL", "HD-001", "editor")));
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "garmentVariants/HD-001-ROJO"), variant("HD-001-ROJO", "HD-001", "viewer")));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "garmentVariants/XX-1-AZUL"), variant("XX-1-AZUL", "XX-1", "editor")));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "garmentVariants/HD-001-V"), variant("HD-001-V", "HD-001", "editor", { colorHex: "rojo" })));
  });

  it("un color no se mueve a otra prenda", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "garments/HD-002"), { code: "HD-002" }));
    const db = as(env, "editor").firestore();
    await assertFails(updateDoc(doc(db, "garmentVariants/HD-001-NEGRO"), { garmentCode: "HD-002", updatedAt: serverTimestamp(), updatedBy: "editor" }));
    await assertSucceeds(updateDoc(doc(db, "garmentVariants/HD-001-NEGRO"), { colorName: "Negro ónix", updatedAt: serverTimestamp(), updatedBy: "editor" }));
  });

  it("fotos: Editor las agrega, nadie las edita, solo el Administrador las borra", async () => {
    await assertSucceeds(addDoc(collection(as(env, "editor").firestore(), "garmentPhotos"), photo("editor")));
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), "garmentPhotos"), photo("viewer")));
    await assertFails(addDoc(collection(as(env, "editor").firestore(), "garmentPhotos"), photo("editor", { contentType: "image/png" })));
    await assertFails(addDoc(collection(as(env, "editor").firestore(), "garmentPhotos"), photo("editor", { garmentCode: "OTRA" })));
    await assertFails(addDoc(collection(as(env, "editor").firestore(), "garmentPhotos"), photo("editor", { image: Bytes.fromUint8Array(new Uint8Array(950000)) })));
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "garmentPhotos/p1"), { view: "back" }));
    await assertFails(deleteDoc(doc(as(env, "editor").firestore(), "garmentPhotos/p1")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "garmentPhotos/p1")));
    await assertSucceeds(getDoc(doc(as(env, "viewer").firestore(), "garmentPhotos/p1")));
  });
});

describe("diseños (vista PNG en pedazos, original en Google Drive)", () => {
  const file = { originalName: "logo.png", sizeBytes: 40000000, widthPx: 9000, heightPx: 6000, storedBytes: 1500000, storedWidthPx: 4000, storedHeightPx: 2667, storedIsOriginal: false, chunkCount: 2 };
  const artwork = (code: string, who: string, extra: Record<string, unknown> = {}) => ({
    code, name: "Logo Raqoon", description: "", technique: "screen_print",
    inkColors: [{ name: "Blanco", hex: "#FFFFFF", pantone: "" }], widthMm: 280, heightMm: 187, status: "active",
    driveUrl: "https://drive.google.com/file/d/abc123/view", file, thumb: Bytes.fromUint8Array(new Uint8Array(500)), ready: false,
    createdAt: serverTimestamp(), createdBy: who, updatedAt: serverTimestamp(), updatedBy: who, ...extra,
  });
  const chunk = (size = 1000) => ({ data: Bytes.fromUint8Array(new Uint8Array(size)) });
  const touch = (who: string, extra: Record<string, unknown> = {}) => ({ updatedAt: serverTimestamp(), updatedBy: who, ...extra });

  it("Editor sube un diseño completo: documento, pedazos y listo", async () => {
    const db = as(env, "editor").firestore();
    await assertSucceeds(setDoc(doc(db, "artworks/AR-001"), artwork("AR-001", "editor")));
    await assertSucceeds(setDoc(doc(db, "artworks/AR-001/chunks/0"), chunk(921600)));
    await assertSucceeds(setDoc(doc(db, "artworks/AR-001/chunks/1"), chunk()));
    await assertFails(setDoc(doc(db, "artworks/AR-001/chunks/2"), chunk())); // más pedazos de los declarados
    await assertSucceeds(updateDoc(doc(db, "artworks/AR-001"), touch("editor", { ready: true })));
    await assertSucceeds(getDoc(doc(as(env, "viewer").firestore(), "artworks/AR-001/chunks/0")));
  });

  it("el archivo no se reemplaza ni se modifica", async () => {
    const db = as(env, "editor").firestore();
    await setDoc(doc(db, "artworks/AR-002"), artwork("AR-002", "editor"));
    await setDoc(doc(db, "artworks/AR-002/chunks/0"), chunk());
    await assertFails(setDoc(doc(db, "artworks/AR-002/chunks/0"), chunk(10))); // sobrescribir
    await assertFails(updateDoc(doc(db, "artworks/AR-002"), touch("editor", { file: { ...file, sizeBytes: 9 } })));
    await assertFails(updateDoc(doc(db, "artworks/AR-002"), touch("editor", { thumb: Bytes.fromUint8Array(new Uint8Array(5)) })));
    await updateDoc(doc(db, "artworks/AR-002"), touch("editor", { ready: true }));
    await assertFails(setDoc(doc(db, "artworks/AR-002/chunks/1"), chunk())); // ya está listo
    await assertFails(updateDoc(doc(db, "artworks/AR-002"), touch("editor", { ready: false })));
    await assertSucceeds(updateDoc(doc(db, "artworks/AR-002"), touch("editor", { name: "Logo nuevo", inkColors: [] })));
  });

  it("valida los datos del diseño", async () => {
    const db = as(env, "editor").firestore();
    await assertFails(setDoc(doc(db, "artworks/AR-010"), artwork("AR-010", "editor", { ready: true })));
    await assertFails(setDoc(doc(db, "artworks/AR-011"), artwork("AR-011", "editor", { technique: "pintura" })));
    await assertFails(setDoc(doc(db, "artworks/AR-012"), artwork("AR-012", "editor", { widthMm: 28.5 })));
    await assertFails(setDoc(doc(db, "artworks/AR-013"), artwork("AR-013", "editor", { inkColors: [{ name: "x", hex: "rojo", pantone: "" }] })));
    await assertFails(setDoc(doc(db, "artworks/AR-014"), artwork("AR-014", "editor", { file: { ...file, chunkCount: 11 } })));
    await assertFails(setDoc(doc(db, "artworks/AR-015"), artwork("AR-016", "editor")));
    await assertFails(setDoc(doc(db, "artworks/AR-017/chunks/0"), chunk())); // sin diseño
    await assertFails(setDoc(doc(db, "artworks/AR-018"), artwork("AR-018", "editor", { file: { ...file, storedBytes: 8388609 } })));
    await assertFails(setDoc(doc(db, "artworks/AR-019"), artwork("AR-019", "editor", { file: { ...file, storedWidthPx: 4001 } })));
    await assertFails(setDoc(doc(db, "artworks/AR-022"), artwork("AR-022", "editor", { driveUrl: "https://evil.com/x" })));
    await assertFails(setDoc(doc(db, "artworks/AR-023"), artwork("AR-023", "editor", { driveUrl: "javascript:alert(1)" })));
    await assertSucceeds(setDoc(doc(db, "artworks/AR-024"), artwork("AR-024", "editor", { driveUrl: "" })));
  });

  it("vista de hasta 8 MB (10 pedazos); el enlace de Drive se puede cambiar", async () => {
    const db = as(env, "editor").firestore();
    await setDoc(doc(db, "artworks/AR-050"), artwork("AR-050", "editor", { file: { ...file, storedBytes: 8388608, chunkCount: 10 } }));
    await assertSucceeds(setDoc(doc(db, "artworks/AR-050/chunks/9"), chunk()));
    await assertFails(setDoc(doc(db, "artworks/AR-050/chunks/10"), chunk()));
    await assertSucceeds(updateDoc(doc(db, "artworks/AR-050"), touch("editor", { driveUrl: "https://drive.google.com/file/d/nuevo/view" })));
    await assertFails(updateDoc(doc(db, "artworks/AR-050"), touch("editor", { driveUrl: "http://drive.google.com/x" })));
    await assertFails(setDoc(doc(db, "artworks/AR-050/chunks/07"), chunk()));
    await assertFails(setDoc(doc(db, "artworks/AR-050/chunks/x"), chunk()));
  });

  it("el Visualizador no sube; solo el Administrador elimina", async () => {
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "artworks/AR-020"), artwork("AR-020", "viewer")));
    await setDoc(doc(as(env, "editor").firestore(), "artworks/AR-021"), artwork("AR-021", "editor"));
    await setDoc(doc(as(env, "editor").firestore(), "artworks/AR-021/chunks/0"), chunk());
    await assertFails(deleteDoc(doc(as(env, "editor").firestore(), "artworks/AR-021/chunks/0")));
    await assertFails(deleteDoc(doc(as(env, "editor").firestore(), "artworks/AR-021")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "artworks/AR-021/chunks/0")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "artworks/AR-021")));
  });
});

describe("plantillas de medición", () => {
  const tpl = (who: string, extra: Record<string, unknown> = {}) => ({
    name: "Playera", category: "tshirt", sizeSystem: "letter", sizes: ["S", "M"], status: "active", notes: "",
    points: [{ code: "A", name: "Largo", nameEn: "", howTo: "", toleranceMm: 10, values: { S: 700 } }],
    createdAt: serverTimestamp(), createdBy: who, updatedAt: serverTimestamp(), updatedBy: who, ...extra,
  });

  it("Editor crea y edita; Visualizador no; solo el Administrador elimina", async () => {
    const editor = as(env, "editor").firestore();
    await assertSucceeds(setDoc(doc(editor, "measurementTemplates/t1"), tpl("editor")));
    await assertSucceeds(updateDoc(doc(editor, "measurementTemplates/t1"), { name: "Otra", updatedAt: serverTimestamp(), updatedBy: "editor" }));
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "measurementTemplates/t2"), tpl("viewer")));
    await assertFails(deleteDoc(doc(editor, "measurementTemplates/t1")));
    await assertSucceeds(deleteDoc(doc(as(env, "admin").firestore(), "measurementTemplates/t1")));
  });

  it("valida los datos", async () => {
    const db = as(env, "editor").firestore();
    await assertFails(setDoc(doc(db, "measurementTemplates/x1"), tpl("editor", { category: "vestido" })));
    await assertFails(setDoc(doc(db, "measurementTemplates/x2"), tpl("editor", { sizes: [] })));
    await assertFails(setDoc(doc(db, "measurementTemplates/x3"), tpl("editor", { points: Array.from({ length: 61 }, () => ({})) })));
    await assertFails(setDoc(doc(db, "measurementTemplates/x4"), tpl("editor", { extra: 1 })));
    await assertFails(setDoc(doc(db, "measurementTemplates/x5"), tpl("admin")));
  });
});

describe("fichas técnicas", () => {
  const SKU = "HD-001-NEGRO";
  const sheet = (who: string, extra: Record<string, unknown> = {}) => ({
    sku: SKU, garmentCode: "HD-001", styleName: "Hoodie", colorName: "Negro", colorHex: "#111111", category: "hoodie",
    sizeSystem: "letter", sizes: ["S", "M"], season: "", material: "", weightGsm: null, fit: "", construction: "", trims: "",
    status: "draft", templateId: "", points: [], placements: [], callouts: [], sketchFront: "", sketchBack: "",
    neckLabel: "", neckLabelArtwork: "", careLabel: "", careLabelArtwork: "", packaging: "", notes: "",
    versionCount: 0, approvedVersion: 0,
    createdAt: serverTimestamp(), createdBy: who, updatedAt: serverTimestamp(), updatedBy: who, ...extra,
  });
  const edit = (who: string, extra: Record<string, unknown> = {}) => ({ updatedAt: serverTimestamp(), updatedBy: who, ...extra });
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `garmentVariants/${SKU}`), { garmentCode: "HD-001", sku: SKU });
    });
  });

  it("Editor crea la ficha de un color existente; Visualizador no", async () => {
    const editor = as(env, "editor").firestore();
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), `specSheets/${SKU}`), sheet("viewer")));
    await assertFails(setDoc(doc(editor, "specSheets/NO-EXISTE"), sheet("editor", { sku: "NO-EXISTE" })));
    await assertFails(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor", { garmentCode: "OTRA" })));
    await assertFails(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor", { status: "approved" })));
    await assertFails(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor", { versionCount: 3 })));
    await assertFails(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor", { extra: 1 })));
    await assertSucceeds(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor")));
  });

  it("el Editor edita y manda a revisión, pero no aprueba", async () => {
    const editor = as(env, "editor").firestore();
    await assertSucceeds(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor")));
    await assertSucceeds(updateDoc(doc(editor, `specSheets/${SKU}`), edit("editor", { notes: "x", status: "in_review" })));
    await assertFails(updateDoc(doc(editor, `specSheets/${SKU}`), edit("editor", { status: "approved", versionCount: 1, approvedVersion: 1 })));
    await assertFails(updateDoc(doc(editor, `specSheets/${SKU}`), edit("editor", { versionCount: 5 })));
    await assertFails(updateDoc(doc(as(env, "viewer").firestore(), `specSheets/${SKU}`), edit("viewer", { notes: "y" })));
  });

  it("el Administrador aprueba creando una versión que nunca cambia", async () => {
    const admin = as(env, "admin").firestore();
    await assertSucceeds(setDoc(doc(admin, `specSheets/${SKU}`), sheet("admin")));
    const approve = (n: number) => {
      const batch = writeBatch(admin);
      batch.set(doc(admin, `specSheets/${SKU}/versions/v000${n}`), { ...sheet("admin"), version: n, approvedBy: "admin", approvedAt: serverTimestamp(), note: "" });
      batch.update(doc(admin, `specSheets/${SKU}`), edit("admin", { status: "approved", versionCount: n, approvedVersion: n }));
      return batch.commit();
    };
    await assertFails(approve(2)); // salto de número
    await assertSucceeds(approve(1));
    await assertFails(updateDoc(doc(admin, `specSheets/${SKU}/versions/v0001`), { note: "cambio" }));
    await assertFails(deleteDoc(doc(admin, `specSheets/${SKU}/versions/v0001`)));
    // aprobada: editar contenido sin volver a borrador no se permite
    await assertFails(updateDoc(doc(admin, `specSheets/${SKU}`), edit("admin", { notes: "z" })));
    await assertSucceeds(updateDoc(doc(admin, `specSheets/${SKU}`), edit("admin", { notes: "z", status: "draft" })));
    // con versiones no se borra
    await assertFails(deleteDoc(doc(admin, `specSheets/${SKU}`)));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), `specSheets/${SKU}/versions/v0009`), { version: 9, approvedBy: "editor", approvedAt: serverTimestamp() }));
  });

  it("dibujos técnicos: se agregan pero nunca se modifican", async () => {
    const editor = as(env, "editor").firestore();
    await assertSucceeds(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor")));
    const sketch = (extra: Record<string, unknown> = {}) => ({
      sku: SKU, view: "front", contentType: "image/png", image: Bytes.fromUint8Array(new Uint8Array(1000)), width: 10, height: 10,
      createdAt: serverTimestamp(), createdBy: "editor", ...extra,
    });
    await assertSucceeds(setDoc(doc(editor, "specSketches/s1"), sketch()));
    await assertFails(setDoc(doc(editor, "specSketches/s2"), sketch({ image: Bytes.fromUint8Array(new Uint8Array(950000)) })));
    await assertFails(setDoc(doc(editor, "specSketches/s3"), sketch({ sku: "NO-EXISTE" })));
    await assertFails(setDoc(doc(editor, "specSketches/s4"), sketch({ contentType: "image/gif" })));
    await assertFails(updateDoc(doc(editor, "specSketches/s1"), { width: 20 }));
    await assertFails(setDoc(doc(as(env, "viewer").firestore(), "specSketches/s5"), sketch({ createdBy: "viewer" })));
  });

  it("producción y control de calidad", async () => {
    const editor = as(env, "editor").firestore();
    await assertSucceeds(setDoc(doc(editor, `specSheets/${SKU}`), sheet("editor")));
    const audit = { createdAt: serverTimestamp(), createdBy: "editor", updatedAt: serverTimestamp(), updatedBy: "editor" };
    await assertSucceeds(addDoc(collection(editor, `specSheets/${SKU}/productionNotes`), { version: 1, factory: "Taller", date: "2026-12-27", quantities: { S: 10 }, notes: "", ...audit }));
    await assertSucceeds(addDoc(collection(editor, `specSheets/${SKU}/qualityChecks`), { version: 1, date: "2026-12-27", inspector: "", size: "M", measured: { A: 700 }, result: "passed", defects: "", notes: "", ...audit }));
    await assertFails(addDoc(collection(editor, `specSheets/${SKU}/qualityChecks`), { version: 1, date: "2026-12-27", inspector: "", size: "M", measured: {}, result: "maybe", defects: "", notes: "", ...audit }));
    await assertFails(addDoc(collection(editor, `specSheets/${SKU}/productionNotes`), { version: 1, factory: "", date: "ayer", quantities: {}, notes: "", ...audit }));
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), `specSheets/${SKU}/productionNotes`), { version: 1, factory: "", date: "2026-12-27", quantities: {}, notes: "", ...audit, createdBy: "viewer", updatedBy: "viewer" }));
    await assertFails(addDoc(collection(editor, `specSheets/${SKU}/measurements`), { values: {} }));
  });
});

describe("gestión de accesos", () => {
  const newUser = (username: string, role = "editor") => ({ username, displayName: "Nueva", role, active: true, locale: "es", uid: null });

  it("solo el Administrador da accesos", async () => {
    await assertSucceeds(setDoc(doc(as(env, "admin").firestore(), "users", "nueva"), newUser("nueva")));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "users", "otra"), newUser("otra")));
    await assertFails(setDoc(doc(as(env, "stranger").firestore(), "users", "stranger"), { ...newUser("stranger", "admin"), uid: "stranger-uid" }));
  });

  it("rechaza roles inválidos, nombres que no coinciden, nombres inválidos y campos extra", async () => {
    const db = as(env, "admin").firestore();
    await assertFails(setDoc(doc(db, "users", "a1"), newUser("a1", "owner")));
    await assertFails(setDoc(doc(db, "users", "b1"), newUser("c1")));
    await assertFails(setDoc(doc(db, "users", "Con-Guion"), newUser("Con-Guion")));
    await assertFails(setDoc(doc(db, "users", "d1"), { ...newUser("d1"), superpoder: true }));
    await assertFails(setDoc(doc(db, "users", "e1"), { ...newUser("e1"), uid: "alguien" }));
  });

  it("nadie se cambia su propio rol (ni el Administrador) ni se desactiva", async () => {
    await assertFails(updateDoc(doc(as(env, "viewer").firestore(), "users", "viewer"), { role: "admin" }));
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "users", "admin"), { role: "viewer" }));
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "users", "admin"), { active: false }));
  });

  it("el Administrador cambia el rol, desactiva y anula cuentas de otros", async () => {
    const db = as(env, "admin").firestore();
    await assertSucceeds(updateDoc(doc(db, "users", "viewer"), { role: "editor" }));
    await assertSucceeds(updateDoc(doc(db, "users", "editor"), { active: false }));
    await assertSucceeds(updateDoc(doc(db, "users", "viewer"), { uid: null }));
    await assertFails(updateDoc(doc(db, "users", "editor"), { uid: "otra-cuenta" }));
    await assertFails(updateDoc(doc(db, "users", "editor"), { username: "x" }));
  });

  it("al desactivar a alguien pierde el acceso de inmediato", async () => {
    await updateDoc(doc(as(env, "admin").firestore(), "users", "editor"), { active: false });
    await assertFails(getDoc(doc(as(env, "editor").firestore(), "garments/g1")));
  });

  it("nadie borra accesos", async () => {
    await assertFails(deleteDoc(doc(as(env, "admin").firestore(), "users", "viewer")));
  });
});

describe("códigos de invitación", () => {
  const CODE = "ABCDEFGHJK";
  const maria = () => asAccount(env, "maria-uid", authEmail("maria", "m4r14xyz")).firestore();

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "users/maria"), { username: "maria", displayName: "María", role: "editor", active: true, locale: "es", uid: null });
      await setDoc(doc(db, "invites", CODE), { username: "maria" });
    });
  });

  function claim(db: ReturnType<typeof maria>, code = CODE, username = "maria", uid = "maria-uid", email = authEmail("maria", "m4r14xyz")) {
    const batch = writeBatch(db);
    batch.update(doc(db, "users", username), { uid, claimCode: code, claimedAt: serverTimestamp() });
    batch.delete(doc(db, "invites", code));
    batch.set(doc(db, "logins", username), { email });
    return batch.commit();
  }

  it("solo el Administrador crea y ve códigos", async () => {
    await assertSucceeds(setDoc(doc(as(env, "admin").firestore(), "invites", "ZZZZZ22222"), { username: "maria" }));
    await assertFails(setDoc(doc(as(env, "editor").firestore(), "invites", "YYYYY22222"), { username: "editor" }));
    await assertFails(getDoc(doc(maria(), "invites", CODE)));
    await assertSucceeds(getDoc(doc(as(env, "admin").firestore(), "invites", CODE)));
    await assertFails(setDoc(doc(as(env, "admin").firestore(), "invites", "XXXXX22222"), { username: "no-existe" }));
  });

  it("la persona usa su código una vez y queda con acceso", async () => {
    await assertFails(getDoc(doc(maria(), "garments/g1")));
    await assertSucceeds(claim(maria()));
    await assertSucceeds(getDoc(doc(maria(), "garments/g1")));
    // El código ya no existe: no se puede usar otra vez.
    const otra = asAccount(env, "otra-uid", authEmail("maria", "otra1234")).firestore();
    await assertFails(claim(otra, CODE, "maria", "otra-uid", authEmail("maria", "otra1234")));
  });

  it("sin el código correcto no se puede tomar un usuario", async () => {
    await assertFails(claim(maria(), "QQQQQ22222"));
    // Sin borrar el código en la misma operación tampoco.
    const db = maria();
    await assertFails(updateDoc(doc(db, "users/maria"), { uid: "maria-uid", claimCode: CODE, claimedAt: serverTimestamp() }));
  });

  it("el código de una persona no sirve para otro usuario", async () => {
    const pedro = asAccount(env, "pedro-uid", authEmail("viewer", "p3dr0abc")).firestore();
    await assertFails(claim(pedro, CODE, "viewer", "pedro-uid", authEmail("viewer", "p3dr0abc")));
    await assertFails(claim(maria(), CODE, "maria", "otro-uid"));
  });

  it("un usuario desactivado no puede usar su código", async () => {
    await updateDoc(doc(as(env, "admin").firestore(), "users/maria"), { active: false });
    await assertFails(claim(maria()));
  });

  it("logins: cualquiera lee un usuario puntual, nadie lista ni escribe a nombre de otro", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "logins/viewer"), { email: authEmail("viewer") }));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), "logins/viewer")));
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), "logins")));
    await assertFails(setDoc(doc(maria(), "logins/viewer"), { email: authEmail("maria", "m4r14xyz") }));
    await assertFails(setDoc(doc(maria(), "logins/maria"), { email: authEmail("maria", "m4r14xyz") })); // aún sin código
  });
});

describe("configuración inicial (primer Administrador)", () => {
  const william = () => asAccount(env, "w-uid", authEmail("william", "w1ll1am0")).firestore();

  function setup(db: ReturnType<typeof william>, username = "william", uid = "w-uid", role = "admin") {
    const batch = writeBatch(db);
    batch.set(doc(db, "users", username), { username, displayName: "William", role, active: true, locale: "es", uid });
    batch.set(doc(db, "config/setup"), { adminUsername: username, at: serverTimestamp() });
    batch.set(doc(db, "logins", username), { email: authEmail("william", "w1ll1am0") });
    return batch.commit();
  }

  it("la primera persona queda como Administrador, una sola vez", async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "config/setup")));
    await assertFails(setup(william(), "william", "otro-uid"));
    await assertFails(setup(william(), "william", "w-uid", "editor"));
    await assertSucceeds(setup(william()));
    await assertSucceeds(getDoc(doc(william(), "garments/g1")));
    const intruso = asAccount(env, "x-uid", authEmail("intruso", "x1x1x1x1")).firestore();
    await assertFails(setup(intruso, "intruso", "x-uid"));
  });

  it("si la app ya tiene Administrador, nadie más puede configurarla", async () => {
    await assertFails(setup(william()));
  });
});

describe("registro de actividades", () => {
  const entry = (who: "editor" | "viewer") => ({
    actorUid: `${who}-uid`, actorUsername: who, action: "login", entityType: "user",
    entityId: `${who}-uid`, summary: "Inicio de sesión", at: serverTimestamp(),
  });

  it("cada usuario registra sus propias acciones con la hora del servidor", async () => {
    await assertSucceeds(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), entry("viewer")));
  });

  it("no se puede registrar a nombre de otra persona ni con otra hora", async () => {
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), entry("editor")));
    await assertFails(addDoc(collection(as(env, "viewer").firestore(), "activityLogs"), { ...entry("viewer"), at: new Date(2000, 1, 1) }));
  });

  it("nadie edita ni borra registros", async () => {
    await assertFails(updateDoc(doc(as(env, "admin").firestore(), "activityLogs/l1"), { action: "x" }));
    await assertFails(deleteDoc(doc(as(env, "admin").firestore(), "activityLogs/l1")));
  });
});
