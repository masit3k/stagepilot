import type { StageplanLayout } from "../../model/types.js";
import { roundDeg, roundM } from "./round.js";

/**
 * Porovnává zaokrouhlené hodnoty a nezávisle na pořadí bloků, takže dirty
 * stav nezapne float šum z tažení ani přeskládané pole. Zóna (`widthM`,
 * `depthM`) se nesleduje, protože ji po zrušení úchytů nic nemění.
 */
function serialize(layout: StageplanLayout | undefined): string {
  if (!layout) return "";
  const stage = layout.stage
    ? `${roundM(layout.stage.widthM)}x${roundM(layout.stage.depthM)}`
    : "none";
  const blocks = [...layout.blocks]
    .sort((a, b) => a.slot.localeCompare(b.slot))
    .map((block) =>
      [
        block.slot,
        roundM(block.centerXM),
        roundM(block.centerYM),
        roundDeg(block.rotationDeg),
      ].join(","),
    )
    .join("|");
  return `${stage}#${blocks}`;
}

export function isStageplanLayoutDirty(
  initial: StageplanLayout | undefined,
  current: StageplanLayout,
): boolean {
  return serialize(initial) !== serialize(current);
}
