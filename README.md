# TRCO Spec Manager

**TRCO — THE Raqoon Company**

Sistema privado para crear y guardar las **fichas técnicas (Spec Sheets)** de las prendas de TRCO: medidas por talla, diseños y su ubicación, notas de producción, control de calidad, historial de versiones y PDF para fábrica.

## Estado

| Fase | Nombre | Estado |
|---|---|---|
| 1 | Preparación del proyecto | ✅ Terminada |
| 2 | Diseño de la base de datos | ✅ Terminada |
| 3 | Configuración de Firebase | 🟡 Código listo; faltan los proyectos en la consola |
| 4 | Autenticación y permisos | ⏳ Pendiente |
| 5 | Biblioteca de prendas | ⏳ Pendiente |
| 6 | Biblioteca de diseños | ⏳ Pendiente |
| 7 | Plantillas de medición | ⏳ Pendiente |
| 8 | Constructor de Spec Sheets | ⏳ Pendiente |
| 9 | Historial de versiones | ⏳ Pendiente |
| 10 | Producción y control de calidad | ⏳ Pendiente |
| 11 | Generación de PDF | ⏳ Pendiente |
| 12 | Pruebas y publicación | ⏳ Pendiente |

## Tecnologías

Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Lucide Icons · General Sans · Firebase (Cloud Firestore, Authentication, Storage, Security Rules, App Check, Cloud Functions, Admin SDK, App Hosting).

## Cómo ejecutarlo en una computadora

Requisitos: **Node.js 22** o superior.

```bash
npm install
cp .env.example .env.local   # luego rellenar (Fase 3)
npm run dev                  # abrir http://localhost:3000
```

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run lint` | Revisa errores comunes en el código |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm test` | Ejecuta las pruebas automáticas |
| `npm run emulators` | Inicia Firebase Emulator Suite (requiere Java 21) |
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
| [DEPLOYMENT.md](DEPLOYMENT.md) | Ramas, revisión y publicación |
| [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) | Respaldos y recuperación |
| [CHANGELOG.md](CHANGELOG.md) | Registro de cambios |

## Seguridad

- Nunca subir archivos `.env`, claves privadas ni cuentas de servicio.
- La app es privada: no hay registro público de usuarios.
