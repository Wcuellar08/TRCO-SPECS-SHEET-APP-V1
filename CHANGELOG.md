# CHANGELOG — Registro de cambios

Formato basado en *Keep a Changelog*. Versiones según *Semantic Versioning*.

## [Sin publicar]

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
