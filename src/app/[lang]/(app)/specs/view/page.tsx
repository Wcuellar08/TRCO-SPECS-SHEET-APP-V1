import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { pickTexts } from "../shared";
import { SpecDetail } from "./spec-detail";

export default async function Page({ params }: PageProps<"/[lang]/specs/view">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <SpecDetail lang={lang} t={pickTexts(t)} />
      </Suspense>
    </main>
  );
}
