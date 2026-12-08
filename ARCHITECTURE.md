# ARCHITECTURE — Arquitectura técnica

Este documento explica **cómo está construida** TRCO Spec Manager y **por qué** se tomaron las decisiones principales.

## 1. Visión general

```
Navegador (iPhone / computadora)
        │
        ▼
Next.js (App Router) en Firebase App Hosting
  ├─ Páginas y componentes React (servidor + cliente)
  ├─ Proxy: idioma y, más adelante, verificación de sesión
  └─ Acciones de servidor: validan permisos y usan Firebase Admin SDK
        │
        ▼
Firebase
  ├─ Authentication   → usuarios y sesiones
  ├─ Cloud Firestore  → datos (prendas, fichas, medidas, versiones…)
  ├─ Storage          → imágenes PNG/JPG y PDF (privados)
  ├─ Security Rules   → segunda barrera de permisos
  ├─ App Check        → bloquea clientes no autorizados
  └─ Cloud Functions  → tareas seguras (miniaturas, PDF, registros)
```

## 2. Tecnologías

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | **Next.js 16** (App Router) | Renderizado en servidor, acciones de servidor seguras, soporte oficial en Firebase App Hosting. |
| UI | **React 19**, **TypeScript** estricto | Componentes tipados; menos errores con medidas y datos. |
| Estilos | **Tailwind CSS 4** | Estilos rápidos y consistentes. |
| Componentes | **shadcn/ui** (Radix UI) | Componentes accesibles que viven dentro del repo y se pueden adaptar. |
| Iconos | **Lucide Icons** (`lucide-react`) | Set de iconos limpio y consistente. |
| Tipografía | **General Sans** | Tipografía oficial pedida por TRCO (ver `public/fonts/README.md`). |
| Pruebas | **Vitest** | Pruebas unitarias rápidas. |
| Validación | **Zod** | Mismas reglas de datos en formularios y servidor. |
| Backend | **Firebase** | Infraestructura principal definida por TRCO. No se usa Supabase ni PostgreSQL. |

## 3. Estructura de carpetas

```
src/
  app/
    [lang]/            Rutas de la app por idioma (/es, /en)
      layout.tsx       Layout raíz: <html lang>, metadatos, estilos
      page.tsx         Inicio
      not-found.tsx    Página 404 bilingüe
    globals.css        Tema (colores, tipografía) de Tailwind + shadcn/ui
  components/
    ui/                Componentes de shadcn/ui (button, card, badge, dropdown-menu)
    language-switcher.tsx
  i18n/
    config.ts          Idiomas soportados y cómo se elige el idioma
    get-dictionary.ts  Carga de textos (solo servidor)
    dictionaries/      es.json y en.json
  lib/
    domain/            Modelo de datos: tallas, medidas (mm), esquemas Zod, rutas
    firebase/          config.ts (variables), client.ts (navegador), admin.ts (solo servidor)
    errors.ts          Errores con mensaje en español e inglés
    utils.ts           Utilidad `cn` para clases
  proxy.ts             Redirección de idioma (antes llamado "middleware")
public/fonts/          Archivos de General Sans
firestore.rules        Reglas de Firestore (borrador)
storage.rules          Reglas de Storage (borrador)
firestore.indexes.json Índices de Firestore
firebase.json          Reglas, índices y emuladores
.firebaserc            Alias de proyectos: dev, prod
apphosting*.yaml       Configuración de App Hosting por entorno
tests/rules/           Pruebas de Security Rules (emuladores)
```

## 4. Decisiones técnicas (Fase 1)

### 4.1 Idioma en la URL (`/es`, `/en`)
- **Qué:** cada página existe en `/es/...` y `/en/...`. Si alguien entra a `/`, el proxy lo envía al idioma guardado en la cookie `trco_locale`, al idioma del navegador o a español.
- **Por qué:** permite prerenderizar cada idioma (más rápido), los enlaces compartidos conservan el idioma, y no requiere bibliotecas adicionales.
- **Textos:** viven en `src/i18n/dictionaries/*.json`. Una prueba automática verifica que español e inglés tengan exactamente las mismas claves.

### 4.2 Errores bilingües
- `src/lib/errors.ts` define cada error con un **código** estable y su texto en **español e inglés**. Los registros guardan ambos idiomas; la interfaz muestra el idioma activo.

### 4.3 Cache Components
- Next.js 16 trae activado `cacheComponents`: las partes estáticas se sirven de inmediato y lo dinámico (datos del usuario) llega después. Se mantiene activado.

