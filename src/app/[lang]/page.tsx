import {
  ClipboardCheck,
  FileDown,
  FileText,
  Palette,
  Ruler,
  Shirt,
  type LucideIcon,
} from "lucide-react";
import { notFound } from "next/navigation";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/get-dictionary";

const MODULES: { key: keyof Dictionary["home"]["modules"]; icon: LucideIcon }[] = [
  { key: "garments", icon: Shirt },
  { key: "artworks", icon: Palette },
  { key: "templates", icon: Ruler },
  { key: "specSheets", icon: FileText },
  { key: "production", icon: ClipboardCheck },
  { key: "pdf", icon: FileDown },
];

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <span className="font-semibold tracking-tight">{t.header.brand}</span>
          <LanguageSwitcher current={lang} label={t.header.language} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <p className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
          {t.home.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{t.home.title}</h1>
        <p className="text-muted-foreground mt-3 max-w-2xl">{t.home.subtitle}</p>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>{t.home.statusTitle}</CardTitle>
            <CardDescription>{t.home.statusBody}</CardDescription>
          </CardHeader>
        </Card>

        <h2 className="mt-10 text-lg font-semibold">{t.home.modulesTitle}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ key, icon: Icon }) => (
            <Card key={key} className="opacity-80">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Icon className="size-5" aria-hidden />
                  <Badge variant="secondary">{t.home.comingSoon}</Badge>
                </div>
                <CardTitle className="mt-2">{t.home.modules[key].title}</CardTitle>
                <CardDescription>{t.home.modules[key].body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </main>

      <footer className="text-muted-foreground border-t py-6 text-center text-xs">
        {t.footer.rights}
      </footer>
    </>
  );
}
