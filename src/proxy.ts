import { NextResponse, type NextRequest } from "next/server";

import { LOCALE_COOKIE, isLocale, resolveLocale } from "@/i18n/config";
import { SESSION_COOKIE, isPublicPath } from "@/lib/auth/constants";

/**
 * Proxy (antes "middleware"). Se ejecuta antes de cada página:
 *  1. Si la URL no trae idioma (/es o /en), redirige al idioma guardado,
 *     al del navegador o a español.
 *  2. Si no hay cookie de sesión y la página no es pública, envía al inicio de sesión.
 *     (Es solo un filtro rápido: la verificación REAL de la sesión y del rol
 *     se hace en el servidor en cada página y acción.)
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const firstSegment = pathname.split("/")[1];

  if (!isLocale(firstSegment)) {
    const locale = resolveLocale(
      request.cookies.get(LOCALE_COOKIE)?.value,
      request.headers.get("accept-language"),
    );
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const pathWithoutLocale = pathname.slice(firstSegment.length + 1);
  if (!isPublicPath(pathWithoutLocale) && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${firstSegment}/login`;
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  if (request.cookies.get(LOCALE_COOKIE)?.value !== firstSegment) {
    response.cookies.set(LOCALE_COOKIE, firstSegment, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  // No se aplica a archivos internos de Next.js, a la API ni a archivos con extensión (imágenes, fuentes, etc.).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
