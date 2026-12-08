/**
 * Tallas y categorías de prendas.
 *
 * Decisión de TRCO (Fase 2):
 *  - Playeras y prendas superiores usan tallas en LETRAS (XS, S, M…).
 *  - Pantalones y prendas que lo requieran usan tallas en NÚMEROS (28, 30, 32…).
 *  - Gorras y accesorios usan TALLA ÚNICA.
 * El sistema se elige automáticamente según la categoría, pero se puede cambiar
 * manualmente en una prenda si hace falta.
 */

export const SIZE_SYSTEMS = ["letter", "numeric", "one_size"] as const;
export type SizeSystem = (typeof SIZE_SYSTEMS)[number];

/** Tallas en letras, ordenadas de menor a mayor. */
export const LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;

/** Tallas numéricas (cintura en pulgadas, como se usa en pantalones), de 24 a 46. */
export const NUMERIC_SIZES = Array.from({ length: 23 }, (_, i) => String(24 + i));

export const ONE_SIZE = ["OS"] as const;

export const GARMENT_CATEGORIES = [
  "tshirt",
  "long_sleeve",
  "tank_top",
  "polo",
  "shirt",
  "hoodie",
  "crewneck",
  "jacket",
  "joggers",
  "shorts",
  "pants",
  "jeans",
  "cap",
  "accessory",
  "other",
] as const;
export type GarmentCategory = (typeof GARMENT_CATEGORIES)[number];

/** Sistema de tallas por defecto para cada categoría. */
export const DEFAULT_SIZE_SYSTEM: Record<GarmentCategory, SizeSystem> = {
  tshirt: "letter",
  long_sleeve: "letter",
  tank_top: "letter",
  polo: "letter",
  shirt: "letter",
  hoodie: "letter",
  crewneck: "letter",
  jacket: "letter",
  joggers: "letter",
  shorts: "letter",
  pants: "numeric",
  jeans: "numeric",
  cap: "one_size",
  accessory: "one_size",
  other: "letter",
};

export function defaultSizeSystemFor(category: GarmentCategory): SizeSystem {
  return DEFAULT_SIZE_SYSTEM[category];
}

/** Todas las tallas válidas de un sistema, en orden. */
export function sizesForSystem(system: SizeSystem): readonly string[] {
  switch (system) {
    case "letter":
      return LETTER_SIZES;
    case "numeric":
      return NUMERIC_SIZES;
    case "one_size":
      return ONE_SIZE;
  }
}

/** Indica si todas las tallas pertenecen al sistema, sin repetir y en orden ascendente. */
export function isValidSizeRun(system: SizeSystem, sizes: readonly string[]): boolean {
  const all = sizesForSystem(system);
  if (sizes.length === 0) return false;
  let previous = -1;
  for (const size of sizes) {
    const index = all.indexOf(size);
    if (index <= previous) return false; // no existe, repetida o fuera de orden
    previous = index;
  }
  return true;
}

/** Ordena tallas según su sistema (útil al seleccionarlas en desorden). */
export function sortSizes(system: SizeSystem, sizes: readonly string[]): string[] {
  const all = sizesForSystem(system);
  return [...sizes].sort((a, b) => all.indexOf(a) - all.indexOf(b));
}
