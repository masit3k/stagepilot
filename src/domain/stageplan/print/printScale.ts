import type { StageplanStageSize } from "../../model/types.js";
import { NOMINAL_STAGE } from "../layout/defaultLayout.js";

/** Okraj papíru pro staré projekty, kde box mírně přesahuje. Editor ji nepoužívá. */
export const OVERHANG_TOLERANCE_M = 0.2;

export type PrintArea = {
  readonly widthMm: number;
  readonly heightMm: number;
};

export type PrintScale = {
  readonly mmPerM: number;
  readonly planWidthMm: number;
  readonly planHeightMm: number;
  readonly toMm: (meters: number) => number;
  readonly toM: (millimeters: number) => number;
};

/**
 * Sestaví `PrintScale` z rozměru pódia a `mmPerM` — jediné místo, které to dělá,
 * aby konstrukce nemohla rozejít mezi voláními.
 *
 * Měřítko je jedno pro obě osy. V neizotropním by se otočený box kreslil jako
 * zkosený rovnoběžník a vytištěný údaj o rotaci by lhal — a rotace je přesně to,
 * co F5b tiskne.
 */
function buildPrintScale(plan: StageplanStageSize, mmPerM: number): PrintScale {
  return {
    mmPerM,
    planWidthMm: plan.widthM * mmPerM,
    planHeightMm: plan.depthM * mmPerM,
    toMm: (meters) => meters * mmPerM,
    toM: (millimeters) => millimeters / mmPerM,
  };
}

/**
 * Největší `mmPerM`, při kterém se do plochy vejde pódium s tolerancí
 * `OVERHANG_TOLERANCE_M` na každé straně (R3). Měřítko závisí jen na pódiu a
 * ploše, nikdy na blocích.
 *
 * Tolerance zůstává jako okraj papíru pro staré projekty, kde box mírně
 * přesahuje hranu; editor nový přesah nepustí. Box větší než pódium s tolerancí
 * chytí kontrola union bboxu v rendereru a pojmenuje ho — nic se tiše nezmenší.
 */
export function resolvePrintScale(args: {
  readonly stage: StageplanStageSize | null;
  readonly area: PrintArea;
}): PrintScale {
  const { stage, area } = args;
  const plan = stage ?? NOMINAL_STAGE;
  const inflatedWidthM = plan.widthM + 2 * OVERHANG_TOLERANCE_M;
  const inflatedDepthM = plan.depthM + 2 * OVERHANG_TOLERANCE_M;

  const widthBound = area.widthMm / inflatedWidthM;
  const heightBound = area.heightMm / inflatedDepthM;

  return buildPrintScale(plan, Math.min(widthBound, heightBound));
}
