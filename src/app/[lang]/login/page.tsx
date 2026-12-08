import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth-card";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { resolveFirebaseEnv } from "@/lib/firebase/config";

import { LoginForm } from "./login-form";

export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const { useEmulators } = resolveFirebaseEnv();

  return (
    <AuthCard lang={lang} brand={t.header.brand} languageLabel={t.header.language} title={t.login.title} subtitle={t.login.subtitle}>
      <Suspense>
        <LoginForm lang={lang} t={t.login} />
      </Suspense>
      <Link href={`/${lang}/activate/`} className="text-sm underline underline-offset-4" data-testid="activate-link">
        {t.login.haveCode}
      </Link>
      <p className="text-muted-foreground text-xs">{t.login.noSignup}</p>
      {useEmulators && <p className="text-xs text-amber-700">{t.login.localHint}</p>}
    </AuthCard>
  );
}
