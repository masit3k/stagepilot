import type { StageplanLayout, StageplanStageSize } from "../../model/types.js";
import { type BoxSizesBySlot, clampToArea } from "./blockOps.js";
import { NOMINAL_STAGE } from "./defaultLayout.js";
import { roundM } from "./round.js";

/**
 * Volá se **výhradně** při explicitní změně rozměru pódia, nikdy při načtení;
 * jde o gesto uživatele, takže přepočet pozic neporušuje „editor nepřepisuje
 * pozice sám". Zóny se nečtou ani nemění. Boxy musí volající spočítat v měřítku
 * **nového** pódia; bez boxu bloku se drží jen střed.
 */
export function rescaleForStage(
  layout: StageplanLayout,
  nextStage: StageplanStageSize | null,
  boxes: BoxSizesBySlot,
): StageplanLayout {
  const from = layout.stage ?? NOMINAL_STAGE;
  const to = nextStage ?? NOMINAL_STAGE;
  const scaleX = to.widthM / from.widthM;
  const scaleY = to.depthM / from.depthM;

  const blocks = layout.blocks.map((block) =>
    clampToArea(
      {
        ...block,
        centerXM: roundM(block.centerXM * scaleX),
        centerYM: roundM(block.centerYM * scaleY),
      },
      to,
      boxes[block.slot] ?? null,
    ),
  );

  return { stage: nextStage, blocks };
}
