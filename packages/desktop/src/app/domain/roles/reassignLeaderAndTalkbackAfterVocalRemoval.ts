import {
  type LineupMap,
  getUniqueSelectedMusicians,
  resolveBandLeaderId,
} from "../../../projectRules";
import { CANONICAL_LINEUP_ROLE_ORDER } from "../../shell/lineupSerialize";
import type { BandSetupData, NewProjectPayload } from "../../shell/types";

export type TalkbackOverlay = NonNullable<
  NonNullable<NewProjectPayload["overlays"]>["talkback"]
>;

export type LeaderAndTalkback = {
  readonly bandLeaderId: string;
  /** Tatáž reference jako `args.talkback`, když se talkback nemění (Ruling 14). */
  readonly talkback: TalkbackOverlay | undefined;
};

/**
 * Co? Po odebrání vokalistů ze sestavy (`removeDroppedVocalistsFromLineup`)
 * přepočte kapelníka a vlastníka talkbacku, kteří sestavu opustili (spec R7).
 * Kapelník se vrátí na kapelního, kontakt nebo prvního člena sestavy
 * (`resolveBandLeaderId`). Výslovně přiřazený talkback, jehož vlastník
 * sestavu opustil, spadne na kapelníka po tomto uložení; když v sestavě nikdo
 * není, je to `none`.
 *
 * Proč rozdíl sestav, ne rozdíl vokálů? „Opustil sestavu" je „po odebrání už
 * nesedí na žádném slotu". Kdo vypadl z vokálů, ale dál hraje, v rozdílu není
 * a zůstává kapelníkem i vlastníkem.
 *
 * Proč talkback zůstává `assigned`? Výslovný klíč blokuje kapelní výchozí
 * (`resolveEffectiveProjectState`) a vlastník mimo sestavu dá žádný talkback.
 * Talkback `none` a projekt bez klíče `talkback` se nemění: výslovný výběr,
 * který uživatel neudělal, nevzniká.
 *
 * Kapelníka, který mimo sestavu ukazoval už před uložením, tato funkce
 * nepřepíše; spouští ji jen vyřazení kapelníka tímto uložením.
 *
 * Volá ji uložení výběru vokálů na `01` i `02` hned za
 * `removeDroppedVocalistsFromLineup`. Editor přiřazení na `01` ji záměrně
 * nevolá (mimo rozsah opravy).
 */
export function reassignLeaderAndTalkbackAfterVocalRemoval(args: {
  previousLineup: LineupMap;
  nextLineup: LineupMap;
  bandLeaderId: string;
  talkback: TalkbackOverlay | undefined;
  setupData: Pick<BandSetupData, "bandLeader" | "defaultContactId"> | null;
}): LeaderAndTalkback {
  const roleOrder = [...CANONICAL_LINEUP_ROLE_ORDER];
  const nextIds = getUniqueSelectedMusicians(args.nextLineup, roleOrder);
  const nextIdSet = new Set(nextIds);
  const left = new Set(
    getUniqueSelectedMusicians(args.previousLineup, roleOrder).filter(
      (musicianId) => !nextIdSet.has(musicianId),
    ),
  );

  const currentLeaderId = args.bandLeaderId.trim();
  const bandLeaderId =
    currentLeaderId && left.has(currentLeaderId)
      ? resolveBandLeaderId({
          selectedMusicianIds: nextIds,
          bandLeaderId: args.setupData?.bandLeader,
          defaultContactId: args.setupData?.defaultContactId,
        })
      : args.bandLeaderId;

  const talkback = args.talkback;
  if (
    !talkback ||
    talkback.mode !== "assigned" ||
    !left.has(talkback.ownerId.trim())
  ) {
    return { bandLeaderId, talkback };
  }

  return {
    bandLeaderId,
    talkback: nextIdSet.has(bandLeaderId)
      ? { mode: "assigned", ownerId: bandLeaderId }
      : { mode: "none", ownerId: null },
  };
}
