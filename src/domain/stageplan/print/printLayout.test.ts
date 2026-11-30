import { describe, expect, it } from "vitest";
import type { StageplanBlock } from "../../model/types.js";
import type { PrintRect } from "./printCollisions.js";
import { findPrintLayoutProblems, toPrintRect } from "./printLayout.js";

const PLAN = { planWidthMm: 100, planHeightMm: 80 };

function rect(overrides: Partial<PrintRect> = {}): PrintRect {
  return {
    slot: "drums",
    centerXMm: 50,
    centerYMm: 40,
    widthMm: 20,
    heightMm: 10,
    rotationDeg: 0,
    ...overrides,
  };
}

describe("toPrintRect", () => {
  it("builds the rectangle from the box centre, the box footprint and the rotation", () => {
    // Zóna 9 × 9 m je tu schválně: do obdélníku nesmí vstoupit.
    const block: StageplanBlock = {
      slot: "bass",
      centerXM: 2,
      centerYM: 3,
      widthM: 9,
      depthM: 9,
      rotationDeg: 30,
    };

    expect(
      toPrintRect({
        block,
        footprint: { widthMm: 40, heightMm: 25 },
        scale: { toMm: (meters: number) => meters * 10 },
      }),
    ).toEqual({
      slot: "bass",
      centerXMm: 20,
      centerYMm: 30,
      widthMm: 40,
      heightMm: 25,
      rotationDeg: 30,
    });
  });
});

describe("findPrintLayoutProblems", () => {
  it("reports every overlapping pair", () => {
    const problems = findPrintLayoutProblems({
      rects: [
        rect({ slot: "drums", centerXMm: 20, centerYMm: 20 }),
        rect({ slot: "bass", centerXMm: 25, centerYMm: 22 }),
        rect({ slot: "keys", centerXMm: 80, centerYMm: 60 }),
      ],
      scale: PLAN,
    });

    expect(problems.collisions).toEqual([["drums", "bass"]]);
  });

  it("does not flag a box that only touches the stage edge", () => {
    const problems = findPrintLayoutProblems({
      rects: [
        rect({ slot: "drums", centerXMm: 10, centerYMm: 5 }),
        rect({ slot: "bass", centerXMm: 90, centerYMm: 75 }),
      ],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual([]);
  });

  it("flags a box a tenth of a millimetre past the edge", () => {
    const problems = findPrintLayoutProblems({
      rects: [rect({ slot: "drums", centerXMm: 9.9 })],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual(["drums"]);
  });

  it("uses the rotated outline, not the unrotated box", () => {
    // Neotočený box 20 × 10 mm se středem 6 mm od horní hrany se vejde;
    // otočený o 90° sahá 4 mm za ni.
    const problems = findPrintLayoutProblems({
      rects: [rect({ slot: "keys", centerYMm: 6, rotationDeg: 90 })],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual(["keys"]);
  });
});
