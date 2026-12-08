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
4. Copia los 6 valores de `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). **No son secretos**: identifican el proyecto. Se guardan en `.env.production`.

## 2. Authentication

1. **Compilación / Build → Authentication → Comenzar**.
2. **Método de acceso:** activa **Correo electrónico/contraseña** (Email/Password). Deja **desactivado** "Vínculo de correo electrónico".
3. **Configuración → Acciones del usuario:** deja **activado** "Habilitar creación (registro)". La app lo necesita para que cada persona cree su contraseña con su código. Aunque alguien cree una cuenta por su cuenta, **no tendrá acceso a nada** sin un código de invitación (lo impiden las Security Rules).
4. **Configuración → Dominios autorizados → Agregar dominio:** `wcuellar08.github.io`. Sin esto, el inicio de sesión no funciona desde el link.

## 3. Cloud Firestore

1. **Build → Firestore Database → Crear base de datos** → ubicación `us-central1` (no se puede cambiar después) → modo **producción**.
2. Pestaña **Reglas:** borra todo, pega el contenido de [`firestore.rules`](firestore.rules) y pulsa **Publicar**.
   **Estas reglas son la seguridad de la app.** Cada vez que cambien en GitHub hay que volver a publicarlas (se avisará en el CHANGELOG).
3. Pestaña **Índices:** se crean solos cuando la app los pida (Firebase muestra un enlace en el error). La lista está en `firestore.indexes.json`.

## 4. Primer Administrador (una sola vez, desde la app)

1. Abre el link de la app. Mientras no haya Administrador, la pantalla de inicio de sesión muestra **"Hacer la configuración inicial"**.
2. Escribe tu nombre, un **usuario** (p. ej. `william`) y tu contraseña.
3. Listo: quedas como Administrador. Después de esto nadie más puede usar la configuración inicial.

> Hazlo justo después de publicar las reglas: mientras no exista el Administrador, la primera persona que entre a esa pantalla lo sería.

## 5. Dar acceso a otra persona (sin correos)

1. En la app: **Usuarios → Dar acceso**: nombre, usuario y rol.
2. La app muestra un **código de invitación** (p. ej. `SNBN3-KT8VC`). Envíaselo a la persona junto con su usuario.
3. La persona abre la app → **"¿Primera vez u olvidaste tu contraseña?"** → escribe usuario, código y su contraseña. El código sirve **una sola vez**.
4. **Contraseña olvidada:** en **Usuarios** pulsa **Código nuevo**. La contraseña anterior deja de servir y la persona crea otra con el código nuevo.

## 6. Cómo funciona la seguridad sin servidor

- Firebase Authentication necesita un correo, así que la app usa uno interno e invisible (`usuario-xxxxxxxx@trco-spec-manager.firebaseapp.com`). **Nunca se envían correos.**
- `users/{usuario}` guarda el rol, el estado y el `uid` de la cuenta unida. Las **Security Rules** lo leen en **cada** lectura o escritura; ocultar botones en la app es solo comodidad.
- Una cuenta solo vale si su `uid` es el que quedó unido al usuario al usar el código. Otra cuenta con el mismo nombre no sirve.
- Solo el Administrador puede dar accesos, generar códigos o cambiar roles, y **nadie puede cambiar su propio rol ni desactivarse** (siempre queda al menos un Administrador).
- Desactivar a alguien o darle un código nuevo le quita el acceso **de inmediato**.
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
