"use client";

/* eslint-disable @next/next/no-img-element -- fotos guardadas como bytes en Firestore (sin URL pública) */
import { useEffect, useMemo } from "react";

import { bytesToObjectUrl } from "@/lib/images";

export function BytesImage({ bytes, alt, className }: { bytes: Uint8Array; alt: string; className?: string }) {
  const url = useMemo(() => bytesToObjectUrl(bytes), [bytes]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img src={url} alt={alt} className={className} />;
}

/** Enlace que abre la foto completa en otra pestaña. */
export function BytesImageLink({ bytes, children, className }: { bytes: Uint8Array; children: React.ReactNode; className?: string }) {
  const url = useMemo(() => bytesToObjectUrl(bytes), [bytes]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <a href={url} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}
