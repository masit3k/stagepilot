import type {
  StageplanBlock,
  StageplanBlockSlot,
  StageplanLayout,
} from "../../../../../../src/domain/model/types";
import type { StageplanPrintBox } from "../../../../../../src/domain/pipeline/pdf/buildPdfStageplanPrintModel";
import type {
  BoxSizeM,
  BoxSizesBySlot,
} from "../../../../../../src/domain/stageplan/layout/blockOps";
import type { PrintRect } from "../../../../../../src/domain/stageplan/print/printCollisions";
import {
  type PrintFootprintMm,
  computePrintFootprintMm,
} from "../../../../../../src/domain/stageplan/print/printFootprint";
import {
  type PrintLayoutProblems,
  findPrintLayoutProblems,
  toPrintRect,
} from "../../../../../../src/domain/stageplan/print/printLayout";
import type { StageplanPrintGeometry } from "../../../../../../src/domain/stageplan/print/printMetrics";
import {
  type PrintScale,
  resolvePrintScale,
} from "../../../../../../src/domain/stageplan/print/printScale";

export type BlockPrint = {
  readonly box: StageplanPrintBox;
  /** Rozměr tištěného boxu v metrech — karta se kreslí v něm (R3). */
  readonly footprint: BoxSizeM;
  /** Tatáž stopa v milimetrech — vstup pro `toPrintRect`. */
  readonly footprintMm: PrintFootprintMm;
};

/**
 * Co se o bloku dá říct z tiskového modelu. Jediné místo, které tiskovou stopu
 * v editoru počítá — plocha i panel čtou odsud, aby si nemohly odpovídat jinak.
 *
 * Celý box se nepřenáší po IPC jako rozměr, ale jako text; stopu z něj počítá
 * `computePrintFootprintMm`, tedy tatáž funkce, jakou používá renderer (R4).
 */
export function resolveBlockPrint(args: {
  readonly block: StageplanBlock;
  readonly geometry: StageplanPrintGeometry | null;
  readonly scale: PrintScale | null;
}): BlockPrint | null {
  const { block, geometry, scale } = args;
  if (!geometry || !scale) return null;
  const box = geometry.blocks.find((entry) => entry.slot === block.slot);
  if (!box) return null;

  const footprint = computePrintFootprintMm({
    box,
    typography: geometry.typography,
  });

  return {
    box,
    footprintMm: footprint,
    footprint: {
      widthM: scale.toM(footprint.widthMm),
      depthM: scale.toM(footprint.heightMm),
    },
  };
}

export type EditorPrintState = {
  readonly scale: PrintScale | null;
  /** Rozměr tištěného boxu podle slotu; blok bez tiskového boxu tu chybí. */
  readonly boxes: BoxSizesBySlot;
  /** Kolize a přesahy tištěných boxů; bez tiskové geometrie prázdné. */
  readonly problems: PrintLayoutProblems;
};

const NO_PROBLEMS: PrintLayoutProblems = { collisions: [], overhangs: [] };

/**
 * Měřítko, rozměry boxů a problémy pro dané rozvržení. Rozměr boxu v metrech
 * závisí na pódiu, takže volající předává rozvržení s pódiem, pro které se
 * počítá. Rozvržení se jen čte — nic se samo nepřesouvá.
 */
export function resolveEditorPrintState(args: {
  readonly layout: StageplanLayout;
  readonly geometry: StageplanPrintGeometry | null;
}): EditorPrintState {
  const { layout, geometry } = args;
  const scale = geometry
    ? resolvePrintScale({ stage: layout.stage, area: geometry.area })
    : null;
  const boxes: Partial<Record<StageplanBlockSlot, BoxSizeM>> = {};
  const rects: PrintRect[] = [];
  for (const block of layout.blocks) {
    const print = resolveBlockPrint({ block, geometry, scale });
    if (!print || !scale) continue;
    boxes[block.slot] = print.footprint;
    rects.push(toPrintRect({ block, footprint: print.footprintMm, scale }));
  }
  const problems = scale
    ? findPrintLayoutProblems({ rects, scale })
    : NO_PROBLEMS;
  return { scale, boxes, problems };
}
