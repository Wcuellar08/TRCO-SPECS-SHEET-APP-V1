"use client";

/**
 * Marco de las páginas privadas: decide qué mostrar según la sesión
 * (cargando, sin sesión, sin acceso o listo).
 */
import { LoaderCircle, ShieldX } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "@/components/auth-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  if (auth.status === "noAccess") {
    return (
      <CenteredCard icon={<ShieldX className="text-destructive size-8" aria-hidden />} title={t.access.noAccountTitle}>
        <p className="text-muted-foreground text-sm">{t.access.noAccountBody}</p>
        <SignOutButton lang={lang} label={t.access.signOut} showLabel />
      </CenteredCard>
    );
  }

  const { profile } = auth;
  return (
    <>
      <header className="border-b print:hidden">
        {/* En celular los módulos van en una segunda fila para que nada se salga de la pantalla. */}
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:h-14 sm:flex-nowrap sm:py-0">
          <Link href={`/${lang}/`} className="font-semibold tracking-tight whitespace-nowrap">
            <span className="sm:hidden">TRCO</span>
            <span className="hidden sm:inline">{t.header.brand}</span>
          </Link>
          <nav className="order-last -mx-1 flex w-full items-center gap-4 overflow-x-auto px-1 pb-1 text-sm sm:order-none sm:mr-auto sm:w-auto sm:pb-0">
            {can(profile.role, "catalog.read") && (
              <Link href={`/${lang}/garments/`} className={linkCls(pathname, `/${lang}/garments`)}>
                {t.nav.garments}
              </Link>
            )}
            {can(profile.role, "catalog.read") && (
              <Link href={`/${lang}/artworks/`} className={linkCls(pathname, `/${lang}/artworks`)}>
                {t.nav.artworks}
              </Link>
            )}
            {can(profile.role, "catalog.read") && (
              <Link href={`/${lang}/templates/`} className={linkCls(pathname, `/${lang}/templates`)}>
                {t.nav.templates}
              </Link>
            )}
            {can(profile.role, "catalog.read") && (
              <Link href={`/${lang}/specs/`} className={linkCls(pathname, `/${lang}/specs`)}>
                {t.nav.specs}
              </Link>
            )}
            {can(profile.role, "users.manage") && (
              <Link href={`/${lang}/admin/users/`} className={linkCls(pathname, `/${lang}/admin/users`)}>
                {t.nav.users}
              </Link>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm md:inline" title={`${t.nav.signedInAs} ${profile.username}`}>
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
      <footer className="text-muted-foreground border-t py-6 text-center text-xs print:hidden">{t.footer.rights}</footer>
    </>
  );
}

function linkCls(pathname: string, prefix: string) {
  const active = pathname.startsWith(prefix);
  return `whitespace-nowrap hover:text-foreground ${active ? "text-foreground font-medium" : "text-muted-foreground"}`;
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

