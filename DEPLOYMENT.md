# DEPLOYMENT — Publicación en GitHub Pages

**Decisión de TRCO (2026-12-08):** la app se publica en **GitHub Pages**, gratis y sin tarjeta.

**Link:** https://wcuellar08.github.io/TRCO-SPECS-SHEET-APP-V1/

> Esto reemplaza el plan original (Firebase App Hosting, sin GitHub Pages ni exportación estática). Consecuencias: no hay servidor propio; toda la seguridad de los datos la aplican las Firebase Security Rules (ver `FIREBASE_SETUP.md` §6).

## 1. Cómo se publica

1. Los cambios se preparan en una rama de trabajo y se revisan.
2. Al unirlos a **`main`**, GitHub Actions (`.github/workflows/pages.yml`):
   - instala dependencias y ejecuta las pruebas,
   - compila la app como archivos estáticos (`next build` con `output: "export"`),
   - publica la carpeta `out/` en GitHub Pages.
3. En 1–3 minutos el link muestra la versión nueva.

También se puede publicar manualmente: **Actions → Publicar en GitHub Pages → Run workflow**.

## 2. Configuración de Firebase para la publicación

En GitHub: **Settings → Secrets and variables → Actions → Variables**:

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

Mientras falten, el link abre pero la pantalla de inicio de sesión dice que Firebase no está configurado.

**Importante:** las **Security Rules no se publican con GitHub Pages**. Cuando `firestore.rules` cambie, hay que pegarlas en la consola de Firebase (ver `FIREBASE_SETUP.md` §3).

## 3. Ramas

| Rama | Propósito |
|---|---|
| `main` | Versión publicada en el link. |
| `development` | (Opcional, futura) integración antes de `main`. |
| `feature/<nombre>` / `claude/...` | Trabajo de cada funcionalidad. Se une a `main` con revisión. |

## 4. Verificación automática (CI)

`.github/workflows/ci.yml` ejecuta en cada Pull Request: lint, tipos, pruebas, pruebas de Security Rules con emuladores y build. Un Pull Request en rojo no debe aprobarse.

## 5. Comandos locales

```bash
npm install
npm run local      # emuladores + usuarios de prueba + app en http://localhost:3000
npm run check      # lint + tipos + pruebas + reglas + build (lo mismo que CI)
```
