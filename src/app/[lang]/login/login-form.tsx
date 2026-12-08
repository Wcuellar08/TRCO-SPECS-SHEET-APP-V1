"use client";

import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { LoaderCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { logActivity } from "@/lib/activity";
import { mapFirebaseAuthError } from "@/lib/auth/client-errors";
import { safeNextPath } from "@/lib/auth/navigation";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type Texts = {
  email: string;
  password: string;
  submit: string;
  submitting: string;
  forgot: string;
  resetSent: string;
  resetNeedsEmail: string;
  notConfigured: string;
};

export function LoginForm({ lang, t }: { lang: Locale; t: Texts }) {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Campos no controlados: lo que se escriba antes de que cargue JavaScript no se pierde.
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const destination = safeNextPath(searchParams.get("next"), `/${lang}/`);

  // Si ya hay sesión, ir directo a la app.
  useEffect(() => {
    if (auth.status !== "loading" && auth.status !== "signedOut" && auth.status !== "unconfigured") {
      router.replace(destination);
    }
  }, [auth.status, destination, router]);

  function readField(name: string): string {
    return String(new FormData(formRef.current ?? undefined).get(name) ?? "");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const email = readField("email").trim();
    const password = readField("password");
    if (!email || !password) {
      setError("VALIDATION");
      return;
    }
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      const { auth: firebaseAuth, db } = getFirebaseClient();
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await logActivity(db, {
        actorUid: credential.user.uid,
        actorEmail: credential.user.email ?? email,
        action: "login",
        entityType: "user",
        entityId: credential.user.uid,
        summary: "Inicio de sesión / Sign in",
      });
      router.replace(destination);
    } catch (err) {
      setError(mapFirebaseAuthError((err as { code?: string }).code));
    } finally {
      setPending(false);
    }
  }

  async function onForgot() {
    setError(null);
    const email = readField("email").trim();
    if (!email) {
      setInfo(t.resetNeedsEmail);
      return;
    }
    try {
      const { auth: firebaseAuth } = getFirebaseClient();
      firebaseAuth.languageCode = lang;
      await sendPasswordResetEmail(firebaseAuth, email);
    } catch {
      // Por seguridad no se indica si el correo existe o no.
    }
    setInfo(t.resetSent);
  }

  if (auth.status === "unconfigured") {
    return (
      <Alert role="status">
        <AlertDescription>{t.notConfigured}</AlertDescription>
      </Alert>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{ERROR_MESSAGES[error][lang]}</AlertDescription>
        </Alert>
      )}
      {info && (
        <Alert role="status">
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-2">
        <Label htmlFor="email">{t.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">{t.password}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? t.submitting : t.submit}
      </Button>
      <button type="button" onClick={onForgot} className="text-muted-foreground text-sm underline underline-offset-4">
        {t.forgot}
      </button>
    </form>
  );
}
