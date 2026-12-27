import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { TemplateList } from "./template-list";

export default async function TemplatesPage({ params }: PageProps<"/[lang]/templates">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <TemplateList lang={lang} t={{ templates: t.templates, points: t.points, garments: t.garments }} />
    </main>
  );
}
