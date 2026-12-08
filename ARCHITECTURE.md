# ARCHITECTURE — Arquitectura técnica

Este documento explica **cómo está construida** TRCO Spec Manager y **por qué**.

## 1. Visión general (desde 2026-12-08)

```
Navegador (iPhone / computadora)
  └─ App Next.js exportada como archivos estáticos, servida por GitHub Pages
        │  Firebase JS SDK
        ▼
Firebase (plan gratuito Spark)
  ├─ Authentication   → cuentas (usuario + contraseña; correo interno invisible)
  ├─ Cloud Firestore  → datos: accesos, prendas, fichas, medidas, versiones…
  └─ Security Rules   → LA SEGURIDAD: Firebase las evalúa en cada lectura/escritura
```

**Decisión de TRCO:** publicar en **GitHub Pages** (link gratis tipo `github.io`, sin tarjeta). Esto reemplaza el plan original de Firebase App Hosting + servidor Next.js.

| Antes (Fases 1–4 originales) | Ahora |
|---|---|
| Servidor Next.js en Firebase App Hosting | Archivos estáticos en GitHub Pages |
| Cookie de sesión verificada en servidor | Sesión de Firebase Authentication en el navegador |
| Rol como *custom claim* (Admin SDK) | Rol en Firestore `users/{usuario}` |
| Escrituras por acciones de servidor | Escrituras desde el navegador, limitadas por Security Rules |

**Qué se pierde:** no hay código de servidor propio. Lo que requiera secretos o procesos seguros (crear cuentas desde la app, generar miniaturas) no es posible por ahora; las cuentas se crean en la consola de Firebase.
**Qué se mantiene:** la seguridad de los datos, porque las Security Rules se ejecutan en los servidores de Firebase y no se pueden saltar desde el navegador. Están cubiertas por pruebas automáticas.

## 2. Tecnologías

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | **Next.js 16** (App Router, `output: "export"`) | Rutas por idioma y exportación estática para GitHub Pages. |
| UI | **React 19**, **TypeScript** estricto | Componentes tipados; menos errores con medidas y datos. |
| Estilos | **Tailwind CSS 4** + **shadcn/ui** (Radix UI) | Componentes accesibles y consistentes dentro del repo. |
| Iconos | **Lucide Icons** | Set limpio y consistente. |
| Tipografía | **General Sans** | Tipografía oficial (ver `public/fonts/README.md`). |
| Validación | **Zod** | Reglas de datos compartidas por formularios. |
| Pruebas | **Vitest** + **@firebase/rules-unit-testing** | Lógica y Security Rules. |
| Backend | **Firebase** (Auth, Firestore, Security Rules, Emulator Suite) | Infraestructura definida por TRCO. |
| Publicación | **GitHub Pages** + **GitHub Actions** | Gratis, automático al unir cambios a `main`. |

## 3. Estructura de carpetas

```
src/
  app/[lang]/                Rutas por idioma (/es, /en)
    layout.tsx               <html lang>, metadatos, AuthProvider
    login/                   Inicio de sesión
    (app)/                   Páginas privadas (AppShell verifica sesión y rol)
      page.tsx               Inicio
      admin/users/           Gestión de accesos (Administrador)
      no-access/             Acceso denegado
  components/
    auth-provider.tsx        Estado de sesión + perfil (rol) en tiempo real
    app-shell.tsx            Encabezado y pantalla "sin acceso"
    ui/                      Componentes de shadcn/ui
  i18n/                      Idiomas y textos (es.json, en.json)
  lib/
    auth/                    Permisos por rol, utilidades de navegación
    domain/                  Tallas, medidas (mm), esquemas Zod, rutas
    firebase/                Configuración y cliente de Firebase
    activity.ts              Registro de actividades
    errors.ts                Errores bilingües
public/index.html            Redirección inicial al idioma
firestore.rules              Reglas de Firestore (seguridad real)
storage.rules                Reglas de Storage (para cuando se active)
tests/rules/                 Pruebas de las reglas con emuladores
scripts/seed-emulators.mjs   Usuarios de prueba (solo emuladores)
.github/workflows/           CI y publicación en GitHub Pages
```

## 4. Decisiones técnicas

### 4.1 Idioma en la URL (`/es/`, `/en/`)
Cada página existe por idioma; `public/index.html` envía al idioma guardado en el navegador, al del navegador o a español. Una prueba verifica que español e inglés tengan las mismas claves.

### 4.2 Errores bilingües
`src/lib/errors.ts`: cada error tiene un código y su texto en español e inglés.

### 4.3 Modelo de datos (ver `DATABASE.md`)
Medidas en milímetros enteros, una ficha por color (ID = variante), copias en lugar de enlaces y versiones inmutables.

### 4.4 Inicio de sesión y permisos
- Firebase Authentication en el navegador con **nombre de usuario**: la app usa un correo interno `usuario-xxxxxxxx@trco-spec-manager.firebaseapp.com` (nunca envía correos). Cada persona crea su contraseña con un **código de invitación** de un solo uso que genera el Administrador (`src/lib/auth/account.ts`).
- Rol en `users/{usuario}`: `{ role, active, uid }`. Solo cuenta la cuenta de Firebase cuyo `uid` quedó unido al usar el código. El primer Administrador se crea en la pantalla de configuración inicial (`config/setup`), una sola vez.
- `AuthProvider` escucha el perfil en tiempo real: si el Administrador cambia el rol o desactiva la cuenta, la app reacciona al instante.
- `src/lib/auth/permissions.ts` define qué puede hacer cada rol (para mostrar u ocultar). **Las Security Rules imponen lo mismo en Firebase.**
- Protecciones en las reglas: nadie cambia su propio rol ni se desactiva (siempre queda un Administrador), nombres de usuario válidos, códigos de un solo uso, campos permitidos, versiones aprobadas inmutables, registros de actividad solo a nombre propio y con hora del servidor.

### 4.5 shadcn/ui instalado manualmente
El instalador de shadcn/ui no pudo conectarse a su registro desde el entorno de desarrollo; los componentes se copiaron del código oficial (estilo *new-york-v4*) y `components.json` está configurado.

### 4.6 Limitaciones de GitHub Pages
No permite cabeceras HTTP personalizadas; la app indica `noindex` para no aparecer en buscadores.

## 5. Seguridad por capas

1. **Interfaz:** oculta acciones no permitidas (comodidad).
2. **Firebase Security Rules:** validan sesión, cuenta unida, rol activo y datos en cada operación. **Es la barrera real.**
3. **Registro de actividades:** inicios de sesión y cambios de acceso.
4. **App Check** (opcional futuro): requiere reCAPTCHA; se evaluará.
