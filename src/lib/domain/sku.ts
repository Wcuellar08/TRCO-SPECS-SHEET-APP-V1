/**
 * SKU de variante sugerido a partir del código de la prenda y el nombre del color.
 * Ej.: ("HD-001", "Negro Ónix") -> "HD-001-NEGRO-ONIX". Máximo 30 caracteres.
 */
export function suggestSku(garmentCode: string, colorName: string): string {
  const color = colorName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!color) return garmentCode;
  return `${garmentCode}-${color}`.slice(0, 30).replace(/-+$/, "");
}