### 4.4 Sin exportación estática
- No se usa `output: "export"` ni GitHub Pages. La app necesita servidor para validar sesiones y permisos; se publica en **Firebase App Hosting**.

### 4.5 Cabeceras de seguridad
- `next.config.ts` añade `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` y `Permissions-Policy`, y oculta la cabecera `X-Powered-By`.
- La app indica a los buscadores que **no** la indexen (`robots: noindex`).

### 4.6 shadcn/ui instalado manualmente
- El instalador automático de shadcn/ui no pudo conectarse a su registro desde el entorno de desarrollo, así que los componentes se copiaron desde el código fuente oficial de shadcn/ui (estilo *new-york-v4*) y se configuró `components.json`. El resultado es el mismo; en el futuro se puede usar `npx shadcn add <componente>` normalmente.

## 4b. Decisiones técnicas (Fase 2)

Ver `DATABASE.md` §2: medidas en milímetros enteros, una ficha por color (ID = variante), copias en lugar de enlaces, versiones inmutables, escrituras solo desde el servidor y rol como *custom claim*.

## 4c. Decisiones técnicas (Fase 3)

- **Sin archivos de clave.** El Admin SDK usa las credenciales automáticas de App Hosting; en local, los emuladores.
- **Emuladores con proyecto `demo-`.** Firebase garantiza que un proyecto `demo-*` nunca se conecta a servicios reales.
- **Protección contra mezclar entornos.** `config.ts` lanza un error si se intenta usar emuladores con `NEXT_PUBLIC_APP_ENV=production`.
- **Variables por entorno** en `apphosting.development.yaml` y `apphosting.production.yaml`; el backend elige el archivo por su *Environment name*.
- **Dependencia `@grpc/grpc-js` forzada a ≥1.14.7** (`overrides` en `package.json`) para corregir una vulnerabilidad conocida en una dependencia interna de Firebase.

## 4d. Inicio de sesión y permisos (Fase 4)

```
Navegador                         Servidor (Next.js)                    Firebase
─────────                         ──────────────────                    ────────
correo + contraseña ───────────────────────────────────────────────▶ Authentication
                  ◀──────────────────────────────── ID token (1 hora)
POST /api/auth/session {idToken} ─▶ verifica token y rol ─────────────▶ Admin SDK
                                    crea cookie de sesión (5 días)
                  ◀─ cookie "__session" (httpOnly, no legible por JavaScript)
cada página / acción ─────────────▶ verifySessionCookie(…, checkRevoked)
                                    ¿rol tiene permiso? (src/lib/auth/permissions.ts)
```

- **Permisos en un solo archivo:** `src/lib/auth/permissions.ts` define qué puede hacer cada rol. Las páginas usan `requirePermission()` y las acciones de servidor usan `authorize()`; ambas se ejecutan en el servidor.
- **El rol vive en el token** (*custom claim*). Al cambiar un rol o desactivar a un usuario, el servidor **revoca sus sesiones**: el cambio aplica de inmediato y el usuario debe entrar de nuevo.
- **Protecciones:** no hay registro público; el Administrador no puede quitarse su propio rol ni desactivarse; siempre debe quedar al menos un Administrador activo; el inicio de sesión no revela si un correo existe; la API de sesión rechaza peticiones de otros sitios (CSRF); el destino después de iniciar sesión solo puede ser una ruta interna.
- **Cerrar sesión** borra la cookie y revoca las sesiones del usuario en todos sus dispositivos.
- **Registro de actividades:** inicio de sesión, creación de usuarios, cambios de rol y activación/desactivación quedan en `activityLogs`.
- **Proxy:** si no hay cookie, envía al inicio de sesión (filtro rápido). La verificación real siempre la hace el servidor.

## 5. Seguridad (plan por capas)

1. **Interfaz:** oculta acciones no permitidas (solo comodidad, no seguridad).
2. **Servidor (Next.js):** cada acción verifica sesión y rol antes de leer o escribir.
3. **Firebase Security Rules:** aunque alguien salte la app, Firestore y Storage rechazan lo no permitido.
4. **App Check:** solo la app oficial puede hablar con Firebase.
5. **Registro de actividades:** escrito solo desde el servidor.

## 6. Flujo de ramas

`feature/*` → Pull Request → `development` (pruebas) → Pull Request aprobado → `main` (producción). Ver `DEPLOYMENT.md`.
