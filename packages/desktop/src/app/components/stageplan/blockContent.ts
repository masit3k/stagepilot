import type { StageplanBlockSlot } from "../../../../../../src/domain/model/types";
import type { PrintLayoutProblems } from "../../../../../../src/domain/stageplan/print/printLayout";

/** Popisek bloku na ploše. Mono, uppercase — jako tiskové slotové hlavičky. */
export const LABEL_BY_SLOT: Readonly<Record<StageplanBlockSlot, string>> = {
  drums: "DRUMS",
  bass: "BASS",
  guitar: "EL. GUITAR",
  keys: "KEYS",
  lead_voc_1: "LEAD VOC 1",
  lead_voc_2: "LEAD VOC 2",
};

/** Rozhraní je anglicky, takže desetinná tečka. V PDF se sází čárka (R14). */
export function formatMeters(value: number): string {
  return `${value.toFixed(1)} m`;
}

export function formatBoxSize(widthM: number, depthM: number): string {
  return `${formatMeters(widthM)} × ${formatMeters(depthM)}`;
}

/** Vysvětlení problémů jednoho bloku: nejdřív kolize v pořadí párů, pak přesah. */
export function describeBlockProblems(
  slot: StageplanBlockSlot,
  problems: PrintLayoutProblems,
): string[] {
  const texts: string[] = [];
  for (const [first, second] of problems.collisions) {
    if (first !== slot && second !== slot) continue;
    const other = first === slot ? second : first;
    texts.push(
      `Overlaps ${LABEL_BY_SLOT[other]}. Export will fail until they are moved apart.`,
    );
  }
  if (problems.overhangs.includes(slot)) {
    texts.push("Reaches past the stage edge. Move it back onto the stage.");
  }
  return texts;
}

export function formatScale(mmPerM: number): string {
  return `${mmPerM.toFixed(1)} mm/m`;
}
