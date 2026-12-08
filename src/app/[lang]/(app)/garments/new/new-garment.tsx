"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/auth-provider";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { getFirebaseClient } from "@/lib/firebase/client";
import { createGarment } from "@/lib/garments";

import { GarmentForm } from "../garment-form";
import type { GarmentTexts } from "../shared";

export function NewGarment({ lang, t }: { lang: Locale; t: GarmentTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const allowed = auth.status === "ready" && can(auth.profile.role, "garments.write");

  useEffect(() => {
    if (auth.status === "ready" && !allowed) router.replace(`/${lang}/no-access/`);
  }, [auth.status, allowed, lang, router]);

  if (auth.status !== "ready" || !allowed) return null;
  const actor = { uid: auth.user.uid, username: auth.profile.username };

  return (
    <div className="grid gap-6">
      <Link href={`/${lang}/garments/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> {t.back}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{t.new}</h1>
      <GarmentForm
        lang={lang}
        t={t}
        onSubmit={async (input) => {
          const code = await createGarment(getFirebaseClient().db, actor, input);
          router.replace(`/${lang}/garments/view/?code=${encodeURIComponent(code)}`);
        }}
        onCancel={() => router.push(`/${lang}/garments/`)}
      />
    </div>
  );
}
