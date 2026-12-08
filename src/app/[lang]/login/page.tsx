import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-sm items-center justify-between">
        <span className="font-semibold tracking-tight">{t.header.brand}</span>
        <LanguageSwitcher current={lang} label={t.header.language} />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{t.login.title}</CardTitle>
          <CardDescription>{t.login.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Suspense>
            <LoginForm lang={lang} t={t.login} />
          </Suspense>
          <p className="text-muted-foreground text-xs">{t.login.noSignup}</p>
          {useEmulators && <p className="text-xs text-amber-700">{t.login.localHint}</p>}
        </CardContent>
      </Card>
    </main>
  );
}
