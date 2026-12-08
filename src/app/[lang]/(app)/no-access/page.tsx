import { ShieldX } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function NoAccessPage({ params }: PageProps<"/[lang]/no-access">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <ShieldX className="text-destructive size-10" aria-hidden />
      <h1 className="text-2xl font-semibold">{t.noAccess.title}</h1>
      <p className="text-muted-foreground">{t.noAccess.body}</p>
      <Link href={`/${lang}`} className="underline underline-offset-4">
        {t.noAccess.back}
      </Link>
    </main>
  );
}
