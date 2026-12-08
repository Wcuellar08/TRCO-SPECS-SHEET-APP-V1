"use client";

/**
 * Marco de las páginas privadas: decide qué mostrar según la sesión
 * (cargando, sin sesión, correo sin verificar, sin acceso o listo).
 */
import { reload, sendEmailVerification } from "firebase/auth";
import { LoaderCircle, MailCheck, ShieldX } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/components/auth-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { can } from "@/lib/auth/permissions";

type Texts = Pick<Dictionary, "header" | "nav" | "roles" | "access" | "footer">;

function Spinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-20">
      <LoaderCircle className="text-muted-foreground size-6 animate-spin" aria-label="…" />
    </div>
  );
}

export function AppShell({ lang, t, children }: { lang: Locale; t: Texts; children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "signedOut" || auth.status === "unconfigured") {
      router.replace(`/${lang}/login/?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.status, lang, pathname, router]);

  if (auth.status === "loading" || auth.status === "signedOut" || auth.status === "unconfigured") return <Spinner />;

  if (auth.status === "unverified") return <VerifyEmail lang={lang} t={t} email={auth.user.email ?? ""} />;

  if (auth.status === "noAccess") {
    return (
      <CenteredCard icon={<ShieldX className="text-destructive size-8" aria-hidden />} title={t.access.noAccountTitle}>
        <p className="text-muted-foreground text-sm">{t.access.noAccountBody.replace("{email}", auth.user.email ?? "")}</p>
        <SignOutButton lang={lang} label={t.access.signOut} showLabel />
      </CenteredCard>
    );
  }

  const { profile } = auth;
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <nav className="flex items-center gap-4 text-sm">
            <Link href={`/${lang}/`} className="font-semibold tracking-tight whitespace-nowrap">
              <span className="sm:hidden">TRCO</span>
              <span className="hidden sm:inline">{t.header.brand}</span>
            </Link>
            {can(profile.role, "users.manage") && (
              <Link href={`/${lang}/admin/users/`} className="text-muted-foreground hover:text-foreground">
                {t.nav.users}
              </Link>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm md:inline" title={`${t.nav.signedInAs} ${profile.email}`}>
              {profile.displayName}
            </span>
            <Badge variant="secondary" data-testid="role-badge">
              {t.roles[profile.role]}
            </Badge>
            <LanguageSwitcher current={lang} label={t.header.language} />
            <SignOutButton lang={lang} label={t.nav.signOut} />
          </div>
        </div>
      </header>
      {children}
      <footer className="text-muted-foreground border-t py-6 text-center text-xs">{t.footer.rights}</footer>
    </>
  );
}

function CenteredCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          {icon}
          <CardTitle className="mt-2 text-xl">{title}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">{children}</CardContent>
      </Card>
    </main>
  );
}

function VerifyEmail({ lang, t, email }: { lang: Locale; t: Texts; email: string }) {
  const auth = useAuth();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function send() {
    if (auth.status !== "unverified") return;
    setPending(true);
    try {
      await sendEmailVerification(auth.user);
      setSent(true);
    } finally {
      setPending(false);
    }
  }

  async function done() {
    if (auth.status !== "unverified") return;
    await reload(auth.user);
    // Fuerza un token nuevo con email_verified = true para las Security Rules.
    await auth.user.getIdToken(true);
    window.location.reload();
  }

  return (
    <CenteredCard icon={<MailCheck className="size-8" aria-hidden />} title={t.access.verifyTitle}>
      <CardDescription>{t.access.verifyBody.replace("{email}", email)}</CardDescription>
      {sent && (
        <Alert role="status">
          <AlertDescription>{t.access.verifySent}</AlertDescription>
        </Alert>
      )}
      <Button onClick={send} disabled={pending}>
        {t.access.verifySend}
      </Button>
      <Button variant="outline" onClick={done}>
        {t.access.verifyDone}
      </Button>
      <SignOutButton lang={lang} label={t.access.signOut} showLabel />
    </CenteredCard>
  );
}
