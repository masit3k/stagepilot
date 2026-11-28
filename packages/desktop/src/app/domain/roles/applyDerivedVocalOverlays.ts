import type {
  Musician,
  PresetEntity,
} from "../../../../../../src/domain/model/types";
import {
  type PreviousVocalLineup,
  deriveVocalOverlaysFromLineup,
} from "../../../../../../src/domain/project/deriveVocalOverlaysFromLineup";
import { resolveMusicianHasVocalCapability } from "../../../../../../src/domain/project/resolveMusicianHasVocalCapability";

export type DerivedVocalOverlayResult = {
  readonly leadVocalIds: string[];
  readonly backVocalIds: string[];
  /** `false` = volající nemusí přepisovat stav ani zapínat override. */
  readonly didChange: boolean;
};

/**
 * Co? Napojí doménovou derivaci overlays na katalog presetů: z muzikantů
 * sestavy udělá predikát „umí zpívat" a předá ho
 * `deriveVocalOverlaysFromLineup`.
 *
 * Proč zvlášť? Volá to `ProjectSetupPage` při změně sestavy (s `previous` =
 * stav před změnou) a v renderu (s `previous` = současný stav, jen průnik
 * s výběrem). Obě cesty potřebují stejné složení predikátu z `presetCatalog`.
 * Doména sama katalog znát nesmí. `previous` se předává doméně beze změny;
 * chybí-li, je to plná derivace.
 *
 * `enforceVocalSelectionInvariant` se tady nevolá: derivace lead vokalisty
 * z kandidátů na back odečítá, takže invariant je splněný konstrukcí a druhé
 * volání by dalo druhé pravidlo o téže věci. Invariant zůstává na cestách,
 * kde výběr přichází od uživatele z modálů.
 */
export function applyDerivedVocalOverlays(args: {
  lineupMusicians: readonly Musician[];
  leadVocalIds: readonly string[];
  backVocalIds: readonly string[];
  presetCatalog: Record<string, PresetEntity | undefined>;
  previous?: PreviousVocalLineup;
}): DerivedVocalOverlayResult {
  const musicianById = new Map(
    args.lineupMusicians.map((musician) => [musician.id, musician]),
  );

  const derived = deriveVocalOverlaysFromLineup({
    lineupMusicianIds: args.lineupMusicians.map((musician) => musician.id),
    leadVocalIds: args.leadVocalIds,
    backVocalIds: args.backVocalIds,
    previous: args.previous,
    canSing: (musicianId) => {
      const musician = musicianById.get(musicianId);
      return musician
        ? resolveMusicianHasVocalCapability(musician, args.presetCatalog)
        : false;
    },
  });

  return {
    leadVocalIds: [...derived.leadVocalIds],
    backVocalIds: [...derived.backVocalIds],
    didChange: derived.didChange,
  };
}
