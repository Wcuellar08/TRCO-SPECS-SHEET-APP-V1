# CHANGELOG — Registro de cambios

Formato basado en *Keep a Changelog*. Versiones según *Semantic Versioning*.

## [Sin publicar]

### Fases 8 a 12 — Fichas técnicas, versiones, producción, calidad y PDF (2026-12-27)

#### Añadido
- **Fichas** (una por color): se crean desde el color de una prenda, copiando datos de la prenda y los puntos de una plantilla.
- Secciones: Datos (estilo, material, fit, construcción, avíos), Medidas por talla, **Dibujo técnico** frente/espalda con **notas numeradas** sobre el dibujo, **Estampados** (diseño, ubicación, tamaño, referencia, técnica, tintas), **paleta de colores** automática, Etiquetas y empaque.
- Flujo Borrador → En revisión → **Aprobada** (solo Administrador). Cada aprobación guarda una **versión inmutable**; editar una ficha aprobada la regresa a borrador. Historial con cambios de medidas entre versiones.
- **Producción** (fábrica, fecha, versión, cantidades por talla) y **control de calidad** (medidas reales contra tolerancias, resultado sugerido).
- **PDF tipo tech pack** de 3 páginas (dibujo + notas, estampados + paleta + etiquetas, tabla de medidas) con "Imprimir / Guardar PDF"; marca de agua BORRADOR si no está aprobada; PDF de cualquier versión aprobada.
- Pruebas: 50 de reglas de seguridad, 73 unitarias y 33 de navegador para fichas.

### Fase 7 — Plantillas de medición (2026-12-27)

#### Añadido
- Sección **Plantillas**: puntos de medida reutilizables por tipo de prenda, con tolerancia (± cm) y medidas por talla (opcionales).
- Puntos sugeridos por tipo (playera, hoodie, pantalón, gorra…), editables.
- Graduación automática (↗): llena las tallas a partir de una medida y un salto por talla. Aviso si una talla mide menos que la anterior.
- Duplicar plantillas. Las fichas copian los puntos: cambiar una plantilla no cambia fichas existentes.
- Las reglas de Firestore se publican solas desde GitHub Actions (secreto `FIREBASE_SERVICE_ACCOUNT`).

### Diseños: originales en Google Drive (2026-12-27)

> ⚠️ **Reglas de Firestore nuevas:** pegar `firestore.rules` en la consola de Firebase.

#### Cambiado (decisión de TRCO)
- Los PNG originales (38–40 MB) se quedan en **Google Drive**; cada diseño guarda el **enlace** y muestra el botón "Abrir original en Google Drive".
- La app guarda una **vista PNG de alta calidad** con transparencia (hasta 4000 px y 8 MB). Si el archivo ya es pequeño, se guarda el original tal cual.
- Se puede elegir un PNG de hasta 200 MB.

### Fase 6 — Biblioteca de diseños (2026-12-27)

> ⚠️ **Reglas de Firestore nuevas:** pegar `firestore.rules` en la consola de Firebase.

#### Añadido
- **Diseños** (`/artworks/`): lista con miniaturas sobre fondo de cuadritos (se ve la transparencia), búsqueda por código, nombre, tinta o Pantone, y filtros por técnica y estado.
- Subir diseños **solo PNG** (hasta 50 MB). Se guarda el **original sin cambios** (plan gratuito: en pedazos dentro de Firestore) y una miniatura.
- Datos: código único, nombre, técnica (serigrafía, DTF, bordado, sublimación, vinil, puff, otra), colores de tinta con muestra y Pantone, tamaño de impresión en cm (el alto se calcula con la proporción del archivo) y estado.
- Descargar el PNG original (idéntico byte por byte) y verlo en tamaño real.
- El archivo no se puede reemplazar; solo el Administrador elimina diseños.
- Encabezado en celular: los módulos pasan a una segunda fila.
- Límite de PNG subido a **50 MB** (decisión de TRCO: máxima resolución). La base de datos gratuita tiene 1 GB en total.
- 44 pruebas de reglas; 30 pruebas de punta a punta de diseños.

### Fase 5 — Biblioteca de prendas (2026-12-08)

> ⚠️ **Reglas de Firestore nuevas:** pegar `firestore.rules` en la consola de Firebase.

#### Añadido
- **Prendas** (`/garments/`): lista con portada, búsqueda (sin importar acentos) y filtros por categoría, estado y temporada.
- Crear y editar prenda: código único (no cambia), categoría, tallas automáticas según el tipo (letras, números o talla única) y elegibles una por una, temporada, colección, tela, gramaje, proveedor, descripción y estado.
- **Colores** (variantes): nombre, color, Pantone, estado y SKU sugerido (`HD-001-NEGRO`). Cada color tendrá su ficha técnica.
- **Fotos** por color (frente, espalda, lado, detalle): PNG, JPG o JPEG comprimidas en el navegador y guardadas en Firestore (plan gratuito). Portada de la prenda.
- Solo el Administrador elimina prendas, colores y fotos; el Visualizador solo consulta.
- Security Rules con validación de datos y auditoría (quién y cuándo, con la hora del servidor). 39 pruebas de reglas y 28 pruebas de punta a punta.

