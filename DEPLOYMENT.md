# DEPLOYMENT — Ramas, revisión y publicación

> **Nota (2026-12-08):** el repositorio es **público** por decisión de TRCO, y por ahora la app se desarrolla en local. La forma de publicar se revisará en la Fase 12, porque Firebase App Hosting requiere el plan Blaze y TRCO prefiere el plan gratuito.

## 1. Ramas de Git

| Rama | Propósito |
|---|---|
| `main` | Versión de **producción**. Solo recibe cambios aprobados desde `development`. |
| `development` | Desarrollo general y pruebas. Se publica en el entorno de desarrollo. |
| `feature/<nombre>` | Una rama por funcionalidad (p. ej. `feature/biblioteca-prendas`). Se une a `development` mediante Pull Request. |

Flujo:

```
feature/* ──PR──▶ development ──PR aprobado──▶ main ──▶ producción
```

## 2. Verificación automática (CI)

El archivo `.github/workflows/ci.yml` ejecuta en cada Pull Request:

1. `npm run lint` — revisa el estilo y errores comunes.
2. `npm run typecheck` — revisa los tipos de TypeScript.
3. `npm test` — pruebas automáticas.
4. `npm run build` — compila la app como en producción.

Un Pull Request con alguna verificación en rojo **no** debe aprobarse.

## 3. Protecciones recomendadas en GitHub

En *Settings → Branches* del repositorio, para `main` y `development`:
- Requerir Pull Request antes de unir.
- Requerir que la verificación **CI** pase.
- Bloquear *force push* y borrado de la rama.

## 4. Publicación con Firebase App Hosting (Fase 12)

- Se crea un **backend de App Hosting** en cada proyecto de Firebase, conectado a este repositorio de GitHub:
  - Proyecto de desarrollo → rama `development`.
  - Proyecto de producción → rama `main`.
- Cada vez que se une un Pull Request aprobado a esa rama, App Hosting construye y publica automáticamente.
- Las variables de entorno se definen por backend en `apphosting.yaml` / consola de Firebase, con los secretos en **Cloud Secret Manager**. Nunca en el repositorio.
- **No** se usa GitHub Pages ni exportación estática de Next.js.

## 5. Comandos locales

```bash
npm install        # instalar dependencias (Node.js 22)
npm run dev        # servidor de desarrollo en http://localhost:3000
npm run check      # lint + tipos + pruebas + build (lo mismo que CI)
```
