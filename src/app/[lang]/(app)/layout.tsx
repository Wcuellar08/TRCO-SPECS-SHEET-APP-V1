import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

/**
 * Layout de las páginas privadas. Sin sesión válida y rol activo no se muestra
 * ningún contenido; además, las Security Rules impiden leer datos sin permiso.
 */
export default async function AppLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  const { header, nav, roles, access, footer } = t;

  return (
    <AppShell lang={lang} t={{ header, nav, roles, access, footer }}>
      {children}
    </AppShell>
  );
}
