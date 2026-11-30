import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { StageplanBlock } from "../../../../../../src/domain/model/types";
import { createStageScale } from "../../../../../../src/domain/stageplan/layout/scale";
import { StageBlock } from "./StageBlock";
import type { BlockPrint } from "./blockPrint";

/** 100 px na metr — čísla v markupu jdou přečíst z hlavy. */
const SCALE = createStageScale(
  { widthM: 12, depthM: 8 },
  { widthPx: 1200, heightPx: 800 },
);

const BLOCK: StageplanBlock = {
  slot: "drums",
  centerXM: 6,
  centerYM: 4,
  widthM: 2.8,
  depthM: 1.6,
  rotationDeg: 0,
};

const PRINT: BlockPrint = {
  box: {
    slot: "drums",
    instrument: "Drums",
    header: "DRUMS",
    hasBandLeaderLine: false,
    inputBullets: ["Kick (1)"],
    monitorBullets: [],
    extraBullets: [],
    hasPowerBadge: false,
    powerBadgeText: "",
  },
  footprint: { widthM: 2, depthM: 1 },
  footprintMm: { widthMm: 26, heightMm: 13 },
};

function render(overrides: Partial<Parameters<typeof StageBlock>[0]> = {}) {
  return renderToStaticMarkup(
    <StageBlock
      block={BLOCK}
      scale={SCALE}
      isSelected
      print={PRINT}
      fontPx={11}
      hasProblem={false}
      onSelect={vi.fn()}
      onStartMove={vi.fn()}
      onStartRotate={vi.fn()}
      {...overrides}
    />,
  );
}

describe("StageBlock", () => {
  it("draws no zone outline and no resize handles, but keeps rotation", () => {
    const html = render();
    expect(html).not.toContain("stage-block__zone");
    expect(html).not.toContain("stage-block__handle");
    expect(html).not.toContain("Resize");
    expect(html).toContain('aria-label="Rotate block"');
    expect(html).toContain("--card-w:200px");
  });

  it("marks a block with a problem", () => {
    expect(render({ hasProblem: true })).toContain("stage-block--problem");
    expect(render({ hasProblem: false })).not.toContain("stage-block--problem");
  });

  it("draws a header-only card while the print box is missing", () => {
    const html = render({ print: null });
    expect(html).toContain("DRUMS");
    expect(html).not.toContain("--card-w");
    expect(html).not.toContain("--card-h");
    // Zóna 2,8 m by při 100 px/m dala 280 px — nesmí se objevit nikde.
    expect(html).not.toContain("280px");
    expect(html).not.toContain("stage-block__body");
  });
});
