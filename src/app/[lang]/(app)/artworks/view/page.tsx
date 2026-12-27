import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { ArtworkDetail } from "./artwork-detail";

/** Página fija (exportación estática): el diseño se elige con ?code=AR-001. */
export default async function ArtworkViewPage({ params }: PageProps<"/[lang]/artworks/view">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <Suspense>
        <ArtworkDetail lang={lang} t={t.artworks} />
      </Suspense>
    </main>
  );
}
