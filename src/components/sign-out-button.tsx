"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";

export function SignOutButton({ lang, label }: { lang: Locale; label: string }) {
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => null);
    // Recarga completa a propósito: borra de la memoria del navegador las páginas privadas ya vistas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${lang}/login`);
  }

  return (
    <Button variant="ghost" size="sm" onClick={signOut} disabled={pending}>
      <LogOut />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
