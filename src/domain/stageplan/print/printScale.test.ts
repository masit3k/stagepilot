import { describe, expect, it } from "vitest";
import { resolvePrintScale } from "./printScale.js";

/** Skutečná tisková plocha strany 2 po F7 (hlavička s kontaktem, bez vysvětlivky). */
const AREA = { widthMm: 162.5375, heightMm: 197.1382 };

describe("resolvePrintScale", () => {
  it("uses the nominal area with the tolerance when no stage is entered", () => {
    const scale = resolvePrintScale({ stage: null, area: AREA });

    // Nominál 12 × 8 m plus 2 × 20 cm tolerance:
    // šířka 162,5375 / 12,4 = 13,1079; výška 197,1382 / 8,4 = 23,4688 → váže šířka.
    expect(scale.mmPerM).toBeCloseTo(13.1079, 3);
    expect(scale.planWidthMm).toBeCloseTo(157.294, 2);
  });

  it("uses the entered stage instead of the nominal area", () => {
    const scale = resolvePrintScale({
      stage: { widthM: 10, depthM: 6 },
      area: AREA,
    });

    // 162,5375 / 10,4 = 15,6286; 197,1382 / 6,4 = 30,8028 → váže šířka.
    expect(scale.mmPerM).toBeCloseTo(15.6286, 3);
    expect(scale.planWidthMm).toBeCloseTo(156.286, 2);
  });

  it("binds on height for a deep stage", () => {
    const scale = resolvePrintScale({
      stage: { widthM: 8, depthM: 14 },
      area: AREA,
    });

    // 162,5375 / 8,4 = 19,3497; 197,1382 / 14,4 = 13,6902 → váže výška.
    expect(scale.mmPerM).toBeCloseTo(13.6902, 3);
  });

  it("round-trips metres through millimetres", () => {
    const scale = resolvePrintScale({
      stage: { widthM: 11, depthM: 7 },
      area: AREA,
    });

    expect(scale.toM(scale.toMm(3.75))).toBeCloseTo(3.75, 6);
  });
});
