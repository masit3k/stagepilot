export type DerivedVocalOverlays = {
  readonly leadVocalIds: readonly string[];
  readonly backVocalIds: readonly string[];
  /** `false` = volající nemusí přepisovat stav ani zapínat override. */
  readonly didChange: boolean;
};

/** Sestava a lead vokalisté těsně před změnou, kterou derivace zpracovává. */
export type PreviousVocalLineup = {
  readonly lineupMusicianIds: readonly string[];
  readonly leadVocalIds: readonly string[];
};

/**
 * Co? Odvodí vokální overlays po změně sestavy. Uložený back výběr je zdroj
 * pravdy: derivace ho jen protne se sestavou, odečte lead vokalisty a připojí
 * nováčky. `leadVocals` = uložený výběr protnutý se sestavou.
 *
 * Kdo je nováček? Člen sestavy, který není v ponechaném výběru ani lead, umí
 * zpívat (`canSing`) a zároveň buď nebyl v `previous.lineupMusicianIds`, nebo
 * byl v `previous.leadVocalIds` (vyřazený lead, který v sestavě zůstal).
 * Bez `previous` je nováčkem každý způsobilý člen (předvyplnění kapely,
 * projekt bez klíče `backVocals`). Kdo v sestavě byl a nebyl lead, nováčkem
 * není: pokud ho uživatel z back odebral, derivace ho nevrací.
 *
 * Proč se `canSing` na ponechaný výběr nevolá? Ručně vybraný člen, který
 * nezpívá, má v back zůstat — capability rozhoduje, kdo je zpěvák, předchůdce
 * na slotu ne.
 *
 * Pořadí: ponechaný výběr si drží uložené pořadí (uživatel ho nastavuje
 * v modálu a musí přežít uložení i otevření projektu), nováčci se připojí za
 * něj v pořadí `lineupMusicianIds`. Pořadí na PDF tohle neurčuje — o to se
 * stará poziční had (`vocalOrderRank` v `buildDocument`).
 *
 * Idempotence: se `previous` rovným současnému stavu je výsledek jen průnik
 * a druhé volání vrátí `didChange: false`. Na tom stojí otevření projektu bez
 * dirty stavu.
 *
 * Čistá funkce: žádné I/O, capability přichází jako injektovaný predikát, aby
 * doména nemusela znát katalog presetů ani `packages/desktop`.
 *
 * Invariant lead+back je tu splněný konstrukcí (lead se z kandidátů odečte),
 * takže `enforceVocalSelectionInvariant` nad výsledkem nic nezmění.
 */
export function deriveVocalOverlaysFromLineup(args: {
  lineupMusicianIds: readonly string[];
  leadVocalIds: readonly string[];
  backVocalIds?: readonly string[];
  /** Chybí = žádný stav před změnou (předvyplnění, projekt bez klíče `backVocals`). */
  previous?: PreviousVocalLineup;
  canSing: (musicianId: string) => boolean;
}): DerivedVocalOverlays {
  const lineupIds = dedupeNonBlank(args.lineupMusicianIds);
  const lineupIdSet = new Set(lineupIds);

  const leadVocalIds = dedupeNonBlank(args.leadVocalIds).filter((musicianId) =>
    lineupIdSet.has(musicianId),
  );
  const leadIdSet = new Set(leadVocalIds);

  const storedBackVocalIds = dedupeNonBlank(args.backVocalIds ?? []);
  const keptBackVocalIds = storedBackVocalIds.filter(
    (musicianId) => lineupIdSet.has(musicianId) && !leadIdSet.has(musicianId),
  );
  const keptBackVocalIdSet = new Set(keptBackVocalIds);

  const previousLineupIdSet = new Set(
    dedupeNonBlank(args.previous?.lineupMusicianIds ?? []),
  );
  const previousLeadIdSet = new Set(
    dedupeNonBlank(args.previous?.leadVocalIds ?? []),
  );
  const isNewcomer = (musicianId: string): boolean =>
    !args.previous ||
    !previousLineupIdSet.has(musicianId) ||
    previousLeadIdSet.has(musicianId);

  const backVocalIds = [
    ...keptBackVocalIds,
    ...lineupIds.filter(
      (musicianId) =>
        !keptBackVocalIdSet.has(musicianId) &&
        !leadIdSet.has(musicianId) &&
        isNewcomer(musicianId) &&
        args.canSing(musicianId),
    ),
  ];

  return {
    leadVocalIds,
    backVocalIds,
    didChange:
      !isSameOrder(leadVocalIds, dedupeNonBlank(args.leadVocalIds)) ||
      !isSameOrder(backVocalIds, storedBackVocalIds),
  };
}

function dedupeNonBlank(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function isSameOrder(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}
