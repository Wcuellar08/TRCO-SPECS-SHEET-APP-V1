# FIREBASE_SETUP — Configuración de Firebase

> **Estado: guía preliminar (Fase 1).** La configuración real se hace en la **Fase 3**, paso a paso y con la ayuda de William, porque crear proyectos y credenciales requiere su cuenta de Google.

## 1. Dos proyectos independientes

| Entorno | Nombre sugerido del proyecto | Uso |
|---|---|---|
| Desarrollo | `trco-spec-manager-dev` | Pruebas, desarrollo local y datos de demostración. |
| Producción | `trco-spec-manager-prod` | Datos reales y usuarios autorizados de TRCO. |

**Nunca** se copian datos reales al proyecto de desarrollo ni datos de prueba a producción.

## 2. Servicios a activar en cada proyecto

- Firebase Authentication (proveedor: correo y contraseña; registro público desactivado).
- Cloud Firestore (modo producción, reglas cerradas por defecto).
- Firebase Storage (reglas privadas).
- Firebase App Check (reCAPTCHA Enterprise para la web).
- Cloud Functions (requiere plan **Blaze**, de pago por uso; tiene una capa gratuita generosa).
- Firebase App Hosting (requiere plan **Blaze**).

> Recomendación: configurar una **alerta de presupuesto** en Google Cloud (por ejemplo, 10 USD/mes) para evitar sorpresas.

## 3. Pasos (se harán juntos en la Fase 3)

1. Entrar a https://console.firebase.google.com con la cuenta de TRCO.
2. Crear el proyecto de desarrollo y luego el de producción.
3. En cada uno, registrar una **App web** y copiar su configuración pública.
4. Pegar la configuración de desarrollo en `.env.local` (copiando `.env.example`). Ese archivo **no** se sube a GitHub.
5. La configuración de producción se carga en Firebase App Hosting, no en el repositorio.

## 4. Credenciales: reglas de oro

- La configuración web (`NEXT_PUBLIC_FIREBASE_*`) identifica el proyecto; no es secreta, pero se separa por entorno.
- La **cuenta de servicio** (Admin SDK) **es secreta**: nunca se descarga al repositorio ni se pega en el chat. En App Hosting se usan credenciales automáticas del servidor.
- Archivos `.env*` (excepto `.env.example`) y archivos de cuentas de servicio están bloqueados en `.gitignore`.

## 5. Firebase Emulator Suite

Para probar en local sin tocar datos reales se usarán los emuladores de Auth, Firestore, Storage y Functions (`firebase emulators:start`). Se configura en la Fase 3.