### Acceso con usuario y contraseña, sin correos (2026-12-08)

> ⚠️ **Reglas de Firestore nuevas:** pegar `firestore.rules` en la consola de Firebase.

#### Cambiado (decisión de TRCO)
- Se entra con **usuario y contraseña**. Firebase Authentication usa un correo interno invisible; la app nunca envía correos.
- Los accesos se guardan en `users/{usuario}` con el `uid` de la cuenta unida.
- Ya no hay verificación de correo ni "¿Olvidaste tu contraseña?" por correo.

#### Añadido
- **Códigos de invitación** de un solo uso: el Administrador crea el usuario, la persona crea su propia contraseña (`/activate/`).
- **Código nuevo** para contraseñas olvidadas (anula la contraseña anterior al instante).
- **Configuración inicial** (`/setup/`): crea al primer Administrador desde la app, una sola vez.
- Colecciones `invites`, `logins` y `config/setup` con sus Security Rules; 34 pruebas de reglas y 27 pruebas de punta a punta en navegador.

### Publicación en GitHub Pages (2026-12-08)

> ⚠️ **Reglas de Firestore nuevas:** al crear el proyecto real, pegar `firestore.rules` en la consola de Firebase.

#### Cambiado (decisión de TRCO)
- La app ahora se publica en **GitHub Pages** (exportación estática de Next.js), con el plan gratuito de Firebase.
- La sesión vive en Firebase Authentication del navegador; los roles se guardan en Firestore `users/{correo}` y se exigen con **Security Rules** (correo verificado, rol activo, sin modificarse a uno mismo).
- Gestión de accesos desde el navegador; las cuentas se crean en la consola de Firebase.
- Cambios de rol y desactivaciones se aplican al instante (escucha en tiempo real).
- Idioma recordado en el navegador (localStorage) en lugar de cookie.
- Pruebas de Security Rules reescritas: 25 pruebas.

#### Añadido
- Publicación automática con GitHub Actions (`.github/workflows/pages.yml`).
- Pantallas "Verifica tu correo" y "Sin acceso".

#### Eliminado
- Servidor: proxy, ruta `/api/auth/session`, acciones de servidor, Firebase Admin SDK en la app y archivos de App Hosting.

### Fase 4 — Autenticación y permisos (2026-12-08, en local)

#### Añadido
- Inicio de sesión con correo y contraseña (Firebase Authentication) y cookie de sesión `__session` creada y verificada en el servidor.
- Recuperación de contraseña por correo.
- Tabla de permisos por rol (`src/lib/auth/permissions.ts`) y verificación en servidor para páginas y acciones.
- Página de inicio de sesión bilingüe, página "Acceso denegado" y encabezado con usuario, rol y cierre de sesión.
- Gestión de usuarios para el Administrador: crear usuario con contraseña temporal, cambiar rol, activar y desactivar.
- Registro de actividades de inicio de sesión y gestión de usuarios.
- Usuarios de prueba para los emuladores (`npm run seed`) y comando único `npm run local`.
- `.env.development` con valores por defecto para usar los emuladores.
- Nuevos errores bilingües: credenciales inválidas, cuenta desactivada, sesión expirada, demasiados intentos, correo duplicado, contraseña débil, último administrador y no modificarse a sí mismo.
- Componentes de shadcn/ui: input, label, table, alert y native-select.

#### Cambiado
- Decisiones de TRCO documentadas: repositorio público, desarrollo local primero y preferencia por el plan gratuito de Firebase (con sus límites en `FIREBASE_SETUP.md`).

### Fase 3 — Configuración de Firebase (2026-12-08)

#### Añadido
- Firebase JS SDK, Firebase Admin SDK, firebase-tools y @firebase/rules-unit-testing.
- `src/lib/firebase/`: lectura y validación de variables por entorno, cliente del navegador (Auth, Firestore, Storage, App Check con reCAPTCHA Enterprise) y Admin SDK solo en servidor.
- `firebase.json`, `.firebaserc` (alias `dev` / `prod`) y Firebase Emulator Suite (Auth, Firestore, Storage) con proyecto `demo-trco-spec-manager`.
- `apphosting.yaml`, `apphosting.development.yaml` y `apphosting.production.yaml`.
- 15 pruebas de Security Rules con emuladores (`npm run test:rules`), también en CI.
- Guía paso a paso en `FIREBASE_SETUP.md`.
- Error bilingüe `FIREBASE_NOT_CONFIGURED`.

#### Seguridad
- `@grpc/grpc-js` forzado a ≥1.14.7: 0 vulnerabilidades en dependencias de producción.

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
