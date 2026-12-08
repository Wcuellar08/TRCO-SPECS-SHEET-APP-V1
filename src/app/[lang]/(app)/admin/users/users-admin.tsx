"use client";

/**
 * Gestión de accesos (solo Administrador).
 * La interfaz comprueba el permiso, pero quien realmente lo impone son las
 * Security Rules: un Editor o Visualizador no puede leer ni escribir `users`
 * aunque modifique la app en su navegador.
 */
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { KeyRound, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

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
import { createUserWithInvite, regenerateInvite } from "@/lib/auth/account";
import { can } from "@/lib/auth/permissions";
import { COLLECTIONS } from "@/lib/domain/paths";
import { formatInviteCode } from "@/lib/auth/username";
import { ROLES, type Role } from "@/lib/domain/schemas";
import { AppError, ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type UserItem = { id: string; displayName: string; role: Role; active: boolean; pending: boolean };

type Texts = Record<
  | "name" | "username" | "usernameHint" | "role" | "status" | "actions" | "active" | "inactive" | "pending" | "you"
  | "deactivate" | "activate" | "saveRole" | "createTitle" | "create" | "creating" | "created" | "updated" | "empty"
  | "newCode" | "newCodeConfirm" | "codeTitle" | "codeBody",
  string
>;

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
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [invite, setInvite] = useState<{ username: string; code: string } | null>(null);

  const profile = auth.status === "ready" ? auth.profile : null;
  const allowed = can(profile?.role, "users.manage");

  useEffect(() => {
    if (profile && !allowed) router.replace(`/${lang}/no-access/`);
  }, [profile, allowed, lang, router]);

  useEffect(() => {
    if (!allowed) return;
    const { db } = getFirebaseClient();
    return onSnapshot(
      query(collection(db, COLLECTIONS.users), orderBy("username")),
      (snap) =>
        setUsers(
          snap.docs.map((d) => ({
            id: d.id,
            displayName: d.data().displayName,
            role: d.data().role,
            active: d.data().active === true,
            pending: !d.data().uid,
          })),
        ),
      (error) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(error)][lang] }),
    );
  }, [allowed, lang]);

  if (!profile || !allowed) {
    return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  }
  const actor = { uid: auth.status === "ready" ? auth.user.uid : "", username: profile.username };

  async function run(action: () => Promise<void>, okText: string) {
    setMessage(null);
    setInvite(null);
    setPending(true);
    try {
      await action();
      setMessage({ kind: "ok", text: okText });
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
    const input = {
      username: String(data.get("username") ?? ""),
      displayName: String(data.get("displayName") ?? ""),
      role: String(data.get("role")) as Role,
      locale: lang,
    };
    let created: { username: string; code: string } | null = null;
    const ok = await run(async () => {
      const code = await createUserWithInvite(getFirebaseClient().db, actor, input);
      created = { username: input.username.trim().toLowerCase(), code };
    }, t.created);
    if (ok) {
      form.reset();
      setInvite(created);
    }
  }

  async function newCode(user: UserItem) {
    if (!window.confirm(t.newCodeConfirm.replace("{name}", user.displayName))) return;
    let created: { username: string; code: string } | null = null;
    const ok = await run(async () => {
      created = { username: user.id, code: await regenerateInvite(getFirebaseClient().db, actor, user.id) };
    }, t.updated);
    if (ok) setInvite(created);
  }

  async function update(user: UserItem, changes: { role?: Role; active?: boolean }) {
    await run(async () => {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, COLLECTIONS.users, user.id), { ...changes, updatedAt: serverTimestamp(), updatedBy: actor.username });
      await logActivity(db, {
        actorUid: actor.uid, actorUsername: actor.username,
        action: changes.role ? "role_change" : "update",
        entityType: "user", entityId: user.id,
        summary: changes.role
          ? `Rol cambiado / Role changed: ${user.id} ${user.role} → ${changes.role}`
          : `${changes.active ? "Usuario activado / User enabled" : "Usuario desactivado / User disabled"}: ${user.id}`,
      });
    }, t.updated);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {message && (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      {invite && (
        <Card className="border-primary" data-testid="invite-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" aria-hidden /> {t.codeTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <p>
              {t.username}: <strong className="font-mono" data-testid="invite-username">{invite.username}</strong>
            </p>
            <p className="font-mono text-2xl tracking-widest" data-testid="invite-code">{formatInviteCode(invite.code)}</p>
            <p className="text-muted-foreground">{t.codeBody}</p>
          </CardContent>
        </Card>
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
                  <TableHead>{t.username}</TableHead>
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
                    isSelf={user.id === actor.username}
                    t={t}
                    roleNames={roleNames}
                    disabled={pending}
                    onRole={(role) => update(user, { role })}
                    onActive={(active) => update(user, { active })}
                    onNewCode={() => newCode(user)}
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
              <Label htmlFor="new-username">{t.username}</Label>
              <Input id="new-username" name="username" required autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} />
              <p className="text-muted-foreground text-xs">{t.usernameHint}</p>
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
  user, isSelf, t, roleNames, disabled, onRole, onActive, onNewCode,
}: {
  user: UserItem; isSelf: boolean; t: Texts; roleNames: Record<Role, string>; disabled: boolean;
  onRole: (role: Role) => void; onActive: (active: boolean) => void; onNewCode: () => void;
}) {
  const [role, setRole] = useState<Role>(user.role);
  return (
    <TableRow data-testid={`user-row-${user.id}`}>
      <TableCell className="font-medium">
        {user.displayName} {isSelf && <Badge variant="outline">{t.you}</Badge>}
      </TableCell>
      <TableCell className="font-mono">{user.id}</TableCell>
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
        <Badge variant={!user.active ? "destructive" : user.pending ? "outline" : "secondary"}>
          {!user.active ? t.inactive : user.pending ? t.pending : t.active}
        </Badge>
      </TableCell>
      <TableCell>
        {!isSelf && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={disabled} onClick={() => onActive(!user.active)}>
              {user.active ? t.deactivate : t.activate}
            </Button>
            {user.active && (
              <Button size="sm" variant="outline" disabled={disabled} onClick={onNewCode}>
                {t.newCode}
              </Button>
            )}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}
