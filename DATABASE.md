# DATABASE — Diseño de la base de datos (Cloud Firestore)

**Estado:** Fase 2 — diseño completo, pendiente de aprobación de TRCO.
**Código relacionado:** `src/lib/domain/` (esquemas, tallas, medidas, rutas), `firestore.rules`, `storage.rules`, `firestore.indexes.json`.

---

## 1. Decisiones de TRCO

| Pregunta | Decisión |
|---|---|
| Tallas | **Depende de la prenda.** Playeras y prendas superiores en **letras** (XXS–XXXL). Pantalones y jeans en **números** (24–46). Gorras y accesorios en **talla única** (OS). Se asigna automáticamente por categoría y se puede cambiar. |
| Unidad | **Solo centímetros** por ahora. |
| Fichas | **Una ficha técnica por cada color** (variante). |

## 2. Decisiones técnicas

1. **Medidas en milímetros enteros.** 48.5 cm se guarda como `485`. Las computadoras cometen errores mínimos con decimales (0.1 + 0.2 = 0.30000000000000004); con enteros la precisión es exacta. La app muestra siempre centímetros. Precisión máxima: 0.1 cm.
2. **Nunca se redondea en silencio.** Si alguien escribe `48.55`, la app lo rechaza y pide corregir.
3. **Una ficha por color garantizada.** El ID del documento de la ficha (`specSheets/{id}`) es el mismo ID de la variante. Es imposible crear dos fichas para el mismo color.
4. **Las fichas copian, no enlazan.** Al crear una ficha desde una plantilla, los puntos de medida se **copian**. Al usar un diseño, se copian su código, nombre y archivo. Cambiar la plantilla o el diseño después **no** altera fichas existentes.
5. **Versiones inmutables.** Al aprobar, se guarda una copia completa en `versions/vNNNN`. Las reglas de seguridad impiden modificarla o borrarla.
6. **Sin servidor (GitHub Pages).** El navegador lee y escribe directamente en Firestore; las **Security Rules** validan rol, cuenta unida y datos en cada operación.
7. **Roles en Firestore.** El rol (`admin`, `editor`, `viewer`) y el estado `active` se guardan en `users/{usuario}`, junto con el `uid` de la cuenta de Firebase unida. Las reglas lo leen en cada operación.
8. **Documentos pequeños.** Todos los arreglos tienen límite; lo que puede crecer (medidas, estampados, notas, controles, versiones) va en subcolecciones.

## 3. Mapa de colecciones

```
users/{usuario}                             ← ID = nombre de usuario (sin correos)
invites/{código}                            ← códigos de invitación de un solo uso
logins/{usuario}                            ← correo interno para iniciar sesión
config/setup                                ← existe cuando ya hay primer Administrador
garments/{código}                           ← ID = código de la prenda (HD-001)
garmentVariants/{sku}                       ← un documento por color; ID = SKU (HD-001-NEGRO)
garmentPhotos/{photoId}                     ← fotos JPEG comprimidas (plan gratuito, sin Storage)
artworks/{código}                           ← ID = código del diseño (AR-001)
  └─ chunks/{0..9}                          ← vista PNG (≤ 4000 px, ≤ 8 MB) en pedazos de 900 KB
measurementTemplates/{templateId}
  └─ fields/{fieldId}                       ← puntos de medida de la plantilla
specSheets/{variantId}                      ← misma ID que la variante (1 ficha por color)
  ├─ measurements/{fieldId}                 ← punto de medida + valor por talla (mm)
  ├─ placements/{placementId}               ← ubicación y medidas de cada estampado
  ├─ productionNotes/{noteId}
  ├─ qualityChecks/{checkId}
  └─ versions/{vNNNN}                       ← copia inmutable al aprobar
        ├─ measurements/{fieldId}
        └─ placements/{placementId}
activityLogs/{logId}
```

## 4. Campos por colección

Todos los documentos editables llevan además `createdAt`, `createdBy`, `updatedAt`, `updatedBy` (los pone el servidor).

### `users/{usuario}`
| Campo | Tipo | Notas |
|---|---|---|
| username | texto | 2–30: minúsculas, números, `.` o `_` |
| uid | texto o null | Cuenta de Firebase unida; null = esperando código |
| claimCode, claimedAt | texto, fecha | Último código usado y cuándo |
| displayName | texto | |
| role | `admin` \| `editor` \| `viewer` | Lo leen las Security Rules |
| active | booleano | Desactivado = no puede entrar |
| locale | `es` \| `en` | Idioma preferido |

