import "server-only";

import type { Locale } from "./config";
import type es from "./dictionaries/es.json";

/** Estructura de los textos. El español es la referencia; el inglés debe tener las mismas claves. */
export type Dictionary = typeof es;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  es: () => import("./dictionaries/es.json").then((m) => m.default),
  en: () => import("./dictionaries/en.json").then((m) => m.default),
};

/** Carga los textos de la interfaz para el idioma indicado (solo en el servidor). */
export function getDictionary(locale: Locale): Promise<Dictionary> {
  return dictionaries[locale]();
}
