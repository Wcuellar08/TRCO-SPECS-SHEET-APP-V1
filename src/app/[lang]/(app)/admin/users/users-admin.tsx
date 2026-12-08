"use client";

/**
 * Gestión de accesos (solo Administrador).
 * La interfaz comprueba el permiso, pero quien realmente lo impone son las
 * Security Rules: un Editor o Visualizador no puede leer ni escribir `users`
 * aunque modifique la app en su navegador.
 */
import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Locale } from "@/i18n/config";
import { logActivity } from "@/lib/activity";
import { userDocId } from "@/lib/auth/navigation";
import { can } from "@/lib/auth/permissions";
import { COLLECTIONS } from "@/lib/domain/paths";
import { ROLES, type Role } from "@/lib/domain/schemas";
import { AppError, ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type UserItem = { id: string; email: string; displayName: string; role: Role; active: boolean };

type Texts = Record<
  | "name" | "email" | "role" | "status" | "actions" | "active" | "inactive" | "you" | "deactivate" | "activate"
  | "saveRole" | "createTitle" | "create" | "creating" | "created" | "updated" | "empty" | "steps",
  string
>;

const createSchema = z.object({
  email: z.email().max(200),
  displayName: z.string().trim().min(1).max(100),
  role: z.enum(ROLES),
});

function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  const code = (error as { code?: string }).code;
  if (code === "permission-denied") return "FORBIDDEN";
  if (code === "unavailable") return "NETWORK";
  return "UNKNOWN";
}

