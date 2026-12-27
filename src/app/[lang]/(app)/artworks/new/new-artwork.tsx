"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import type { Locale } from "@/i18n/config";
import { createArtwork } from "@/lib/artworks";
import { can } from "@/lib/auth/permissions";
import { AppError } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";

import { ArtworkForm } from "../artwork-form";
import type { ArtworkTexts } from "../shared";

export function NewArtwork({ lang, t }: { lang: Locale; t: ArtworkTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const allowed = auth.status === "ready" && can(auth.profile.role, "artworks.write");

  useEffect(() => {
    if (auth.status === "ready" && !allowed) router.replace(`/${lang}/no-access/`);
  }, [auth.status, allowed, lang, router]);

  if (auth.status !== "ready" || !allowed) return null;
  const actor = { uid: auth.user.uid, username: auth.profile.username };

  return (
    <div className="grid gap-6">
      <Link href={`/${lang}/artworks/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> {t.back}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{t.new}</h1>
      <ArtworkForm
        lang={lang}
        t={t}
        progress={progress}
        onSubmit={async (input, file) => {
          if (!file) throw new AppError("PNG_INVALID");
          try {
            const code = await createArtwork(getFirebaseClient().db, actor, input, file, (done, total) => setProgress({ done, total }));
            router.replace(`/${lang}/artworks/view/?code=${encodeURIComponent(code)}`);
          } finally {
            setProgress(null);
          }
        }}
        onCancel={() => router.push(`/${lang}/artworks/`)}
      />
    </div>
  );
}
