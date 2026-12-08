"use client";

import { inMemoryPersistence, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { safeNextPath } from "@/lib/auth/constants";
import { mapFirebaseAuthError } from "@/lib/auth/client-errors";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

type Texts = { email: string; password: string; submit: string; submitting: string; forgot: string; resetSent: string; resetNeedsEmail: string };

export function LoginForm({ lang, t }: { lang: Locale; t: Texts }) {
  const searchParams = useSearchParams();
  // Campos no controlados: lo que se escriba antes de que cargue JavaScript no se pierde.
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function readField(name: string): string {
    return String(new FormData(formRef.current ?? undefined).get(name) ?? "").trim();
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const email = readField("email");
    const password = String(new FormData(formRef.current ?? undefined).get("password") ?? "");
    if (!email || !password) {
      setError("VALIDATION");
      return;
    }
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      const { auth } = getFirebaseClient();
      // La sesión vive en una cookie del servidor; el navegador no guarda la sesión de Firebase.
      await setPersistence(auth, inMemoryPersistence);
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await credential.user.getIdToken();
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      await signOut(auth);
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { code?: ErrorCode } | null;
        setError(body?.code && body.code in ERROR_MESSAGES ? body.code : "UNKNOWN");
        return;
      }
      // Recarga completa para empezar con la sesión nueva.
      window.location.assign(safeNextPath(searchParams.get("next"), `/${lang}`));
    } catch (err) {
      setError(mapFirebaseAuthError((err as { code?: string }).code));
    } finally {
      setPending(false);
    }
  }

  async function onForgot() {
    setError(null);
    const email = readField("email");
    if (!email) {
      setInfo(t.resetNeedsEmail);
      return;
    }
    try {
      const { auth } = getFirebaseClient();
      auth.languageCode = lang;
      await sendPasswordResetEmail(auth, email);
    } catch {
      // Por seguridad no se indica si el correo existe o no.
    }
    setInfo(t.resetSent);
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
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          name="password"
          required
        />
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
