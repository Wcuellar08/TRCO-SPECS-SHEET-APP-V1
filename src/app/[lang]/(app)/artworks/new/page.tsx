import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { NewArtwork } from "./new-artwork";

export default async function NewArtworkPage({ params }: PageProps<"/[lang]/artworks/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-10">
      <NewArtwork lang={lang} t={t.artworks} />
    </main>
  );
}
