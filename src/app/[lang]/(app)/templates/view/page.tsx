import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { TemplateDetail } from "./template-detail";

/** Página fija (exportación estática): la plantilla se elige con ?id=… */
export default async function TemplateViewPage({ params }: PageProps<"/[lang]/templates/view">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <TemplateDetail lang={lang} t={{ templates: t.templates, points: t.points, garments: t.garments }} />
      </Suspense>
    </main>
  );
}