### `garments/{código}` — prenda base
| Campo | Tipo | Notas |
|---|---|---|
| code | texto | Igual al ID. Único, mayúsculas, no cambia. Ej. `HD-001` |
| name | texto | |
| category | enum | tshirt, long_sleeve, tank_top, polo, shirt, hoodie, crewneck, jacket, joggers, shorts, pants, jeans, cap, accessory, other |
| sizeSystem | `letter` \| `numeric` \| `one_size` | Por defecto según categoría |
| sizes | lista (1–25) | Tallas disponibles, en orden |
| season, collection, description | texto | |
| fabric | texto | Ej. "100% algodón peinado" |
| weightGsm | entero o null | Gramaje (g/m²) |
| supplier | texto | |
| status | `draft` \| `active` \| `discontinued` | |
| coverThumb | bytes o null | Miniatura JPEG de portada (≤ 60 KB) |

### `garmentVariants/{sku}` — un color de la prenda
| Campo | Tipo | Notas |
|---|---|---|
| sku | texto | Igual al ID. Se sugiere `CÓDIGO-COLOR`; no cambia. También es el ID de su ficha técnica |
| garmentCode | texto | Prenda a la que pertenece (debe existir; no cambia) |
| colorName | texto | Ej. "Negro ónix" |
| colorHex | `#RRGGBB` o null | |
| pantone | texto | Opcional |
| status | enum | |

### `garmentPhotos/{photoId}` — foto de un color
Decisión de TRCO (2026-12-08): con el plan gratuito no hay Cloud Storage, así que las fotos se guardan en Firestore. La app las comprime en el navegador.
| Campo | Tipo | Notas |
|---|---|---|
| garmentCode, sku | texto | A qué prenda y color pertenece |
| view | front, back, side, detail, other | Vista |
| contentType | `image/jpeg` | Siempre JPEG (los PNG se convierten; transparencia en blanco) |
| image | bytes | Lado mayor ≤ 1600 px, ≤ 900 KB |
| thumb | bytes | Lado mayor ≤ 320 px, ≤ 60 KB |
| width, height | entero | Tamaño de `image` |
| createdAt, createdBy | | No se editan; solo el Administrador las borra |

### `artworks/{código}` — diseño (solo PNG)
Decisión de TRCO (2026-12-27): los PNG originales (38–40 MB) se quedan en el **Google Drive** de TRCO y el diseño guarda el enlace (`driveUrl`). En la app (plan gratuito, sin Storage) se guarda una **vista PNG de alta calidad** con transparencia: lado mayor hasta 4000 px y máximo 8 MB, partida en pedazos de 900 KB en `artworks/{código}/chunks/{n}` (máx. 10). Si el original ya es pequeño (≤ 8 MB y ≤ 4000 px), se guarda tal cual. La base de datos gratuita tiene 1 GB en total (≈ 150+ diseños).
| Campo | Tipo | Notas |
|---|---|---|
| code | texto | Igual al ID; no cambia |
| name, description | texto | |
| technique | enum | screen_print, dtf, embroidery, sublimation, vinyl, puff, other |
| inkColors | lista (máx. 16) | `{ name, hex o null, pantone }` |
| widthMm, heightMm | entero (mm) o null | Tamaño de impresión |
| status | `active` \| `archived` | |
| driveUrl | texto | Enlace `https://drive.google.com/...` al PNG original (opcional, editable) |
| file | mapa | Original: `originalName, sizeBytes, widthPx, heightPx`. Vista: `storedBytes, storedWidthPx, storedHeightPx, storedIsOriginal, chunkCount`. No cambia |
| thumb | bytes | Miniatura PNG (≤ 480 px, ≤ 150 KB, con transparencia) |
| ready | booleano | `false` mientras se suben los pedazos; `true` cuando el archivo está completo |
| **chunks/{n}**: data | bytes | Pedazo `n` de la vista PNG (≤ 900 KB). No se edita; solo el Administrador lo borra |

