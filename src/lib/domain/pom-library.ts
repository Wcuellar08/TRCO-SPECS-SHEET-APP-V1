/**
 * Puntos de medida sugeridos por tipo de prenda (para empezar una plantilla rápido).
 * Son los puntos más usados en la industria; TRCO puede editarlos, quitarlos o agregar más.
 * Tolerancias en mm (10 = ±1 cm).
 */
import type { MeasurementPoint } from "./points";
import type { GarmentCategory } from "./sizes";

type Suggestion = [code: string, es: string, en: string, howTo: string, toleranceMm: number];

const TOP: Suggestion[] = [
  ["A", "Largo total (desde hombro alto)", "Body length from HPS", "Desde el punto más alto del hombro, junto al cuello, hasta el bajo.", 10],
  ["B", "Ancho de pecho (2.5 cm bajo sisa)", "Chest width 1\" below armhole", "De lado a lado, 2.5 cm debajo de la sisa, prenda extendida.", 10],
  ["C", "Ancho de bajo", "Bottom width", "De lado a lado en el bajo, prenda extendida.", 10],
  ["D", "Ancho de hombros", "Shoulder width", "De costura de hombro a costura de hombro.", 5],
  ["E", "Largo de manga", "Sleeve length", "Desde la costura del hombro hasta el final de la manga.", 5],
  ["F", "Sisa (recta)", "Armhole straight", "Desde el hombro hasta la axila, en línea recta.", 5],
  ["G", "Ancho de bíceps", "Bicep width", "2.5 cm debajo de la sisa, de lado a lado de la manga.", 5],
  ["H", "Boca de manga", "Sleeve opening", "Ancho del final de la manga, extendida.", 5],
  ["I", "Ancho de cuello", "Neck width", "De costura a costura del cuello.", 5],
  ["J", "Caída de cuello delantero", "Front neck drop", "Desde la línea del hombro alto hasta la costura del cuello al frente.", 5],
  ["K", "Caída de cuello trasero", "Back neck drop", "Desde la línea del hombro alto hasta la costura del cuello atrás.", 3],
  ["L", "Alto de cuello (rib)", "Neck rib height", "Alto del rib o vivo del cuello.", 2],
];

const HOODIE_EXTRA: Suggestion[] = [
  ["M", "Alto de gorro", "Hood height", "Desde la costura del cuello hasta la parte más alta del gorro.", 10],
  ["N", "Ancho de gorro", "Hood width", "De lado a lado del gorro, extendido.", 10],
  ["O", "Alto de puño", "Cuff height", "Alto del rib del puño.", 3],
  ["P", "Alto de pretina", "Waistband height", "Alto del rib del bajo.", 3],
  ["Q", "Ancho de bolsa canguro", "Kangaroo pocket width", "De lado a lado de la bolsa.", 5],
];

const BOTTOM: Suggestion[] = [
  ["A", "Cintura (relajada)", "Waist relaxed", "De lado a lado de la pretina, sin estirar.", 10],
  ["B", "Cadera", "Hip", "De lado a lado, a la altura de la cadera.", 10],
  ["C", "Tiro delantero", "Front rise", "Desde la entrepierna hasta la parte alta de la pretina al frente.", 5],
  ["D", "Tiro trasero", "Back rise", "Desde la entrepierna hasta la parte alta de la pretina atrás.", 5],
  ["E", "Entrepierna", "Inseam", "Desde la entrepierna hasta el bajo.", 10],
  ["F", "Largo exterior", "Outseam", "Desde la pretina hasta el bajo, por el costado.", 10],
  ["G", "Muslo (2.5 cm bajo entrepierna)", "Thigh 1\" below crotch", "De lado a lado de la pierna.", 5],
  ["H", "Rodilla", "Knee", "De lado a lado, a la altura de la rodilla.", 5],
  ["I", "Boca de pierna", "Leg opening", "Ancho del bajo de la pierna.", 5],
  ["J", "Alto de pretina", "Waistband height", "Alto de la pretina.", 3],
];

const CAP: Suggestion[] = [
  ["A", "Circunferencia", "Circumference", "Contorno interior de la gorra.", 5],
  ["B", "Alto de corona", "Crown height", "Desde la visera hasta el botón superior.", 5],
  ["C", "Largo de visera", "Visor length", "Desde la costura hasta la punta de la visera.", 3],
  ["D", "Ancho de visera", "Visor width", "De lado a lado de la visera.", 3],
];

const BY_CATEGORY: Record<GarmentCategory, Suggestion[]> = {
  tshirt: TOP,
  long_sleeve: TOP,
  tank_top: TOP.filter(([c]) => !["E", "G", "H"].includes(c)),
  polo: TOP,
  shirt: TOP,
  hoodie: [...TOP, ...HOODIE_EXTRA],
  crewneck: [...TOP, ...HOODIE_EXTRA.filter(([c]) => c === "O" || c === "P")],
  jacket: TOP,
  joggers: BOTTOM,
  shorts: BOTTOM.filter(([c]) => c !== "H"),
  pants: BOTTOM,
  jeans: BOTTOM,
  cap: CAP,
  accessory: [],
  other: [],
};

export function suggestedPoints(category: GarmentCategory): MeasurementPoint[] {
  return BY_CATEGORY[category].map(([code, name, nameEn, howTo, toleranceMm]) => ({
    code, name, nameEn, howTo, toleranceMm, values: {},
  }));
}
