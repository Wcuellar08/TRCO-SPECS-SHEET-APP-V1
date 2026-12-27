import { describe, expect, it } from "vitest";

import { joinBytes, readPngSize, splitBytes } from "./png";

/** Encabezado PNG mínimo con el tamaño indicado. */
function header(width: number, height: number) {
  const b = new Uint8Array(33);
  b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  const v = new DataView(b.buffer);
  v.setUint32(16, width);
  v.setUint32(20, height);
  return b;
}

describe("PNG", () => {
  it("lee el tamaño del encabezado", () => {
    expect(readPngSize(header(3000, 2400))).toEqual({ width: 3000, height: 2400 });
  });
  it("rechaza archivos que no son PNG", () => {
    expect(readPngSize(new Uint8Array([255, 216, 255, 224, ...new Array(30).fill(0)]))).toBeNull(); // JPEG
    expect(readPngSize(new Uint8Array(5))).toBeNull();
  });
  it("parte y vuelve a unir el archivo sin cambiar un solo byte", () => {
    const data = Uint8Array.from({ length: 2_500_000 }, (_, i) => (i * 7) % 256);
    const parts = splitBytes(data);
    expect(parts.length).toBe(3);
    expect(parts.every((p) => p.length <= 900 * 1024)).toBe(true);
    expect(joinBytes(parts)).toEqual(data);
  });
});
