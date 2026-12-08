/**
 * Configuración de idiomas de TRCO Spec Manager.
 *
 * Decisión técnica: el idioma vive en la URL (/es/..., /en/...).
 * Así cada página se genera por idioma, los enlaces compartidos conservan
 * el idioma y el selector solo necesita cambiar el primer segmento.
 * La preferencia también se guarda en el navegador (localStorage) para recordarla.
 */
export const locales = ["es", "en"] as const;
export type Locale = (typeof locales)[number];

/** Español es el idioma principal de TRCO. */
export const defaultLocale: Locale = "es";

/** Clave de localStorage donde se recuerda el idioma elegido. */
export const LOCALE_STORAGE_KEY = "trco_locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

/**
 * Elige el idioma para una visita sin idioma en la URL.
 * Prioridad: 1) idioma guardado, 2) idioma del navegador, 3) español.
 */
export function resolveLocale(
  savedValue: string | undefined | null,
  acceptLanguage: string | undefined | null,
): Locale {
  if (isLocale(savedValue)) return savedValue;

  if (acceptLanguage) {
    const preferred = acceptLanguage
      .split(",")
      .map((part) => {
        const [tag, ...params] = part.trim().split(";");
        const q = params.find((p) => p.trim().startsWith("q="));
        return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q.split("=")[1]) : 1 };
      })
      .filter((entry) => entry.base && !Number.isNaN(entry.q) && entry.q > 0)
      .sort((a, b) => b.q - a.q);

    for (const { base } of preferred) {
      if (isLocale(base)) return base;
    }
  }

  return defaultLocale;
}

/** Reemplaza (o agrega) el idioma en una ruta: "/es/prendas" -> "/en/prendas". */
export function switchLocaleInPath(pathname: string, target: Locale): string {
  const segments = pathname.split("/");
  if (isLocale(segments[1])) {
    segments[1] = target;
    return segments.join("/") || `/${target}`;
  }
  return `/${target}${pathname === "/" ? "" : pathname}`;
}

/** Ruta sin el idioma: "/es/admin/users/" -> "/admin/users/". */
export function stripLocale(pathname: string): string {
  const segments = pathname.split("/");
  return isLocale(segments[1]) ? `/${segments.slice(2).join("/")}` : pathname;
}
