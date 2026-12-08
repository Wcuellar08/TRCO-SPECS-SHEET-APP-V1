import type { Dictionary } from "@/i18n/get-dictionary";
import { AppError, type ErrorCode } from "@/lib/errors";

export type GarmentTexts = Dictionary["garments"];

export function toErrorCode(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  const code = (error as { code?: string }).code;
  if (code === "permission-denied") return "FORBIDDEN";
  if (code === "unavailable") return "NETWORK";
  return "UNKNOWN";
}

/** "S – XL" o "28 – 36" o "OS". */
export function sizeRange(sizes: string[]): string {
  if (sizes.length === 0) return "";
  if (sizes.length === 1) return sizes[0];
  return `${sizes[0]} – ${sizes[sizes.length - 1]}`;
}
