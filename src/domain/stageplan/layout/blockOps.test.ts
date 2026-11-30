import { describe, expect, it } from "vitest";
import type { StageplanBlock, StageplanStageSize } from "../../model/types.js";
import {
  type BoxSizeM,
  clampToArea,
  moveBlockTo,
  nudgeBlockBy,
  rotateBlockBy,
  rotateBlockTo,
  rotatedHalfExtents,
} from "./blockOps.js";

const AREA: StageplanStageSize = { widthM: 12, depthM: 8 };

/** Zóna 1 × 1 m je schválně jiná než box — kdyby kód četl zónu, testy padnou. */
const BLOCK: StageplanBlock = {
  slot: "drums",
  centerXM: 6,
  centerYM: 4,
  widthM: 1,
  depthM: 1,
  rotationDeg: 0,
};

const BOX: BoxSizeM = { widthM: 2.8, depthM: 1.6 };

describe("rotatedHalfExtents", () => {
  it("returns half the box when it is not rotated", () => {
    expect(rotatedHalfExtents(BOX, 0)).toEqual({ halfXM: 1.4, halfYM: 0.8 });
  });

  it("swaps the axes at 90 degrees", () => {
    const extents = rotatedHalfExtents(BOX, 90);
    expect(extents.halfXM).toBeCloseTo(0.8, 6);
    expect(extents.halfYM).toBeCloseTo(1.4, 6);
  });
});

describe("moveBlockTo", () => {
  it("snaps to ten centimetres", () => {
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: 3.34, centerYM: 2.46 },
      { area: AREA, snap: true, box: BOX },
    );
    expect(moved).toMatchObject({ centerXM: 3.3, centerYM: 2.5 });
  });

  it("keeps millimetre precision with snap off", () => {
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: 3.3412, centerYM: 2.4567 },
      { area: AREA, snap: false, box: BOX },
    );
    expect(moved).toMatchObject({ centerXM: 3.341, centerYM: 2.457 });
  });

  it("keeps the whole box on the stage, with no overhang", () => {
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: -50, centerYM: -50 },
      { area: AREA, snap: false, box: BOX },
    );
    expect(moved.centerXM).toBe(1.4);
    expect(moved.centerYM).toBe(0.8);
  });

  it("clamps against the downstage and right edges too", () => {
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: 99, centerYM: 99 },
      { area: AREA, snap: false, box: BOX },
    );
    expect(moved.centerXM).toBe(10.6);
    expect(moved.centerYM).toBe(7.2);
  });

  it("centres a box larger than the stage on that axis only", () => {
    const narrow: StageplanStageSize = { widthM: 2, depthM: 8 };
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: 0, centerYM: -50 },
      { area: narrow, snap: false, box: BOX },
    );
    expect(moved.centerXM).toBe(1);
    expect(moved.centerYM).toBe(0.8);
  });

  it("keeps only the centre on the stage while the box size is unknown", () => {
    const moved = moveBlockTo(
      BLOCK,
      { centerXM: -50, centerYM: 99 },
      { area: AREA, snap: false, box: null },
    );
    expect(moved).toMatchObject({ centerXM: 0, centerYM: 8 });
  });

  it("rounds the bounds inward so the box never pokes past the edge", () => {
    const box = { widthM: 2.0009, depthM: 1 };
    const options = { area: AREA, snap: false, box };
    expect(
      moveBlockTo(BLOCK, { centerXM: -50, centerYM: 4 }, options).centerXM,
    ).toBe(1.001);
    expect(
      moveBlockTo(BLOCK, { centerXM: 99, centerYM: 4 }, options).centerXM,
    ).toBe(10.999);
  });

  it("keeps the corners of a 45° box on the stage", () => {
    // Opsaný obdélník boxu 2 × 1 m otočeného o 45°: (2 + 1) · cos 45° / 2 = 1,0607 m.
    const moved = moveBlockTo(
      { ...BLOCK, rotationDeg: 45 },
      { centerXM: -50, centerYM: -50 },
      { area: AREA, snap: false, box: { widthM: 2, depthM: 1 } },
    );
    expect(moved).toMatchObject({ centerXM: 1.061, centerYM: 1.061 });
  });

  it("leaves the rotation untouched", () => {
    const rotated = { ...BLOCK, rotationDeg: 30 };
    expect(
      moveBlockTo(
        rotated,
        { centerXM: 5, centerYM: 5 },
        { area: AREA, snap: true, box: BOX },
      ).rotationDeg,
    ).toBe(30);
  });
});

describe("nudgeBlockBy", () => {
  it("moves by the exact step without snapping to the grid", () => {
    const start = { ...BLOCK, centerXM: 6.05 };
    expect(
      nudgeBlockBy(start, { xM: 0.1, yM: 0 }, { area: AREA, box: BOX })
        .centerXM,
    ).toBe(6.15);
  });

  it("clamps like a drag does", () => {
    const start = { ...BLOCK, centerXM: 1.6 };
    expect(
      nudgeBlockBy(start, { xM: -1, yM: 0 }, { area: AREA, box: BOX }).centerXM,
    ).toBe(1.4);
  });
});

describe("rotateBlockTo", () => {
  it("snaps to fifteen degrees", () => {
    expect(
      rotateBlockTo(BLOCK, 37, { area: AREA, snap: true, box: BOX })
        .rotationDeg,
    ).toBe(30);
  });

  it("keeps single degrees with snap off", () => {
    expect(
      rotateBlockTo(BLOCK, 37.4, { area: AREA, snap: false, box: BOX })
        .rotationDeg,
    ).toBe(37);
  });

  it("normalizes into 0-359", () => {
    expect(
      rotateBlockTo(BLOCK, -15, { area: AREA, snap: true, box: BOX })
        .rotationDeg,
    ).toBe(345);
    expect(
      rotateBlockTo(BLOCK, 360, { area: AREA, snap: true, box: BOX })
        .rotationDeg,
    ).toBe(0);
  });

  it("pulls a block back onto the area when rotation grows its box", () => {
    // Otočením o 90° se hloubka boxu 1,6 m vymění za šířku 2,8 m, takže blok
    // opřený o upstage hranu musí popojet dopředu: 0,9 m → 1,4 m.
    const upstage = { ...BLOCK, centerYM: 0.9 };
    const rotated = rotateBlockTo(upstage, 90, {
      area: AREA,
      snap: true,
      box: BOX,
    });
    expect(rotated.centerYM).toBe(1.4);
  });
});

describe("rotateBlockBy", () => {
  it("adds the delta and re-snaps", () => {
    expect(
      rotateBlockBy({ ...BLOCK, rotationDeg: 30 }, 15, {
        area: AREA,
        snap: true,
        box: BOX,
      }).rotationDeg,
    ).toBe(45);
    // Blok mimo mřížku se snapem srovná: 7 − 15 = −8, nejbližší násobek je −15.
    expect(
      rotateBlockBy({ ...BLOCK, rotationDeg: 7 }, -15, {
        area: AREA,
        snap: true,
        box: BOX,
      }).rotationDeg,
    ).toBe(345);
  });
});

describe("clampToArea", () => {
  it("leaves a block that already fits alone", () => {
    expect(clampToArea(BLOCK, AREA, BOX)).toEqual(BLOCK);
  });
});
