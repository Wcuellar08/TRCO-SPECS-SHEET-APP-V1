# BACKUP_AND_RECOVERY — Respaldos y recuperación

> **Estado: plan inicial (Fase 1).** Los respaldos se activan en el proyecto de producción y la **prueba de restauración** se realiza antes de publicar (Fase 12).

## 1. Qué se respalda

| Servicio | Contenido | Método |
|---|---|---|
| Cloud Firestore | Prendas, fichas, medidas, versiones, usuarios, registros | Respaldos programados de Firestore (*scheduled backups*) + exportación periódica a un bucket de Cloud Storage separado |
| Firebase Storage | Fotos, diseños PNG, PDF generados | Copia periódica a un **bucket independiente** (Storage Transfer Service), con versionado de objetos activado |

Los respaldos de Firestore y de Storage son **independientes**: si uno falla, el otro sigue disponible.

## 2. Frecuencia y conservación (propuesta)

| Respaldo | Frecuencia | Conservación |
|---|---|---|
| Firestore — diario | Cada día | 7 días |
| Firestore — semanal | Cada semana | 14 semanas (máximo permitido por Firestore) |
| Firestore — exportación mensual | Cada mes | 12 meses (bucket de respaldo) |
| Storage — copia | Cada día | 30 días de versiones anteriores |

Además, Firestore permite **recuperación a un momento específico** (PITR) de los últimos 7 días si se activa.

## 3. Recuperación (resumen)

1. Identificar qué se perdió y desde cuándo.
2. **Nunca** restaurar encima de producción directamente: restaurar primero a una base de datos nueva/temporal y verificar.
3. Firestore: restaurar el respaldo a una base nueva (`gcloud firestore databases restore`) o importar la exportación.
4. Storage: copiar los archivos desde el bucket de respaldo o recuperar versiones anteriores del objeto.
5. Verificar en la app que las fichas, medidas y archivos coinciden.
6. Registrar el incidente en `CHANGELOG.md` o en un documento de incidentes.

## 4. Prueba de restauración

Antes de publicar (Fase 12) y luego **cada 3 meses**: restaurar el último respaldo en el proyecto de desarrollo, revisar varias fichas al azar y anotar fecha y resultado aquí.

| Fecha | Respaldo probado | Resultado | Responsable |
|---|---|---|---|
| — | — | Pendiente | — |
