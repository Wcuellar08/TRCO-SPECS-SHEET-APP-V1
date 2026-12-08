import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { GarmentList } from "./garment-list";

export default async function GarmentsPage({ params }: PageProps<"/[lang]/garments">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <GarmentList lang={lang} t={t.garments} />
    </main>
  );
}
