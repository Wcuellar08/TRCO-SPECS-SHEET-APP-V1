# FIREBASE_SETUP — Configuración de Firebase

**Decisiones de TRCO (2026-12-08):**
- La app se publica en **GitHub Pages** (sin servidor).
- Se usa el **plan gratuito de Firebase (Spark)**, sin tarjeta.
- Un solo proyecto real por ahora. Las pruebas se hacen en la computadora con **Firebase Emulator Suite**, que nunca toca datos reales.

> **Límite del plan gratuito:** incluye Authentication y Cloud Firestore, pero **no** Cloud Storage (desde febrero de 2026), Cloud Functions ni App Hosting. Por eso, por ahora, no se pueden subir fotos. Se decidirá cuando lleguemos a la Biblioteca de prendas.

---

## 1. Crear el proyecto (una sola vez)

1. Entra a https://console.firebase.google.com con la cuenta de TRCO.
2. **Crear un proyecto** → nombre `TRCO Spec Manager` → **desactiva Google Analytics** → Crear.
3. En la página del proyecto pulsa **`</>`** (Web) → apodo `trco-spec-manager-web` → **no** marques Firebase Hosting → Registrar.
4. Copia los 6 valores de `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). **No son secretos**: identifican el proyecto. Se guardan en GitHub como *Variables* de Actions.

## 2. Authentication

1. **Compilación / Build → Authentication → Comenzar**.
2. **Método de acceso:** activa **Correo electrónico/contraseña**.
3. **Configuración → Acciones del usuario:** **desmarca "Habilitar creación (registro)"**. Así nadie puede crearse una cuenta solo.
4. **Configuración → Dominios autorizados → Agregar dominio:** `wcuellar08.github.io`. Sin esto, el inicio de sesión no funciona desde el link.

## 3. Cloud Firestore

1. **Build → Firestore Database → Crear base de datos** → ubicación `us-central1` (no se puede cambiar después) → modo **producción**.
2. Pestaña **Reglas:** borra todo, pega el contenido de [`firestore.rules`](firestore.rules) y pulsa **Publicar**.
   **Estas reglas son la seguridad de la app.** Cada vez que cambien en GitHub hay que volver a publicarlas (se avisará en el CHANGELOG).
3. Pestaña **Índices:** se crean solos cuando la app los pida (Firebase muestra un enlace en el error). La lista está en `firestore.indexes.json`.

## 4. Primer Administrador (una sola vez)

1. **Authentication → Usuarios → Agregar usuario:** tu correo real y una contraseña segura.
2. **Firestore → Iniciar colección:** ID `users`.
   - ID del documento: **tu correo en minúsculas** (p. ej. `william@ejemplo.com`).
   - Campos: `email` (string, el mismo correo), `displayName` (string, tu nombre), `role` (string, `admin`), `active` (boolean, `true`), `locale` (string, `es`).
3. Abre el link de la app, entra con tu correo y contraseña, y **verifica tu correo** con el enlace que te llega.

## 5. Dar acceso a otra persona

1. En la app: **Usuarios → Dar acceso**: nombre, correo y rol.
2. En Firebase: **Authentication → Agregar usuario** con ese mismo correo y una contraseña temporal.
3. La persona entra, verifica su correo y puede cambiar su contraseña con "¿Olvidaste tu contraseña?".

## 6. Cómo funciona la seguridad sin servidor

- El rol de cada persona está en `users/{correo}`. Las **Security Rules** lo leen en **cada** lectura o escritura; ocultar botones en la app es solo comodidad.
- Solo cuentan los correos **verificados**; así nadie puede hacerse pasar por un correo que no es suyo.
- Solo el Administrador puede dar accesos o cambiar roles, y **nadie puede cambiar su propio rol ni desactivarse** (siempre queda al menos un Administrador).
- Desactivar a alguien le quita el acceso a los datos **de inmediato**.
- Las reglas se prueban automáticamente con los emuladores: `npm run test:rules`.

## 7. Firebase Emulator Suite (pruebas en la computadora)

Requisitos: Node.js 22 y Java 21.

```bash
npm run local        # emuladores + usuarios de prueba + app en http://localhost:3000
npm run test:rules   # prueba las Security Rules
```

El proyecto de los emuladores se llama `demo-trco-spec-manager`: el prefijo `demo-` garantiza que nunca se conecta a servicios reales.

## 8. Credenciales

- No se usa ninguna clave privada ni cuenta de servicio en la app.
- `.gitignore` bloquea archivos `.env.local` y cuentas de servicio por si acaso.
- El repositorio es **público**: nunca subir contraseñas reales.
