# TRCO Spec Manager

**TRCO — THE Raqoon Company**

**Link:** https://wcuellar08.github.io/TRCO-SPECS-SHEET-APP-V1/

Sistema de uso privado (solo usuarios autorizados) para crear y guardar las **fichas técnicas (Spec Sheets)** de las prendas de TRCO: medidas por talla, diseños y su ubicación, notas de producción, control de calidad, historial de versiones y PDF para fábrica.

## Estado

| Fase | Nombre | Estado |
|---|---|---|
| 1 | Preparación del proyecto | ✅ Terminada |
| 2 | Diseño de la base de datos | ✅ Terminada |
| 3 | Configuración de Firebase | 🟡 Emuladores listos; falta el proyecto real (plan gratuito) |
| 4 | Autenticación y permisos | ✅ Adaptada a GitHub Pages; lista para revisión |
| 5 | Biblioteca de prendas | ⏳ Pendiente |
| 6 | Biblioteca de diseños | ⏳ Pendiente |
| 7 | Plantillas de medición | ⏳ Pendiente |
| 8 | Constructor de Spec Sheets | ⏳ Pendiente |
| 9 | Historial de versiones | ⏳ Pendiente |
| 10 | Producción y control de calidad | ⏳ Pendiente |
| 11 | Generación de PDF | ⏳ Pendiente |
| 12 | Pruebas y publicación | ⏳ Pendiente |

## Tecnologías

Next.js (App Router, exportación estática) · React · TypeScript · Tailwind CSS · shadcn/ui · Lucide Icons · General Sans · Firebase (Authentication, Cloud Firestore, Security Rules, Emulator Suite) · GitHub Pages.

## Cómo ejecutarlo en una computadora (modo local)

Requisitos: **Node.js 22** o superior y **Java 21** (para Firebase Emulator Suite).

```bash
npm install
npm run local        # enciende los emuladores, crea usuarios de prueba y abre la app
```

Luego abre http://localhost:3000. El panel de los emuladores está en http://localhost:4000.
Todo queda en tu computadora: no se usa ningún proyecto real de Firebase.

### Usuarios de prueba (solo en los emuladores)

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@trco.test` | `Admin-Local-2026` |
| Editor | `editor@trco.test` | `Editor-Local-2026` |
| Visualizador | `viewer@trco.test` | `Viewer-Local-2026` |

> Estas cuentas existen solo en los emuladores locales. Los datos se borran al apagar los emuladores.

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run lint` | Revisa errores comunes en el código |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm test` | Ejecuta las pruebas automáticas |
| `npm run local` | Emuladores + usuarios de prueba + app (lo más fácil) |
| `npm run emulators` | Solo Firebase Emulator Suite |
| `npm run seed` | Crea los usuarios de prueba (con los emuladores encendidos) |
| `npm run test:rules` | Prueba las Security Rules con los emuladores |
| `npm run build` | Compila la app como en producción |
| `npm run check` | Todo lo anterior junto |

## Documentación

| Documento | Contenido |
|---|---|
| [PROJECT_SPEC.md](PROJECT_SPEC.md) | Requisitos funcionales: qué debe hacer la app |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Cómo está construida y por qué |
| [DATABASE.md](DATABASE.md) | Diseño de Cloud Firestore |
| [FIREBASE_SETUP.md](FIREBASE_SETUP.md) | Configuración de Firebase (desarrollo y producción) |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Publicación en GitHub Pages |
| [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) | Respaldos y recuperación |
| [CHANGELOG.md](CHANGELOG.md) | Registro de cambios |

## Seguridad

- El **repositorio de GitHub es público** por decisión de TRCO. Por eso es aún más importante que nunca contenga claves, contraseñas reales ni datos de clientes.

- Nunca subir archivos `.env`, claves privadas ni cuentas de servicio.
- La app es privada: no hay registro público de usuarios.