### `measurementTemplates/{templateId}` y `fields/{fieldId}`
| Campo | Tipo | Notas |
|---|---|---|
| name, category, sizeSystem, sizes | | Igual que en prendas |
| unit | `cm` | |
| **fields/**: code | texto | Ej. "A", "B1" |
| **fields/**: name, howToMeasure | texto es/en | |
| **fields/**: toleranceMm | entero (mm) | ± tolerancia |
| **fields/**: order | entero | Orden en la tabla |
| **fields/**: guideImage | archivo | Dibujo de cómo medir (opcional) |

### `specSheets/{variantId}` — ficha técnica
| Campo | Tipo | Notas |
|---|---|---|
| garmentId, variantId | ID | |
| garmentCode, garmentName, colorName | texto | Copias para listados y PDF |
| sizeSystem, sizes, unit | | Copiadas al crear |
| sourceTemplateId | ID | Solo informativo |
| status | `draft` → `in_review` → `approved` → `archived` | |
| currentVersionNumber | entero | Versión en la que se trabaja |
| latestApprovedVersionNumber | entero | Última aprobada |
| materials | lista (máx. 40) | Material, detalle, cantidad |
| careInstructions, labelInstructions | texto es/en | |
| notes | texto | |

**`measurements/{fieldId}`**: los mismos campos que un punto de plantilla, más `values`: mapa talla → mm. Ej.: `{ "S": 500, "M": 520, "L": 540 }`. La app verifica que tenga todas las tallas de la ficha y avisa si una talla mayor mide menos que una menor.

**`placements/{placementId}`**: artworkId + copia de código, nombre y archivo del diseño; `location` (front_center, front_left_chest, back_center, back_neck, left_sleeve, hood, leg_left…), `widthMm`, `heightMm`, `reference` (`from`: "costura del cuello", `distanceMm`: 80), técnica, colores, notas.

**`productionNotes/{noteId}`**: versión, fábrica/taller, fecha, cantidades por talla, notas.

**`qualityChecks/{checkId}`**: versión, fecha, inspector, talla de la muestra, medidas reales por punto (mm), defectos, resultado (`pending`/`passed`/`failed`).

**`versions/{vNNNN}`**: copia completa de la ficha al aprobar + `approvedAt`, `approvedBy`, y sus propias subcolecciones `measurements` y `placements`. Nunca cambia.

### `activityLogs/{logId}`
| Campo | Tipo |
|---|---|
| actorUid, actorUsername | texto |
| action | create, update, delete, upload, submit_review, approve, archive, role_change, login |
| entityType, entityId | qué se modificó |
| summary | texto |
| at | fecha |

## 5. Consultas principales e índices

| Pantalla | Consulta |
|---|---|
| Catálogo | `garments` por `status` o `category`, ordenadas por `updatedAt` |
| Prenda | `garmentVariants` donde `garmentId == X` |
| Ficha | `specSheets/{variantId}` + subcolecciones |
| Historial | `specSheets/{id}/versions` ordenadas por ID (`v0001`, `v0002`…) |
| Fichas por revisar | `specSheets` por `status`, ordenadas por `updatedAt` |
| Actividad de un elemento | `activityLogs` donde `entityId == X`, por `at` |

Los índices compuestos están en `firestore.indexes.json`.

## 6. Archivos en Firebase Storage

```
garments/{garmentId}/variants/{variantId}/images/{fileId}.png|jpg|jpeg   ← original
garments/{garmentId}/variants/{variantId}/thumbnails/{fileId}.webp       ← miniatura (servidor)
artworks/{artworkId}/original/{fileId}.png                               ← original
artworks/{artworkId}/thumbnails/{fileId}.webp                            ← miniatura (servidor)
specSheets/{specSheetId}/pdf/v0003-es.pdf                                ← PDF (servidor)
```

En Firestore se guarda la **ruta** del archivo, nunca un enlace público.

## 7. Reglas de seguridad

- `firestore.rules`: requiere un acceso activo en `users/{usuario}` unido al `uid` de la cuenta; `invites` solo los ve el Administrador y se usan una vez; `logins` se lee de a uno (no se puede listar). Lectura para los tres roles; crear/editar para Administrador y Editor; eliminar solo Administrador; `users` solo lo gestiona el Administrador (sin modificarse a sí mismo); versiones aprobadas inmutables; `activityLogs` solo a nombre propio, sin edición, lectura solo Administrador.
- `storage.rules`: mismo modelo de roles (leído de Firestore); fotos PNG/JPG y diseños solo PNG; originales no se reemplazan ni borran. Storage requiere plan Blaze en proyectos nuevos.
- **Probadas:** 25 pruebas en `tests/rules/` (`npm run test:rules`).
