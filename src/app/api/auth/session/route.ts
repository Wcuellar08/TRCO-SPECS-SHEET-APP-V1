/**
 * POST   /api/auth/session  → crea la cookie de sesión a partir de un ID token.
 * DELETE /api/auth/session  → cierra la sesión (borra la cookie y revoca las sesiones del usuario).
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { createSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { AppError, ERROR_MESSAGES } from "@/lib/errors";
import { adminAuth } from "@/lib/firebase/admin";
import { logActivity } from "@/lib/server/activity";

/** Protección CSRF: solo se aceptan peticiones que vienen de la propia app. */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function errorResponse(error: AppError, status: number) {
  return NextResponse.json({ code: error.code, message: error.messages }, { status });
}

const bodySchema = z.object({ idToken: z.string().min(1).max(4096) });

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse(new AppError("FORBIDDEN"), 403);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse(new AppError("VALIDATION"), 400);

  try {
    const { cookie, user } = await createSessionCookie(parsed.data.idToken);
    await logActivity({
      actorUid: user.uid,
      actorEmail: user.email,
      action: "login",
      entityType: "user",
      entityId: user.uid,
      summary: "Inicio de sesión / Sign in",
    });

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true, // el JavaScript del navegador no puede leerla
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return response;
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error, error.code === "FORBIDDEN" ? 403 : 401);
    }
    console.error("[auth/session]", error);
    return NextResponse.json({ code: "UNKNOWN", message: ERROR_MESSAGES.UNKNOWN }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse(new AppError("FORBIDDEN"), 403);

  const user = await getCurrentUser();
  if (user) {
    // Cierra la sesión en todos los dispositivos del usuario.
    await adminAuth().revokeRefreshTokens(user.uid);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
