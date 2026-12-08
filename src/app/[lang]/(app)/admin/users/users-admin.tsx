"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Locale } from "@/i18n/config";
import { ROLES, type Role } from "@/lib/domain/schemas";
import { ERROR_MESSAGES } from "@/lib/errors";
import type { UserListItem } from "@/lib/server/users";

import { changeRoleAction, createUserAction, setActiveAction, type ActionResult } from "./actions";

type Texts = Record<
  | "name" | "email" | "role" | "status" | "actions" | "active" | "inactive" | "you" | "deactivate" | "activate"
  | "saveRole" | "createTitle" | "tempPassword" | "create" | "creating" | "created" | "updated" | "empty",
  string
>;

type Props = { lang: Locale; currentUid: string; users: UserListItem[]; t: Texts; roleNames: Record<Role, string> };

export function UsersAdmin({ lang, currentUid, users, t, roleNames }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function run(action: () => Promise<ActionResult>, okText: string, onOk?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setMessage({ kind: "ok", text: okText });
        onOk?.();
        router.refresh();
      } else {
        setMessage({ kind: "error", text: ERROR_MESSAGES[result.code][lang] });
      }
    });
  }

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(
      () =>
        createUserAction({
          email: String(data.get("email") ?? ""),
          displayName: String(data.get("displayName") ?? ""),
          role: String(data.get("role")) as Role,
          password: String(data.get("password") ?? ""),
        }),
      t.created,
      () => form.reset(),
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {message && (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <Card className="min-w-0">
        <CardContent className="min-w-0 overflow-x-auto">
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
                  key={user.uid}
                  user={user}
                  isSelf={user.uid === currentUid}
                  t={t}
                  roleNames={roleNames}
                  disabled={pending}
                  onRole={(role) => run(() => changeRoleAction({ uid: user.uid, role }), t.updated)}
                  onActive={(active) => run(() => setActiveAction({ uid: user.uid, active }), t.updated)}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.createTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreate} className="grid gap-4 sm:grid-cols-2">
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
            <div className="grid gap-2">
              <Label htmlFor="new-password">{t.tempPassword}</Label>
              <Input id="new-password" name="password" type="password" required autoComplete="new-password" />
            </div>
            <div className="sm:col-span-2">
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
  user: UserListItem; isSelf: boolean; t: Texts; roleNames: Record<Role, string>; disabled: boolean;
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
          <NativeSelect
            size="sm"
            aria-label={t.role}
            value={role}
            disabled={isSelf || disabled}
            onChange={(e) => setRole(e.target.value as Role)}
          >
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
