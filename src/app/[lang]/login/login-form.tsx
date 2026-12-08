"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { isSetupDone, signInWithUsername } from "@/lib/auth/account";
import { safeNextPath } from "@/lib/auth/navigation";
import { AppError, ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type Texts = {
  username: string;
  password: string;
  submit: string;
  submitting: string;
  notConfigured: string;
  setupNeeded: string;
  setupLink: string;
};

function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  const code = (error as { code?: string }).code;
  if (code === "permission-denied") return "FORBIDDEN";
  if (code === "unavailable") return "NETWORK";
  return "UNKNOWN";
}

export function LoginForm({ lang, t }: { lang: Locale; t: Texts }) {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Campos no controlados: lo que se escriba antes de que cargue JavaScript no se pierde.
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  const destination = safeNextPath(searchParams.get("next"), `/${lang}/`);

  // Si ya hay sesión, ir directo a la app.
  useEffect(() => {
    if (auth.status !== "loading" && auth.status !== "signedOut" && auth.status !== "unconfigured") {
      router.replace(destination);
    }
  }, [auth.status, destination, router]);

  // Si la app todavía no tiene Administrador, ofrecer la configuración inicial.
  useEffect(() => {
    if (auth.status !== "signedOut") return;
    isSetupDone(getFirebaseClient().db)
      .then((done) => setNeedsSetup(!done))
      .catch(() => null);
  }, [auth.status]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const data = new FormData(formRef.current ?? undefined);
    setPending(true);
    setError(null);
    try {
      const { auth: firebaseAuth, db } = getFirebaseClient();
      await signInWithUsername(firebaseAuth, db, String(data.get("username") ?? ""), String(data.get("password") ?? ""));
      router.replace(destination);
    } catch (err) {
      setError(toErrorCode(err));
    } finally {
      setPending(false);
    }
  }

  if (auth.status === "unconfigured") {
    return (
      <Alert role="status">
        <AlertDescription>{t.notConfigured}</AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      {needsSetup && (
        <Alert role="status" data-testid="setup-needed">
          <AlertDescription>
            {t.setupNeeded}{" "}
            <Link href={`/${lang}/setup/`} className="font-medium underline underline-offset-4">{t.setupLink}</Link>
          </AlertDescription>
        </Alert>
      )}
      <form ref={formRef} onSubmit={onSubmit} className="grid gap-4" noValidate>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-2">
          <Label htmlFor="username">{t.username}</Label>
          <Input id="username" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <Button type="submit" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? t.submitting : t.submit}
        </Button>
      </form>
    </>
  );
}
