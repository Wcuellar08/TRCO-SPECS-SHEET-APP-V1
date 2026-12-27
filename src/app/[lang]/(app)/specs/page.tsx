import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { pickTexts } from "./shared";
import { SpecList } from "./spec-list";

export default async function Page({ params }: PageProps<"/[lang]/specs">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <SpecList lang={lang} t={pickTexts(t)} />
      </Suspense>
    </main>
  );
}
