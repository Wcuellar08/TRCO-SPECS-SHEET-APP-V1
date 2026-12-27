import type { Dictionary } from "@/i18n/get-dictionary";
import type { SpecStatus } from "@/lib/domain/spec-sheet";

export type SpecTexts = Pick<Dictionary, "specs" | "points" | "garments" | "artworks" | "templates">;
export { toErrorCode } from "../garments/shared";
export { formatWhen } from "../templates/shared";

export const STATUS_BADGE: Record<SpecStatus, "outline" | "secondary" | "default"> = {
  draft: "outline",
  in_review: "secondary",
  approved: "default",
};

export function pickTexts(t: Dictionary): SpecTexts {
  return { specs: t.specs, points: t.points, garments: t.garments, artworks: t.artworks, templates: t.templates };
}
