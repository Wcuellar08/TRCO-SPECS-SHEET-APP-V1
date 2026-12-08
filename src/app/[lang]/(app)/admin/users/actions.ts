"use server";

/**
 * Acciones de servidor para gestionar usuarios.
 * Cada acción vuelve a verificar la sesión y el permiso "users.manage"
 * (no se confía en lo que muestre la interfaz) y valida los datos con Zod.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { authorize } from "@/lib/auth/session";
import { ROLES } from "@/lib/domain/schemas";
import { AppError, type ErrorCode } from "@/lib/errors";
import { logActivity } from "@/lib/server/activity";
import { changeRole, createUser, setActive } from "@/lib/server/users";

export type ActionResult = { ok: true } | { ok: false; code: ErrorCode };

function fail(error: unknown): ActionResult {
  if (error instanceof AppError) return { ok: false, code: error.code };
  console.error("[admin/users]", error);
  return { ok: false, code: "UNKNOWN" };
}

const createSchema = z.object({
  email: z.email().max(200),
  displayName: z.string().trim().min(1).max(100),
  role: z.enum(ROLES),
  password: z.string().min(10).max(128),
});

export async function createUserAction(input: z.input<typeof createSchema>): Promise<ActionResult> {
  try {
    const actor = await authorize("users.manage");
    const parsed = createSchema.safeParse(input);
    if (!parsed.success) {
      const passwordIssue = parsed.error.issues.some((i) => i.path[0] === "password");
      return { ok: false, code: passwordIssue ? "WEAK_PASSWORD" : "VALIDATION" };
    }
    const email = parsed.data.email.toLowerCase();
    const uid = await createUser({ ...parsed.data, email }, actor.uid);
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: "create",
      entityType: "user",
      entityId: uid,
      summary: `Usuario creado / User created: ${email} (${parsed.data.role})`,
    });
    revalidatePath("/[lang]/admin/users", "page");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

const roleSchema = z.object({ uid: z.string().min(1).max(128), role: z.enum(ROLES) });

export async function changeRoleAction(input: z.input<typeof roleSchema>): Promise<ActionResult> {
  try {
    const actor = await authorize("users.manage");
    const parsed = roleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, code: "VALIDATION" };
    const { email, from } = await changeRole(parsed.data.uid, parsed.data.role, actor.uid);
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: "role_change",
      entityType: "user",
      entityId: parsed.data.uid,
      summary: `Rol cambiado / Role changed: ${email} ${from} → ${parsed.data.role}`,
    });
    revalidatePath("/[lang]/admin/users", "page");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

const activeSchema = z.object({ uid: z.string().min(1).max(128), active: z.boolean() });

export async function setActiveAction(input: z.input<typeof activeSchema>): Promise<ActionResult> {
  try {
    const actor = await authorize("users.manage");
    const parsed = activeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, code: "VALIDATION" };
    const { email } = await setActive(parsed.data.uid, parsed.data.active, actor.uid);
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: "update",
      entityType: "user",
      entityId: parsed.data.uid,
      summary: `${parsed.data.active ? "Usuario activado / User enabled" : "Usuario desactivado / User disabled"}: ${email}`,
    });
    revalidatePath("/[lang]/admin/users", "page");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

