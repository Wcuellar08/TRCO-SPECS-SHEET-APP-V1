import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { pickTexts } from "../shared";
import { NewSpec } from "./new-spec";

export default async function Page({ params }: PageProps<"/[lang]/specs/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <NewSpec lang={lang} t={pickTexts(t)} />
      </Suspense>
    </main>
  );
}
