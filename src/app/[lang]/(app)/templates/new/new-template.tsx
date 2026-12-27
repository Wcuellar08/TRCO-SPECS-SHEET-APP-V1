"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { getFirebaseClient } from "@/lib/firebase/client";
import { createTemplate, watchTemplate, type Template } from "@/lib/templates";

import { TemplateForm } from "../template-form";
import type { TemplateTexts } from "../shared";

/** Nueva plantilla. Con ?from=ID se copia una plantilla existente ("Duplicar"). */
export function NewTemplate({ lang, t }: { lang: Locale; t: TemplateTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const from = useSearchParams().get("from") ?? "";
  const [source, setSource] = useState<Template | null | undefined>(from ? undefined : null);
  const allowed = auth.status === "ready" && can(auth.profile.role, "templates.write");

  useEffect(() => {
    if (auth.status === "ready" && !allowed) router.replace(`/${lang}/no-access/`);
  }, [auth.status, allowed, lang, router]);
  useEffect(() => {
    if (!allowed || !from) return;
    return watchTemplate(getFirebaseClient().db, from, setSource, () => setSource(null));
  }, [allowed, from]);

  if (auth.status !== "ready" || !allowed) return null;
  if (source === undefined) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  const actor = { uid: auth.user.uid, username: auth.profile.username };
  const tt = t.templates;

  return (
    <div className="grid gap-6">
      <Link href={`/${lang}/templates/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> {tt.back}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{tt.new}</h1>
      <TemplateForm
        lang={lang} t={t} submitLabel={tt.create}
        initial={source ? { ...source, id: undefined, name: tt.copyOf.replace("{name}", source.name) } : undefined}
        onSubmit={async (input) => {
          const id = await createTemplate(getFirebaseClient().db, actor, input);
          router.replace(`/${lang}/templates/view/?id=${encodeURIComponent(id)}`);
        }}
        onCancel={() => router.push(`/${lang}/templates/`)}
      />
    </div>
  );
}
