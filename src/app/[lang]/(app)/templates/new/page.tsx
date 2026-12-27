import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { NewTemplate } from "./new-template";

export default async function NewTemplatePage({ params }: PageProps<"/[lang]/templates/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <NewTemplate lang={lang} t={{ templates: t.templates, points: t.points, garments: t.garments }} />
      </Suspense>
    </main>
  );
}
