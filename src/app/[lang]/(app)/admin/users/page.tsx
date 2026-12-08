import { LoaderCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/get-dictionary";
import { requirePermission } from "@/lib/auth/session";
import { listUsers } from "@/lib/server/users";

import { UsersAdmin } from "./users-admin";

export default async function UsersPage({ params }: PageProps<"/[lang]/admin/users">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{t.users.title}</h1>
      <p className="text-muted-foreground mt-2 mb-6 max-w-2xl text-sm">{t.users.subtitle}</p>
      <Suspense fallback={<LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />}>
        <UsersContent lang={lang} t={t} />
      </Suspense>
    </main>
  );
}

async function UsersContent({ lang, t }: { lang: Locale; t: Dictionary }) {
  // Verificación en el servidor: solo el Administrador puede ver esta información.
  const actor = await requirePermission(lang, "users.manage");
  const users = await listUsers();
  return <UsersAdmin lang={lang} currentUid={actor.uid} users={users} t={t.users} roleNames={t.roles} />;
}
