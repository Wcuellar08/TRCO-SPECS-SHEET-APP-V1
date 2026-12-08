import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { GarmentDetail } from "./garment-detail";

/** Página fija (exportación estática): la prenda se elige con ?code=HD-001. */
export default async function GarmentViewPage({ params }: PageProps<"/[lang]/garments/view">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <GarmentDetail lang={lang} t={t.garments} />
      </Suspense>
    </main>
  );
}
