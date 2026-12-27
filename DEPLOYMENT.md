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

Los 6 valores públicos de Firebase (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`) están en **`.env.production`**. No son secretos: cualquier app web de Firebase los muestra en el navegador. Mientras estén vacíos, el link abre pero la pantalla de inicio de sesión dice que Firebase no está configurado.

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

## Reglas de Firestore automáticas

Cada vez que se publica la app (push a `main`), GitHub Actions también publica `firestore.rules` en Firebase con `scripts/deploy-rules.mjs`. Así no hay que copiarlas a mano en la consola.

Configuración (una sola vez):
1. Firebase Console → ⚙️ **Configuración del proyecto** → **Cuentas de servicio** → **Generar nueva clave privada**. Se descarga un archivo `.json`.
2. Abre el archivo con el Bloc de notas, selecciona todo y cópialo.
3. GitHub → repositorio → **Settings → Secrets and variables → Actions → New repository secret**. Nombre: `FIREBASE_SERVICE_ACCOUNT`. Valor: pega el contenido. **Add secret**.
4. Borra el archivo `.json` de tu computadora (y vacía la papelera).

> ⚠️ Esa clave es una llave maestra del proyecto: solo va en los secretos de GitHub. Nunca se sube al repositorio ni se comparte por chat.

Si el secreto no existe, el paso se salta y las reglas se pueden seguir pegando a mano.
