import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";

/**
 * Layout de las páginas privadas. Verifica la sesión en el servidor
 * ANTES de mostrar cualquier contenido; sin sesión válida envía al inicio de sesión.
 */
export default async function AppLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center">
          <LoaderCircle className="text-muted-foreground size-6 animate-spin" aria-hidden />
        </div>
      }
    >
      <AuthenticatedShell lang={lang}>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({ lang, children }: { lang: Locale; children: ReactNode }) {
  const [user, t] = await Promise.all([requireUser(lang), getDictionary(lang)]);

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <nav className="flex items-center gap-4 text-sm">
            <Link href={`/${lang}`} className="font-semibold tracking-tight whitespace-nowrap">
              <span className="sm:hidden">TRCO</span>
              <span className="hidden sm:inline">{t.header.brand}</span>
            </Link>
            {can(user.role, "users.manage") && (
              <Link href={`/${lang}/admin/users`} className="text-muted-foreground hover:text-foreground">
                {t.nav.users}
              </Link>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm md:inline" title={`${t.nav.signedInAs} ${user.email}`}>
              {user.displayName}
            </span>
            <Badge variant="secondary" data-testid="role-badge">
              {t.roles[user.role]}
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
