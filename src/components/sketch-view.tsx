"use client";

/* eslint-disable @next/next/no-img-element -- dibujo guardado como bytes en Firestore */
/** Dibujo técnico con notas numeradas encima. Si `onPick` existe, tocar el dibujo agrega una nota. */
import { ImageOff, LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { Callout } from "@/lib/domain/spec-sheet";
import { getFirebaseClient } from "@/lib/firebase/client";
import { imageObjectUrl } from "@/lib/images";
import { loadSketch, type Sketch } from "@/lib/specs";

export function useSketch(id: string) {
  const [state, setState] = useState<{ id: string; sketch: Sketch | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    loadSketch(getFirebaseClient().db, id)
      .then((s) => alive && setState({ id, sketch: s }))
      .catch(() => alive && setState({ id, sketch: null }));
    return () => { alive = false; };
  }, [id]);
  if (!id) return { loading: false, sketch: null };
  return { loading: state?.id !== id, sketch: state?.id === id ? state.sketch : null };
}

export function SketchView({
  sketchId, callouts, numberOf, onPick, emptyText, className = "",
}: {
  sketchId: string;
  callouts: Callout[];
  /** Número que se muestra para cada nota (numeración común a frente y espalda). */
  numberOf: (c: Callout) => number;
  onPick?: (x: number, y: number) => void;
  emptyText: string;
  className?: string;
}) {
  const { loading, sketch } = useSketch(sketchId);
  const url = useMemo(() => (sketch ? imageObjectUrl(sketch.image, sketch.contentType) : null), [sketch]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  if (loading) return <div className={`flex aspect-square items-center justify-center ${className}`}><LoaderCircle className="text-muted-foreground size-6 animate-spin" /></div>;
  if (!url || !sketch) {
    return (
      <div className={`text-muted-foreground flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm ${className}`}>
        <ImageOff className="size-6" aria-hidden /> {emptyText}
      </div>
    );
  }
  return (
    <div
      className={`relative select-none ${onPick ? "cursor-crosshair" : ""} ${className}`}
      data-testid="sketch-canvas"
      onClick={(e) => {
        if (!onPick) return;
        const r = e.currentTarget.getBoundingClientRect();
        onPick(Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000));
      }}
    >
      <img src={url} alt="" className="block h-auto w-full" draggable={false} />
      {callouts.map((c) => (
        <span
          key={c.id}
          className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-red-600 text-[11px] font-semibold text-white shadow ring-2 ring-white print:size-5 print:text-[9px]"
          style={{ left: `${c.x / 10}%`, top: `${c.y / 10}%` }}
          title={c.text}
        >
          {numberOf(c)}
        </span>
      ))}
    </div>
  );
}
