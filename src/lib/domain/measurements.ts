/**
 * Medidas.
 *
 * Decisión técnica: las medidas se GUARDAN como números enteros en MILÍMETROS
 * (p. ej. 48.5 cm se guarda como 485) y se MUESTRAN en centímetros.
 * Motivo: los números decimales en computación pueden producir errores
 * mínimos (0.1 + 0.2 = 0.30000000000000004). Con enteros la precisión es exacta,
 * y 1 mm (0.1 cm) es la precisión máxima que se usará en las fichas.
 *
 * Por ahora TRCO solo usa centímetros. Si en el futuro se agregan pulgadas,
 * se convertirán solo al mostrar, sin cambiar lo guardado.
 */

export const MEASUREMENT_UNIT = "cm" as const;

/** Medida máxima aceptada: 300 cm (protege contra errores de captura). */
export const MAX_MEASUREMENT_MM = 3000;

export type ParseResult = { ok: true; mm: number } | { ok: false; reason: "empty" | "invalid" | "precision" | "range" };

/**
 * Convierte lo que escribe el usuario en cm ("48.5" o "48,5") a milímetros enteros.
 * Rechaza más de 1 decimal en lugar de redondear: la app nunca cambia una medida en silencio.
 */
export function parseCmToMm(input: string): ParseResult {
  const text = input.trim().replace(",", ".");
  if (text === "") return { ok: false, reason: "empty" };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, reason: "invalid" };
  const [whole, decimals = ""] = text.split(".");
  if (decimals.length > 1) return { ok: false, reason: "precision" };
  const mm = Number(whole) * 10 + Number(decimals || "0");
  if (mm <= 0 || mm > MAX_MEASUREMENT_MM) return { ok: false, reason: "range" };
  return { ok: true, mm };
}

/**
 * Milímetros a texto en cm: 485 -> "48.5", 500 -> "50".
 * Siempre usa punto decimal (como en Guatemala y EE. UU.), igual en español e inglés,
 * para que una ficha se lea idéntica en ambos idiomas y en el PDF.
 */
export function formatMmAsCm(mm: number): string {
  const whole = Math.trunc(mm / 10);
  const tenth = mm % 10;
  return tenth === 0 ? String(whole) : `${whole}.${tenth}`;
}

/** Verifica si una medida real está dentro de la tolerancia (+/-) de la medida especificada. */
export function isWithinTolerance(specMm: number, actualMm: number, toleranceMm: number): boolean {
  return Math.abs(actualMm - specMm) <= toleranceMm;
}

/**
 * Revisa la gradación: normalmente una talla mayor no mide menos que una menor.
 * Devuelve las tallas que rompen esa regla para mostrar un AVISO (no un error,
 * porque hay medidas que pueden repetirse o decrecer a propósito).
 */
export function findGradingWarnings(
  orderedSizes: readonly string[],
  values: Readonly<Record<string, number | undefined>>,
): string[] {
  const warnings: string[] = [];
  let previous: number | undefined;
  for (const size of orderedSizes) {
    const value = values[size];
    if (value === undefined) continue;
    if (previous !== undefined && value < previous) warnings.push(size);
    previous = value;
  }
  return warnings;
}
