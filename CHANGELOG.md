# CHANGELOG — Registro de cambios

Formato basado en *Keep a Changelog*. Versiones según *Semantic Versioning*.

## [Sin publicar]

### Fase 2 — Diseño de la base de datos (2026-12-08)

#### Añadido
- Diseño completo de Cloud Firestore en `DATABASE.md` (colecciones, subcolecciones, campos, consultas e índices).
- Modelo de datos en código (`src/lib/domain/`):
  - Tallas por categoría: letras para playeras y prendas superiores, números para pantalones y jeans, talla única para gorras y accesorios.
  - Medidas guardadas en milímetros enteros y mostradas en centímetros, sin redondeos silenciosos.
  - Esquemas de validación con Zod para todas las colecciones.
  - Rutas de Firestore y Storage; una ficha por color (ID de ficha = ID de variante); versiones `v0001`, `v0002`…
- Borradores de `firestore.rules`, `storage.rules` y `firestore.indexes.json` (se prueban en la Fase 4).
- 27 pruebas nuevas (39 en total).

#### Cambiado
- `PROJECT_SPEC.md`: tallas por tipo de prenda, solo centímetros y una ficha por color.

### Fase 1 — Preparación del proyecto (2026-12-08)

#### Añadido
- Proyecto base con Next.js 16 (App Router), React 19, TypeScript estricto y Tailwind CSS 4.
- shadcn/ui configurado (`components.json`) con los componentes `button`, `card`, `badge` y `dropdown-menu`.
- Lucide Icons.
- Tipografía General Sans preparada (`public/fonts`); usa la fuente del sistema mientras falte el archivo.
- Interfaz bilingüe español/inglés con idioma en la URL (`/es`, `/en`), selector de idioma y cookie para recordarlo. Español por defecto.
- Errores con mensajes en español e inglés (`src/lib/errors.ts`).
- Página de inicio con el estado del proyecto y los módulos planeados.
- Cabeceras de seguridad y bloqueo de indexación en buscadores.
- Pruebas automáticas con Vitest (idiomas, diccionarios y errores).
- Verificación automática en GitHub Actions (lint, tipos, pruebas y build).
- `.env.example` y reglas de `.gitignore` para nunca subir credenciales.
- Documentación en español: README, PROJECT_SPEC, ARCHITECTURE, DATABASE (borrador), FIREBASE_SETUP (preliminar), DEPLOYMENT, BACKUP_AND_RECOVERY (plan) y CHANGELOG.
