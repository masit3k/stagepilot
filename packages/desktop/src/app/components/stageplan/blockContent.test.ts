import { describe, expect, it } from "vitest";
import type { PrintLayoutProblems } from "../../../../../../src/domain/stageplan/print/printLayout";
import {
  describeBlockProblems,
  formatBoxSize,
  formatScale,
} from "./blockContent";

describe("formatBoxSize", () => {
  it("uses a decimal point, because the interface is English (R14)", () => {
    expect(formatBoxSize(2.8, 1.6)).toBe("2.8 m × 1.6 m");
  });
});

describe("formatScale", () => {
  it("rounds the scale to one decimal", () => {
    expect(formatScale(12.885)).toBe("12.9 mm/m");
  });
});

describe("describeBlockProblems", () => {
  it("names the block it overlaps, from either side of the pair", () => {
    const problems: PrintLayoutProblems = {
      collisions: [["drums", "bass"]],
      overhangs: [],
    };
    expect(describeBlockProblems("bass", problems)).toEqual([
      "Overlaps DRUMS. Export will fail until they are moved apart.",
    ]);
    expect(describeBlockProblems("drums", problems)).toEqual([
      "Overlaps BASS. Export will fail until they are moved apart.",
    ]);
  });

  it("explains a box past the stage edge", () => {
    expect(
      describeBlockProblems("keys", { collisions: [], overhangs: ["keys"] }),
    ).toEqual(["Reaches past the stage edge. Move it back onto the stage."]);
  });

  it("says nothing about a block without a problem", () => {
    expect(
      describeBlockProblems("guitar", {
        collisions: [["drums", "bass"]],
        overhangs: ["keys"],
      }),
    ).toEqual([]);
  });
});
