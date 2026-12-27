import {
  ClipboardCheck,
  FileDown,
  FileText,
  Palette,
  Ruler,
  Shirt,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/get-dictionary";

const MODULES: { key: keyof Dictionary["home"]["modules"]; icon: LucideIcon; href?: string }[] = [
  { key: "garments", icon: Shirt, href: "garments/" },
  { key: "artworks", icon: Palette, href: "artworks/" },
  { key: "templates", icon: Ruler, href: "templates/" },
  { key: "specSheets", icon: FileText, href: "specs/" },
  { key: "production", icon: ClipboardCheck, href: "specs/" },
  { key: "pdf", icon: FileDown, href: "specs/" },
];

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <>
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
          {MODULES.map(({ key, icon: Icon, href }) => {
            const card = (
              <Card className={href ? "hover:border-foreground/30 h-full transition-colors" : "h-full opacity-60"}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Icon className="size-5" aria-hidden />
                    {href ? <Badge>{t.home.open}</Badge> : <Badge variant="secondary">{t.home.comingSoon}</Badge>}
                  </div>
                  <CardTitle className="mt-2">{t.home.modules[key].title}</CardTitle>
                  <CardDescription>{t.home.modules[key].body}</CardDescription>
                </CardHeader>
              </Card>
            );
            return href ? (
              <Link key={key} href={`/${lang}/${href}`} data-testid={`module-${key}`}>{card}</Link>
            ) : (
              <div key={key}>{card}</div>
            );
          })}
        </div>
      </main>

    </>
  );
}
