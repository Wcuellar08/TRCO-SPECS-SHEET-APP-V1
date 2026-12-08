import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { NewGarment } from "./new-garment";

export default async function NewGarmentPage({ params }: PageProps<"/[lang]/garments/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-10">
      <NewGarment lang={lang} t={t.garments} />
    </main>
  );
}