export function UsersAdmin({ lang, t, roleNames }: { lang: Locale; t: Texts; roleNames: Record<Role, string> }) {
  const auth = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<UserItem[] | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; steps?: boolean } | null>(null);

  const profile = auth.status === "ready" ? auth.profile : null;
  const allowed = can(profile?.role, "users.manage");

  useEffect(() => {
    if (profile && !allowed) router.replace(`/${lang}/no-access/`);
  }, [profile, allowed, lang, router]);

  useEffect(() => {
    if (!allowed) return;
    const { db } = getFirebaseClient();
    return onSnapshot(
      query(collection(db, COLLECTIONS.users), orderBy("email")),
      (snap) =>
        setUsers(
          snap.docs.map((d) => ({
            id: d.id,
            email: d.data().email,
            displayName: d.data().displayName,
            role: d.data().role,
            active: d.data().active === true,
          })),
        ),
      (error) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(error)][lang] }),
    );
  }, [allowed, lang]);

  if (!profile || !allowed) {
    return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  }
  const actor = profile;
  const actorUid = auth.status === "ready" ? auth.user.uid : "";

  async function run(action: () => Promise<void>, okText: string, steps = false) {
    setMessage(null);
    setPending(true);
    try {
      await action();
      setMessage({ kind: "ok", text: okText, steps });
      return true;
    } catch (error) {
      setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(error)][lang] });
      return false;
    } finally {
      setPending(false);
    }
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = createSchema.safeParse({
      email: String(data.get("email") ?? "").trim(),
      displayName: String(data.get("displayName") ?? ""),
      role: String(data.get("role")),
    });
    if (!parsed.success) {
      setMessage({ kind: "error", text: ERROR_MESSAGES.VALIDATION[lang] });
      return;
    }
    const id = userDocId(parsed.data.email);
    const ok = await run(async () => {
      const { db } = getFirebaseClient();
      // Transacción: falla si el correo ya tiene acceso (no sobrescribe).
      await runTransaction(db, async (tx) => {
        const ref = doc(db, COLLECTIONS.users, id);
        if ((await tx.get(ref)).exists()) throw new AppError("EMAIL_IN_USE");
        tx.set(ref, {
          email: id,
          displayName: parsed.data.displayName,
          role: parsed.data.role,
          active: true,
          locale: lang,
          createdAt: serverTimestamp(),
          createdBy: actor.email,
          updatedAt: serverTimestamp(),
          updatedBy: actor.email,
        });
      });
      await logActivity(db, {
        actorUid, actorEmail: actor.email, action: "create", entityType: "user", entityId: id,
        summary: `Acceso creado / Access granted: ${id} (${parsed.data.role})`,
      });
    }, t.created, true);
    if (ok) form.reset();
  }

  async function update(user: UserItem, changes: { role?: Role; active?: boolean }) {
    await run(async () => {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, COLLECTIONS.users, user.id), { ...changes, updatedAt: serverTimestamp(), updatedBy: actor.email });
      await logActivity(db, {
        actorUid, actorEmail: actor.email,
        action: changes.role ? "role_change" : "update",
        entityType: "user", entityId: user.id,
        summary: changes.role
          ? `Rol cambiado / Role changed: ${user.email} ${user.role} → ${changes.role}`
          : `${changes.active ? "Usuario activado / User enabled" : "Usuario desactivado / User disabled"}: ${user.email}`,
      });
    }, t.updated);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {message && (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
          <AlertDescription>
            {message.text}
            {message.steps && <span className="mt-1 block">{t.steps}</span>}
          </AlertDescription>
        </Alert>
      )}

      <Card className="min-w-0">
        <CardContent className="min-w-0 overflow-x-auto">
          {users === null ? (
            <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.name}</TableHead>
                  <TableHead>{t.email}</TableHead>
                  <TableHead>{t.role}</TableHead>
                  <TableHead>{t.status}</TableHead>
                  <TableHead>{t.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">{t.empty}</TableCell>
                  </TableRow>
                )}
                {users.map((user) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    isSelf={user.id === userDocId(actor.email)}
                    t={t}
                    roleNames={roleNames}
                    disabled={pending}
                    onRole={(role) => update(user, { role })}
                    onActive={(active) => update(user, { active })}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.createTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreate} className="grid gap-4 sm:grid-cols-3" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="new-name">{t.name}</Label>
              <Input id="new-name" name="displayName" required maxLength={100} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-email">{t.email}</Label>
              <Input id="new-email" name="email" type="email" required autoComplete="off" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-role">{t.role}</Label>
              <NativeSelect id="new-role" name="role" defaultValue="viewer">
                {ROLES.map((r) => (
                  <NativeSelectOption key={r} value={r}>{roleNames[r]}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={pending}>
                {pending && <LoaderCircle className="animate-spin" />}
                {pending ? t.creating : t.create}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function UserRow({
  user, isSelf, t, roleNames, disabled, onRole, onActive,
}: {
  user: UserItem; isSelf: boolean; t: Texts; roleNames: Record<Role, string>; disabled: boolean;
  onRole: (role: Role) => void; onActive: (active: boolean) => void;
}) {
  const [role, setRole] = useState<Role>(user.role);
  return (
    <TableRow data-testid={`user-row-${user.email}`}>
      <TableCell className="font-medium">
        {user.displayName} {isSelf && <Badge variant="outline">{t.you}</Badge>}
      </TableCell>
      <TableCell>{user.email}</TableCell>
      <TableCell>
        <div className="flex min-w-40 items-center gap-2">
          <NativeSelect size="sm" aria-label={t.role} value={role} disabled={isSelf || disabled} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <NativeSelectOption key={r} value={r}>{roleNames[r]}</NativeSelectOption>
            ))}
          </NativeSelect>
          {role !== user.role && (
            <Button size="sm" onClick={() => onRole(role)} disabled={disabled}>{t.saveRole}</Button>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Badge variant={user.active ? "secondary" : "destructive"}>{user.active ? t.active : t.inactive}</Badge>
      </TableCell>
      <TableCell>
        {!isSelf && (
          <Button size="sm" variant="outline" disabled={disabled} onClick={() => onActive(!user.active)}>
            {user.active ? t.deactivate : t.activate}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
