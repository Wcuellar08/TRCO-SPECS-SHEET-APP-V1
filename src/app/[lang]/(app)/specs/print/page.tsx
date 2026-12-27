import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { pickTexts } from "../shared";
import { SpecPrint } from "./spec-print";

export default async function Page({ params }: PageProps<"/[lang]/specs/print">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="min-w-0 flex-1">
      <Suspense>
        <SpecPrint lang={lang} t={pickTexts(t)} />
      </Suspense>
    </main>
  );
}
