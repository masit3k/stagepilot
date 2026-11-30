import type { StageplanBlock, StageplanBlockSlot } from "../../model/types.js";
import {
  type PrintRect,
  findPrintCollisions,
  rectAabbMm,
} from "./printCollisions.js";
import type { PrintFootprintMm } from "./printFootprint.js";
import type { PrintScale } from "./printScale.js";

/** Milimetrová tolerance pro srovnání s hranou rámu pódia. */
const OVERHANG_EPSILON_MM = 0.01;

/**
 * Jediné místo, kde se z bloku stává tiskový obdélník — používá ho editor i
 * export, aby detekce problémů počítala nad týmž tvarem. Zóna (`widthM`,
 * `depthM`) do obdélníku vstoupit nemůže: `block` ji záměrně neobsahuje.
 */
export function toPrintRect(args: {
  readonly block: Pick<
    StageplanBlock,
    "slot" | "centerXM" | "centerYM" | "rotationDeg"
  >;
  readonly footprint: PrintFootprintMm;
  readonly scale: Pick<PrintScale, "toMm">;
}): PrintRect {
  const { block, footprint, scale } = args;
  return {
    slot: block.slot,
    centerXMm: scale.toMm(block.centerXM),
    centerYMm: scale.toMm(block.centerYM),
    widthMm: footprint.widthMm,
    heightMm: footprint.heightMm,
    rotationDeg: block.rotationDeg,
  };
}

export type PrintLayoutProblems = {
  readonly collisions: ReadonlyArray<
    readonly [StageplanBlockSlot, StageplanBlockSlot]
  >;
  /** Boxy, jejichž opsaný obdélník sahá za rám pódia — přísně, bez tolerance. */
  readonly overhangs: readonly StageplanBlockSlot[];
};

/**
 * Každý překryv tištěných boxů je chyba exportu. `overhangs` jsou přísná mez
 * editoru; export je nečte a o přetečení rozhoduje union bboxem s tolerancí.
 */
export function findPrintLayoutProblems(args: {
  readonly rects: readonly PrintRect[];
  readonly scale: Pick<PrintScale, "planWidthMm" | "planHeightMm">;
}): PrintLayoutProblems {
  const { rects, scale } = args;
  const overhangs = rects
    .filter((rect) => {
      const aabb = rectAabbMm(rect);
      return (
        aabb.minXMm < -OVERHANG_EPSILON_MM ||
        aabb.minYMm < -OVERHANG_EPSILON_MM ||
        aabb.maxXMm > scale.planWidthMm + OVERHANG_EPSILON_MM ||
        aabb.maxYMm > scale.planHeightMm + OVERHANG_EPSILON_MM
      );
    })
    .map((rect) => rect.slot);

  return { collisions: findPrintCollisions(rects), overhangs };
}
