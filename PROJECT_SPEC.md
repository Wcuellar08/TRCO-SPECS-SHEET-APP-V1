# PROJECT_SPEC — TRCO Spec Manager

**Marca:** TRCO — THE Raqoon Company
**Documento:** Requisitos funcionales y no funcionales
**Estado:** Versión 1.1 (Fase 2). Se actualizará al inicio de cada fase si cambian los requisitos.

---

## 1. Propósito

TRCO Spec Manager es una aplicación web **privada** para crear, guardar y consultar las **fichas técnicas (Spec Sheets / tech packs)** de las prendas de TRCO.

Su objetivo es tener un **catálogo central** donde quede registrado todo lo necesario para volver a producir una prenda exactamente igual: medidas por talla, diseños (estampados) y su ubicación, materiales, notas de producción y controles de calidad, con historial de versiones y exportación a PDF para la fábrica.

### Prioridades absolutas

1. **Precisión de las medidas.** Ninguna medida se redondea ni se convierte sin que el usuario lo vea.
2. **Independencia de las especificaciones.** Cada ficha técnica guarda su propia copia de las medidas; cambiar una plantilla no altera fichas ya creadas.
3. **Integridad histórica.** Las versiones aprobadas de una ficha no se pueden modificar; los cambios crean una versión nueva.
4. **Seguridad de los datos.** Solo usuarios autorizados acceden; los permisos se validan en el servidor y en Firebase Security Rules.

---

## 2. Usuarios y roles

La aplicación no tiene registro público. Solo un Administrador puede dar de alta usuarios.

| Acción | Administrador | Editor | Visualizador |
|---|:---:|:---:|:---:|
| Ver prendas, diseños, fichas y PDF | ✅ | ✅ | ✅ |
| Descargar documentos autorizados | ✅ | ✅ | ✅ |
| Crear/editar prendas y variantes | ✅ | ✅ | ❌ |
| Crear/editar diseños (artworks) | ✅ | ✅ | ❌ |
| Crear/editar plantillas de medición | ✅ | ✅ | ❌ |
| Crear fichas técnicas y registrar medidas | ✅ | ✅ | ❌ |
| Subir archivos | ✅ | ✅ | ❌ |
| Registrar producción y control de calidad | ✅ | ✅ | ❌ |
| Aprobar / archivar versiones de fichas | ✅ | ❌ | ❌ |
| Eliminar registros | ✅ | ❌ | ❌ |
| Gestionar usuarios y roles | ✅ | ❌ | ❌ |
| Ver registro de actividades completo | ✅ | ❌ | ❌ |

> Decisión propuesta: **aprobar versiones y eliminar** queda solo para Administrador, para proteger la integridad histórica. Se puede ajustar si TRCO lo prefiere.

---

## 3. Requisitos funcionales

### RF-01 Autenticación (Fase 4 ✅ en local)
- Inicio de sesión con **usuario y contraseña**, sin correos (decisión de TRCO, 2026-12-08). Firebase Authentication usa un correo interno invisible.
- Cada persona crea su propia contraseña con un **código de invitación** de un solo uso que le da el Administrador.
- Contraseña olvidada: el Administrador genera un código nuevo.
- No hay registro público: sin código no se obtiene acceso.
- Cierre de sesión y expiración de sesión.
- Un usuario desactivado no puede entrar aunque conozca su contraseña.
- El primer Administrador se crea con la pantalla de configuración inicial (una sola vez).

### RF-02 Gestión de usuarios (Fase 4 ✅ en local)
- El Administrador da acceso (nombre, usuario y rol) y recibe el código de invitación; cambia roles, desactiva y genera códigos nuevos. Todo desde la app.
- No se puede quitar el rol al último Administrador.
- Un Administrador no puede cambiar su propio rol ni desactivarse.
- Cambiar el rol o desactivar a un usuario aplica de inmediato.

### RF-03 Biblioteca de prendas (Fase 5 ✅)
- Crear una prenda con: código interno (SKU base, único), nombre, categoría (camiseta, hoodie, pantalón, gorra, etc.), temporada/colección, descripción, tela/composición, gramaje, proveedor (opcional), estado (borrador, activa, descontinuada).
- **Tallas según el tipo de prenda:** playeras y prendas superiores en letras (XXS–XXXL); pantalones y jeans en números (24–46); gorras y accesorios en talla única. Se asigna automáticamente por categoría y se puede cambiar.
- **Variantes** de la prenda: una por color (nombre + código de color), SKU de variante, fotos.
- Fotos de prenda en **PNG, JPG o JPEG** (frente, espalda, lado, detalle). Con el plan gratuito se guardan **comprimidas** (máx. 1600 px) con su miniatura; no se conserva el original a calidad completa (decisión de TRCO, 2026-12-08).
- Búsqueda y filtros por nombre, código, categoría, temporada y estado.

### RF-04 Biblioteca de diseños / artworks (Fase 6 ✅)
- Subir diseños solo en **PNG**, de cualquier tamaño (hasta 200 MB). Decisión de TRCO (2026-12-27): el **original se queda en Google Drive** y el diseño guarda su enlace; la app guarda una **vista PNG de alta calidad** (hasta 4000 px, con transparencia).
- Datos del diseño: nombre, código, descripción, colores de tinta (con códigos Pantone opcionales), técnica (serigrafía, DTF, bordado, sublimación, vinil, otro), dimensiones originales.
- Un diseño puede reutilizarse en varias prendas.

