import { notFound } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

import { UsersAdmin } from "./users-admin";

export default async function UsersPage({ params }: PageProps<"/[lang]/admin/users">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{t.users.title}</h1>
      <p className="text-muted-foreground mt-2 mb-6 max-w-2xl text-sm">{t.users.subtitle}</p>
      <UsersAdmin lang={lang} t={t.users} roleNames={t.roles} />
    </main>
  );
}
