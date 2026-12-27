"use client";

/* eslint-disable @next/next/no-img-element -- PNG guardado como bytes en Firestore (sin URL pública) */
import { useEffect, useMemo } from "react";

import { pngObjectUrl } from "@/lib/png";

/** Fondo de cuadritos para que se note la transparencia del PNG. */
export const CHECKERBOARD: React.CSSProperties = {
  backgroundImage: "conic-gradient(#e5e5e5 25%, #fafafa 0 50%, #e5e5e5 0 75%, #fafafa 0)",
  backgroundSize: "16px 16px",
};

export function PngImage({ bytes, alt, className }: { bytes: Uint8Array; alt: string; className?: string }) {
  const url = useMemo(() => pngObjectUrl(bytes), [bytes]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img src={url} alt={alt} className={className} />;
}
