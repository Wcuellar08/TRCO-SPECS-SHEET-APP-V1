import type { Dictionary } from "@/i18n/get-dictionary";

export type TemplateTexts = Pick<Dictionary, "templates" | "points" | "garments">;
export { toErrorCode } from "../garments/shared";

export function formatWhen(date: Date | null, lang: "es" | "en") {
  return date ? date.toLocaleString(lang === "es" ? "es-GT" : "en-US", { dateStyle: "medium", timeStyle: "short" }) : "";
}
