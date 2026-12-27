import type { Dictionary } from "@/i18n/get-dictionary";

export type ArtworkTexts = Dictionary["artworks"];
export { toErrorCode } from "../garments/shared";

export function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(bytes < 1024 * 1024 ? 2 : 1);
}
