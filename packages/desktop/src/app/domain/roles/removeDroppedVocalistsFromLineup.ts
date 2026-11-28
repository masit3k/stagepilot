import {
  type LineupMap,
  type LineupSlotValue,
  normalizeLineupSlots,
} from "../../../projectRules";

function toIdSet(ids: readonly string[]): Set<string> {
  const result = new Set<string>();
  for (const id of ids) {
    const trimmed = id.trim();
    if (trimmed) result.add(trimmed);
  }
  return result;
}

/**
 * Co? Odebere ze slotů `vocs` toho, kdo při uložení výběru vokálů vypadl:
 * byl v předchozím lead nebo back a v novém lead ani back už není (spec R1 pro
 * LEAD VOCS, R9 pro BACK VOCS, jedním pravidlem). Ostatní role se nemění.
 * Když se nic neodebere, vrátí tutéž sestavu (referenci).
 *
 * Proč jen `vocs`? Kdo vypadl z výběru, ale sedí i na nástrojovém slotu, hraje
 * a v sestavě zůstává (R2, R9). Slot `vocs` bez overlay je naopak člen sestavy,
 * kterého `01` nezobrazí a PDF nevytiskne.
 *
 * Proč rozhoduje výsledný stav? Kdo se v témže uložení přesune mezi lead a
 * back (`02` posílá oba seznamy najednou), si slot nechá; jinak by overlay
 * ukazoval mimo sestavu a `ensureMusiciansInLineup` by ji hned vrátil.
 *
 * Proč jen ten, kdo byl v předchozím výběru? Pravidlo je událost uložení, ne
 * úklid starých projektů: kdo ve `vocs` sedí a nebyl lead ani back, se nemění.
 *
 * Protějšek `ensureMusiciansInLineup`; volá ho `01` i `02`, aby obě obrazovky
 * měly jedno pravidlo odebrání.
 */
export function removeDroppedVocalistsFromLineup(args: {
  lineup: LineupMap;
  previousLeadIds: readonly string[];
  previousBackIds: readonly string[];
  nextLeadIds: readonly string[];
  nextBackIds: readonly string[];
}): LineupMap {
  const kept = toIdSet([...args.nextLeadIds, ...args.nextBackIds]);
  const dropped = new Set(
    [...toIdSet([...args.previousLeadIds, ...args.previousBackIds])].filter(
      (musicianId) => !kept.has(musicianId),
    ),
  );
  if (dropped.size === 0) return args.lineup;

  const slots: LineupSlotValue[] = normalizeLineupSlots(
    args.lineup.vocs,
    Number.POSITIVE_INFINITY,
  );
  const remaining = slots.filter((slot) => !dropped.has(slot.musicianId));
  if (remaining.length === slots.length) return args.lineup;

  return { ...args.lineup, vocs: remaining };
}
