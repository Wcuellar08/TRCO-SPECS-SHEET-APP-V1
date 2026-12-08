import { NextResponse, type NextRequest } from "next/server";

import { LOCALE_COOKIE, isLocale, resolveLocale } from "@/i18n/config";

/**
 * Proxy (antes "middleware"): si la URL no trae idioma (/es o /en),
 * redirige al idioma guardado en la cookie, al del navegador o a español.
 * Si la URL sí trae idioma, lo guarda en la cookie para la próxima visita.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1];

  if (isLocale(firstSegment)) {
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

  const locale = resolveLocale(
    request.cookies.get(LOCALE_COOKIE)?.value,
    request.headers.get("accept-language"),
  );
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // No se aplica a archivos internos de Next.js, a la API ni a archivos con extensión (imágenes, fuentes, etc.).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
