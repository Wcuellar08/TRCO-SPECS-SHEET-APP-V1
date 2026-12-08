# DATABASE — Diseño de la base de datos (Cloud Firestore)

> **Estado: borrador inicial (Fase 1).** El diseño detallado, con todos los campos, índices y ejemplos, se completa y se somete a aprobación en la **Fase 2**.

## 1. Principios

- Se usa **Cloud Firestore** (base de datos de documentos). **No** se replica una estructura SQL.
- El diseño parte de las **consultas reales** de la app (catálogo, ficha de una prenda, versiones de una ficha).
- Se evitan documentos muy grandes y arreglos sin límite: lo que puede crecer va en **subcolecciones**.
- Las **versiones aprobadas** de una ficha son **copias independientes** e inmutables.
- Las medidas se guardan como **números** junto con su **unidad** (`cm` o `in`); nunca como texto.

## 2. Colecciones principales (propuesta)

| Colección | Contenido |
|---|---|
| `users` | Perfil del usuario, rol (`admin`, `editor`, `viewer`), estado activo. |
| `garments` | Prenda base: código, nombre, categoría, temporada, tela, estado. |
| `garmentVariants` | Variante (color) de una prenda: referencia a `garmentId`, color, SKU, fotos. |
| `artworks` | Diseño PNG: nombre, código, técnica, colores, ruta del archivo en Storage. |
| `measurementTemplates` | Plantilla por tipo de prenda: tallas, unidad. |
| `specSheets` | Ficha técnica "viva" (borrador o en revisión) de una prenda/variante. |
| `activityLogs` | Registro de actividades (solo escritura desde el servidor). |

## 3. Subcolecciones (propuesta)

```
measurementTemplates/{templateId}
  └─ fields/{fieldId}                 Puntos de medida (POM) de la plantilla

specSheets/{specSheetId}
  ├─ measurementFields/{fieldId}      Puntos de medida copiados a esta ficha
  │     (medidas por talla: { XS: 48.5, S: 50, ... }, tolerancia)
  ├─ placements/{placementId}         Ubicaciones de estampados y sus medidas
  ├─ productionNotes/{noteId}         Notas de producción
  ├─ qualityChecks/{checkId}          Controles de calidad
  └─ versions/{versionId}             Copias inmutables aprobadas (v1, v2…)
        ├─ measurementFields/{fieldId}
        └─ placements/{placementId}
```

## 4. Preguntas para la Fase 2

1. ¿Las tallas son siempre letras (XS–XXL) o también números (28, 30, 32…)?
2. ¿Unidad principal: centímetros, pulgadas o ambas?
3. ¿Una ficha técnica corresponde a la prenda completa o a cada color (variante)?
