"use client";

import { signOut } from "firebase/auth";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { getFirebaseClient } from "@/lib/firebase/client";

export function SignOutButton({ lang, label, showLabel = false }: { lang: Locale; label: string; showLabel?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    await signOut(getFirebaseClient().auth).catch(() => null);
    router.replace(`/${lang}/login/`);
  }

  return (
    <Button variant="ghost" size="sm" onClick={onClick} disabled={pending} aria-label={label}>
      <LogOut />
      <span className={showLabel ? "" : "hidden sm:inline"}>{label}</span>
    </Button>
  );
}