### RF-05 Plantillas de medición (Fase 7)
- Definir plantillas por tipo de prenda con sus **puntos de medida** (POM): código (p. ej. "A"), nombre en español e inglés, descripción de cómo medir, imagen guía opcional, tolerancia (+/-).
- Definir el **rango de tallas** (letras, números o talla única). Unidad: **centímetros** (por ahora la única).
- Las plantillas son un punto de partida: al crear una ficha, sus campos se **copian** a la ficha.

### RF-06 Constructor de Spec Sheets (Fase 8)
- **Una ficha técnica por cada color (variante).** Se crea a partir de una plantilla (o vacía).
- **Tabla de medidas por talla**: filas = puntos de medida, columnas = tallas, con tolerancia por punto.
- Validación de medidas: números positivos en centímetros, precisión hasta 0.1 cm (nunca se redondea en silencio), todas las tallas completas, aviso si una talla mayor mide menos que una menor.
- **Ubicaciones de estampados**: diseño, ubicación (pecho izquierdo, centro frente, espalda, manga, etc.), ancho y alto del estampado, distancia desde referencias (p. ej. "8 cm debajo del cuello"), técnica y colores.
- Materiales y accesorios (etiquetas, cordones, botones, etc.).
- Instrucciones de lavado y etiquetado.
- Notas generales y archivos adjuntos.

### RF-07 Historial de versiones (Fase 9)
- Estados de una ficha: **borrador → en revisión → aprobada → archivada**.
- Al aprobar, se guarda una **copia inmutable** completa (medidas, estampados, materiales, notas) como versión (v1, v2, ...).
- Editar una ficha aprobada crea un nuevo borrador basado en la última versión.
- Comparar dos versiones y ver qué cambió.
- Nunca se borra una versión aprobada.

### RF-08 Producción y control de calidad (Fase 10)
- Registrar notas de producción por ficha: fábrica/taller, fecha, cantidad por talla, observaciones.
- Checklist de control de calidad: medición de muestras contra la ficha (dentro/fuera de tolerancia), defectos, fotos, resultado (aprobado/rechazado).

### RF-09 Generación de PDF (Fase 11)
- Exportar una versión de ficha a PDF con: portada (prenda, versión, fecha), fotos, tabla de medidas, estampados con ubicación y medidas, materiales, notas.
- Idioma del PDF seleccionable (español o inglés).
- El PDF indica claramente la versión y su estado.
- Los PDF generados se guardan en Firebase Storage y solo los descargan usuarios autorizados.

### RF-10 Catálogo y búsqueda (Fases 5–8)
- Vista de catálogo con tarjetas (foto, nombre, código, estado).
- Desde una prenda se ven todas sus variantes, diseños y fichas.

### RF-11 Registro de actividades (Fases 4–10)
- Se registra quién hizo qué y cuándo: crear, editar, aprobar, eliminar, subir archivos, cambios de rol, inicios de sesión.
- El registro no puede ser modificado por los usuarios.

### RF-12 Idioma (Fase 1 ✅)
- La interfaz permite elegir **español o inglés**; español es el idioma por defecto.
- Todos los mensajes de error existen en ambos idiomas.

---

## 4. Requisitos no funcionales

| Código | Requisito |
|---|---|
| RNF-01 | Aplicación privada: ninguna página con datos es accesible sin sesión. No indexable por buscadores. |
| RNF-02 | Permisos validados en Firebase Security Rules, no solo en la interfaz. (Sin servidor propio desde la decisión de publicar en GitHub Pages.) |
| RNF-03 | Ninguna credencial administrativa en el navegador ni en el repositorio. |
| RNF-04 | Entornos separados: Firebase Emulator Suite para desarrollo y pruebas; proyecto real de Firebase para producción, sin mezclar datos. |
| RNF-05 | Diseño responsivo: usable en iPhone, iPad y computadora. |
| RNF-06 | Respaldos independientes de Firestore y Storage, con restauración probada antes de publicar. |
| RNF-07 | Código en TypeScript estricto, con pruebas automáticas y verificación en cada Pull Request. |
| RNF-08 | Documentación en español, actualizada en cada fase. |
| RNF-09 | El repositorio de GitHub es **público** (decisión de TRCO, 2026-12-08): ningún secreto ni dato real puede estar en el código. |
| RNF-10 | Plan gratuito de Firebase (Spark) y publicación en **GitHub Pages** (decisión de TRCO, 2026-12-08). |

---

## 5. Fuera de alcance (versión 1)

- Inventario y ventas (lo cubre la app TRCO-APP-V1).
- Costeo detallado de producción.
- Acceso de fábricas externas con usuario propio (se envía el PDF).
- Aplicación nativa de iOS (la web funciona en el iPhone).

---

## 6. Glosario

- **Spec Sheet / ficha técnica / tech pack:** documento con todo lo necesario para fabricar una prenda.
- **POM (Point of Measure):** punto de medida, p. ej. "ancho de pecho".
- **Tolerancia:** margen aceptado (+/-) para una medida.
- **Artwork / diseño:** estampado o gráfico aplicado a la prenda.
- **Variante:** combinación de prenda + color.
