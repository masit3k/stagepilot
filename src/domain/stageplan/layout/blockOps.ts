import type {
  StageplanBlock,
  StageplanBlockSlot,
  StageplanStageSize,
} from "../../model/types.js";
import { roundDeg, roundM } from "./round.js";

export const SNAP_STEP_M = 0.1;
export const SNAP_STEP_DEG = 15;
/** Rozměr tištěného boxu v metrech v měřítku aktuálního pódia. */
export type BoxSizeM = { readonly widthM: number; readonly depthM: number };

/** Rozměry boxů podle slotu; chybějící záznam = tisková geometrie ještě nedorazila. */
export type BoxSizesBySlot = Partial<
  Readonly<Record<StageplanBlockSlot, BoxSizeM>>
>;

/** Poloosy opsaného obdélníku otočeného boxu — clamp musí počítat s rotací. */
export function rotatedHalfExtents(
  box: BoxSizeM,
  rotationDeg: number,
): {
  halfXM: number;
  halfYM: number;
} {
  const radians = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  return {
    halfXM: (box.widthM * cos + box.depthM * sin) / 2,
    halfYM: (box.widthM * sin + box.depthM * cos) / 2,
  };
}

/** Zaokrouhlení na mikrometry odstraní float šum (1,4 · 1000 = 1400,0000000000002). */
function ceilMm(valueM: number): number {
  return Math.ceil(Math.round(valueM * 1e6) / 1e3) / 1000;
}

function floorMm(valueM: number): number {
  return Math.floor(Math.round(valueM * 1e6) / 1e3) / 1000;
}

function clampAxis(value: number, halfM: number, extentM: number): number {
  const min = ceilMm(halfM);
  const max = floorMm(extentM - halfM);
  // Box větší než plocha: pinovat ho k jedné hraně by lhalo, patří na střed.
  if (min > max) return roundM(extentM / 2);
  return roundM(Math.min(Math.max(value, min), max));
}

/**
 * Drží opsaný obdélník otočeného **tištěného** boxu uvnitř pódia, bez tolerance
 * (spec R2); meze se zaokrouhlují dovnitř na milimetr. `box === null` drží jen
 * střed — zóna se jako náhrada rozměru nepoužívá.
 */
export function clampToArea(
  block: StageplanBlock,
  area: StageplanStageSize,
  box: BoxSizeM | null,
): StageplanBlock {
  const { halfXM, halfYM } = box
    ? rotatedHalfExtents(box, block.rotationDeg)
    : { halfXM: 0, halfYM: 0 };
  return {
    ...block,
    centerXM: clampAxis(block.centerXM, halfXM, area.widthM),
    centerYM: clampAxis(block.centerYM, halfYM, area.depthM),
  };
}

function snapM(value: number): number {
  return roundM(Math.round(value / SNAP_STEP_M) * SNAP_STEP_M);
}

/**
 * Pořadí je snap → clamp → zaokrouhlení. Blok opřený o hranu proto nemusí
 * ležet na mřížce; to je správně, hrana pódia má přednost před mřížkou.
 */
export function moveBlockTo(
  block: StageplanBlock,
  target: { readonly centerXM: number; readonly centerYM: number },
  options: {
    readonly area: StageplanStageSize;
    readonly snap: boolean;
    readonly box: BoxSizeM | null;
  },
): StageplanBlock {
  const next = options.snap
    ? { centerXM: snapM(target.centerXM), centerYM: snapM(target.centerYM) }
    : { centerXM: roundM(target.centerXM), centerYM: roundM(target.centerYM) };
  return clampToArea({ ...block, ...next }, options.area, options.box);
}

/** Klávesnice posouvá o přesný krok, takže se na mřížku nesnapuje. */
export function nudgeBlockBy(
  block: StageplanBlock,
  delta: { readonly xM: number; readonly yM: number },
  options: {
    readonly area: StageplanStageSize;
    readonly box: BoxSizeM | null;
  },
): StageplanBlock {
  return clampToArea(
    {
      ...block,
      centerXM: roundM(block.centerXM + delta.xM),
      centerYM: roundM(block.centerYM + delta.yM),
    },
    options.area,
    options.box,
  );
}

export function rotateBlockTo(
  block: StageplanBlock,
  deg: number,
  options: {
    readonly area: StageplanStageSize;
    readonly snap: boolean;
    readonly box: BoxSizeM | null;
  },
): StageplanBlock {
  const snapped = options.snap
    ? Math.round(deg / SNAP_STEP_DEG) * SNAP_STEP_DEG
    : deg;
  // Otočení zvětší opsaný obdélník, takže blok u hrany se musí vrátit na plochu.
  return clampToArea(
    { ...block, rotationDeg: roundDeg(snapped) },
    options.area,
    options.box,
  );
}

export function rotateBlockBy(
  block: StageplanBlock,
  deltaDeg: number,
  options: {
    readonly area: StageplanStageSize;
    readonly snap: boolean;
    readonly box: BoxSizeM | null;
  },
): StageplanBlock {
  return rotateBlockTo(block, block.rotationDeg + deltaDeg, options);
}
