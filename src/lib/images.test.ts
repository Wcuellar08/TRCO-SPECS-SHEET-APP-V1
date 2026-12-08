import { describe, expect, it } from "vitest";

import { fitWithin } from "./images";

describe("fitWithin", () => {
  it("reduce manteniendo la proporción", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 3000, 1600)).toEqual({ width: 533, height: 1600 });
  });
  it("no agranda fotos pequeñas", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});
