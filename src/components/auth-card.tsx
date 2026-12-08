import type { ReactNode } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";

/** Tarjeta centrada para las pantallas sin sesión (entrar, activar cuenta, configuración inicial). */
export function AuthCard({
  lang, brand, languageLabel, title, subtitle, children,
}: {
  lang: Locale; brand: string; languageLabel: string; title: string; subtitle: string; children: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-sm items-center justify-between">
        <span className="font-semibold tracking-tight">{brand}</span>
        <LanguageSwitcher current={lang} label={languageLabel} />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">{children}</CardContent>
      </Card>
    </main>
  );
}
