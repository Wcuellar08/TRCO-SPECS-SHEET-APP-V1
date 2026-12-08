# FIREBASE_SETUP — Configuración de Firebase

**Estado:** Fase 3. El código ya está preparado.

> **Decisión de TRCO (2026-12-08):** por ahora todo se desarrolla **en local con Firebase Emulator Suite** (sin proyectos en la nube y sin costo). Los proyectos de Firebase se crearán más adelante.
>
> **Plan gratuito (Spark) — límites a considerar cuando se cree el proyecto real:** el plan Spark incluye Authentication y Cloud Firestore, pero **no** incluye Cloud Storage (desde febrero de 2026), Firebase App Hosting ni Cloud Functions; esos requieren el plan Blaze (pago por uso, con capa gratuita). Antes de publicar se decidirá cómo guardar imágenes y dónde alojar la app. Los emuladores sí incluyen todo, así que el desarrollo local no se ve afectado.

---

## 1. Dos proyectos independientes

| Entorno | ID sugerido del proyecto | Rama de GitHub | Uso |
|---|---|---|---|
| Desarrollo | `trco-spec-manager-dev` | `development` | Pruebas y datos de demostración |
| Producción | `trco-spec-manager-prod` | `main` | Datos reales y usuarios autorizados |
| Emuladores (local) | `demo-trco-spec-manager` | — | Pruebas en la computadora, sin internet ni datos reales |

> Si Firebase dice que el ID ya existe, te dará uno con terminación distinta (p. ej. `trco-spec-manager-dev-1a2b3`). Anota el ID final: se actualiza en `.firebaserc` y en `apphosting.*.yaml`.

**Nunca** se copian datos reales a desarrollo ni datos de prueba a producción.

## 2. Pasos en la consola (hacer dos veces: primero desarrollo, después producción)

### Paso 1 — Crear el proyecto
1. Entra a https://console.firebase.google.com con la cuenta de TRCO.
2. Pulsa **Crear un proyecto** / **Create a project**.
3. Nombre: `TRCO Spec Manager DEV` (o `PROD`). Revisa el ID debajo del nombre.
4. **Google Analytics:** desactívalo (no se necesita).
5. Pulsa **Crear proyecto**.

### Paso 2 — Plan (decisión pendiente; ver nota al inicio)
1. En el menú de abajo a la izquierda pulsa **Spark → Actualizar** y elige **Blaze** (pago por uso).
   Es necesario para App Hosting y Cloud Functions. Tiene una capa gratuita amplia; una app privada con pocos usuarios normalmente cuesta muy poco o nada.
2. Al activar Blaze, crea una **alerta de presupuesto** (por ejemplo 10 USD al mes). La alerta avisa por correo; no detiene el servicio.

### Paso 3 — Registrar la App web
1. En la página principal del proyecto pulsa el icono **`</>`** (Web).
2. Apodo: `trco-spec-manager-web`. **No** marques "Firebase Hosting" (usaremos App Hosting).
3. Firebase mostrará un bloque `firebaseConfig` con `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` y `appId`.
4. **Copia esos 6 valores** y envíalos. No son secretos (identifican el proyecto); aun así no los publiques.

### Paso 4 — Authentication
1. Menú **Compilación / Build → Authentication → Comenzar**.
2. Pestaña **Método de acceso**: activa **Correo electrónico/contraseña** (sin "vínculo de correo").
3. Pestaña **Configuración → Acciones del usuario**: **desmarca "Habilitar creación (registro)"**. Así nadie puede registrarse solo.

### Paso 5 — Cloud Firestore
1. **Build → Firestore Database → Crear base de datos**.
2. Ubicación: **`us-central1`** (o la más cercana disponible en EE. UU.). *No se puede cambiar después.*
3. Modo: **producción** (reglas cerradas). Las reglas reales se publican desde el repositorio.

### Paso 6 — Storage
1. **Build → Storage → Comenzar**.
2. Misma ubicación que Firestore. Modo **producción**.

### Paso 7 — App Check (se termina en la Fase 4)
1. **Build → App Check → Comenzar**, registrar la App web con **reCAPTCHA Enterprise**.
2. Copiar la **clave del sitio** (*site key*) y enviarla.
3. En desarrollo se registra un **token de depuración** para poder probar desde la computadora.
4. **No** activar "Aplicar / Enforce" hasta que la app funcione con App Check (Fase 4); si se activa antes, bloquea la app.

## 3. Qué hace el código con esos valores

| Archivo | Para qué |
|---|---|
| `.env.local` (no se sube) | Configuración de **desarrollo** en tu computadora. Se crea copiando `.env.example`. |
| `apphosting.yaml` | Configuración común de App Hosting (servidores, memoria). |
| `apphosting.development.yaml` | Valores públicos del proyecto de desarrollo. |
| `apphosting.production.yaml` | Valores públicos del proyecto de producción. |
| `.firebaserc` | Alias `dev` y `prod` para la herramienta `firebase`. |
| `firebase.json` | Reglas, índices y puertos de los emuladores. |
| `src/lib/firebase/config.ts` | Lee y valida las variables. Prohíbe emuladores en producción. |
| `src/lib/firebase/client.ts` | Firebase en el navegador (Auth, Firestore, Storage, App Check). |
| `src/lib/firebase/admin.ts` | Firebase Admin SDK, **solo servidor**. |

## 4. Credenciales: reglas de oro

- La configuración web (`NEXT_PUBLIC_FIREBASE_*`) **no es secreta**, pero se separa por entorno.
- El **Admin SDK no usa archivos de clave**. En App Hosting usa automáticamente la cuenta de servicio del servidor; en la computadora usa los emuladores o `gcloud auth application-default login`.
- **Nunca** descargues una "clave privada de cuenta de servicio" (archivo JSON) ni la pegues en el chat o en GitHub. `.gitignore` bloquea estos archivos por si acaso.
- Los secretos que se necesiten en el futuro van en **Cloud Secret Manager** y se referencian con `secret:` en `apphosting.*.yaml`.

## 5. Firebase Emulator Suite (pruebas locales)

Requisitos: Node.js 22 y **Java 21**.

```bash
npm run emulators     # inicia Auth, Firestore y Storage locales. Panel en http://localhost:4000
npm run test:rules    # prueba las Security Rules contra los emuladores
```

Con `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` en `.env.local`, la app usa el proyecto ficticio `demo-trco-spec-manager`: todo queda en la computadora.

## 6. Publicar reglas e índices (cuando existan los proyectos)

```bash
npx firebase login
npx firebase deploy --only firestore,storage --project dev
# Producción solo con aprobación:
npx firebase deploy --only firestore,storage --project prod
```

## 7. Pendiente

- [ ] Crear proyecto de desarrollo y copiar su configuración.
- [ ] Crear proyecto de producción y copiar su configuración.
- [ ] Actualizar IDs en `.firebaserc` y valores `PENDIENTE` en `apphosting.*.yaml`.
- [ ] Publicar reglas e índices en desarrollo.
- [ ] App Check (Fase 4).
- [ ] Backends de App Hosting conectados a GitHub (Fase 12).
