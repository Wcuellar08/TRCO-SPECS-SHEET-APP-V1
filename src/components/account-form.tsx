"use client";

/**
 * Formulario para crear una contraseña:
 *  - mode "activate": usuario + código de invitación (primera vez o contraseña olvidada).
 *  - mode "setup": configuración inicial, crea al primer Administrador.
 */
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useAuth, useRefreshAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { activateWithInvite, isSetupDone, MIN_PASSWORD, setupFirstAdmin } from "@/lib/auth/account";
import { AppError, ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type Texts = {
  displayName: string;
  username: string;
  usernameHint: string;
  code: string;
  password: string;
  confirm: string;
  passwordHint: string;
  submit: string;
  submitting: string;
  back: string;
};

function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  if ((error as { code?: string }).code === "unavailable") return "NETWORK";
  return "UNKNOWN";
}

export function AccountForm({ lang, mode, t }: { lang: Locale; mode: "activate" | "setup"; t: Texts }) {
  const auth = useAuth();
  const refreshAuth = useRefreshAuth();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Con sesión ya iniciada no hay nada que hacer aquí.
  useEffect(() => {
    if (!submitted && auth.status !== "loading" && auth.status !== "signedOut" && auth.status !== "unconfigured") {
      router.replace(`/${lang}/`);
    }
  }, [auth.status, lang, router, submitted]);

  // La configuración inicial solo existe mientras la app no tenga Administrador.
  useEffect(() => {
    if (mode !== "setup" || auth.status !== "signedOut") return;
    isSetupDone(getFirebaseClient().db)
      .then((done) => done && setError("ALREADY_SET_UP"))
      .catch(() => null);
  }, [mode, auth.status]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const data = new FormData(formRef.current ?? undefined);
    const field = (name: string) => String(data.get(name) ?? "");
    setPending(true);
    setError(null);
    setSubmitted(true);
    try {
      const { auth: firebaseAuth, db } = getFirebaseClient();
      if (mode === "activate") {
        await activateWithInvite(firebaseAuth, db, {
          username: field("username"), code: field("code"), password: field("password"), confirm: field("confirm"),
        });
      } else {
        await setupFirstAdmin(firebaseAuth, db, {
          displayName: field("displayName"), username: field("username"),
          password: field("password"), confirm: field("confirm"), locale: lang,
        });
      }
      refreshAuth();
      router.replace(`/${lang}/`);
    } catch (err) {
      setSubmitted(false);
      setError(toErrorCode(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}
      {mode === "setup" && (
        <div className="grid gap-2">
          <Label htmlFor="displayName">{t.displayName}</Label>
          <Input id="displayName" name="displayName" autoComplete="name" maxLength={100} required />
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="username">{t.username}</Label>
        <Input id="username" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={30} required />
        {mode === "setup" && <p className="text-muted-foreground text-xs">{t.usernameHint}</p>}
      </div>
      {mode === "activate" && (
        <div className="grid gap-2">
          <Label htmlFor="code">{t.code}</Label>
          <Input id="code" name="code" autoComplete="one-time-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="ABCDE-FGHJK" required />
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="password">{t.password}</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
        <p className="text-muted-foreground text-xs">{t.passwordHint.replace("{min}", String(MIN_PASSWORD))}</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm">{t.confirm}</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? t.submitting : t.submit}
      </Button>
      <Link href={`/${lang}/login/`} className="text-muted-foreground text-sm underline underline-offset-4">{t.back}</Link>
    </form>
  );
}
