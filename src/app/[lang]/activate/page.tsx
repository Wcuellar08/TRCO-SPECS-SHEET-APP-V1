import { notFound } from "next/navigation";

import { AccountForm } from "@/components/account-form";
import { AuthCard } from "@/components/auth-card";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function Page({ params }: PageProps<"/[lang]/activate">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <AuthCard lang={lang} brand={t.header.brand} languageLabel={t.header.language} title={t.account.activateTitle} subtitle={t.account.activateSubtitle}>
      <AccountForm lang={lang} mode="activate" t={t.account} />
    </AuthCard>
  );
}
