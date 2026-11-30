import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { StageplanBlock } from "../../../../../../src/domain/model/types";
import type { PrintLayoutProblems } from "../../../../../../src/domain/stageplan/print/printLayout";
import { BlockInspector } from "./BlockInspector";
import type { BlockPrint } from "./blockPrint";

const GUITAR: StageplanBlock = {
  slot: "guitar",
  centerXM: 2.6,
  centerYM: 5.5,
  widthM: 2.7,
  depthM: 1.4,
  rotationDeg: 0,
};

const PRINT: BlockPrint = {
  box: {
    slot: "guitar",
    instrument: "Guitar",
    header: "GUITAR",
    hasBandLeaderLine: false,
    inputBullets: [],
    monitorBullets: [],
    extraBullets: [],
    hasPowerBadge: false,
    powerBadgeText: "",
  },
  footprint: { widthM: 1.9, depthM: 1.2 },
  footprintMm: { widthMm: 25, heightMm: 16 },
};

const NO_PROBLEMS: PrintLayoutProblems = { collisions: [], overhangs: [] };

function render(problems: PrintLayoutProblems = NO_PROBLEMS) {
  return renderToStaticMarkup(
    <BlockInspector
      blocks={[GUITAR]}
      selectedSlot="guitar"
      selectedPrint={PRINT}
      problems={problems}
      onSelect={vi.fn()}
      onRotateBy={vi.fn()}
      onReset={vi.fn()}
    />,
  );
}

describe("BlockInspector", () => {
  it("shows the printed box size and no zone", () => {
    const html = render();
    expect(html).toContain("1.9 m × 1.2 m");
    expect(html).not.toContain("ZONE");
    expect(html).not.toContain("2.7 m");
  });

  it("explains the problem of the selected block", () => {
    expect(
      render({ collisions: [["guitar", "bass"]], overhangs: [] }),
    ).toContain("Overlaps BASS. Export will fail until they are moved apart.");
  });
});
