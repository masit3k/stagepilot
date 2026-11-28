import type {
  Group,
  Musician,
  PresetEntity,
  PresetItem,
} from "../../../../../../src/domain/model/types";
import type { LineupMap } from "../../../projectRules";
import { getUniqueSelectedMusicians } from "../../../projectRules";
import { ROLE_ORDER } from "../../pages/shared/setupConstants";
import {
  type DerivedVocalOverlayResult,
  applyDerivedVocalOverlays,
} from "./applyDerivedVocalOverlays";

/**
 * Co? Derivace vokálních overlays z `LineupMap` — z tvaru, ve kterém sestava
 * leží v uloženém projektu i ve stavu obrazovky `01 LINEUP`.
 *
 * Proč zvlášť od `applyDerivedVocalOverlays`? Ten bere hotové `Musician[]`.
 * Tahle funkce slouží init efektu (hydratace uloženého projektu, drží jen
 * `LineupMap` a `BandSetupData`) a handlerům změny sestavy, které mají
 * `LineupMap`. Baseline pro dirty-tracking se staví právě v init efektu,
 * a musí se postavit z derivovaného stavu — jinak by otevření projektu
 * vypadalo jako uživatelova editace.
 *
 * `previous` je sestava a lead před změnou; chybí = plná derivace (projekt
 * bez klíče `backVocals`).
 *
 * `ROLE_ORDER` (`getUniqueSelectedMusicians`), ne pořadí klíčů v JSON,
 * určuje pořadí připojených nováčků: musí být deterministické, aby se uložený
 * projekt neměnil při každém otevření. Uložený výběr si drží své pořadí.
 * Pořadí vokálů na PDF tohle neurčuje — o to se stará poziční had
 * (`vocalOrderRank` v `buildDocument`).
 */
export function resolveDerivedBackVocalsForLineupMap(args: {
  lineup: LineupMap;
  musicianPresetsById: Record<string, PresetItem[] | undefined> | undefined;
  presetCatalog: Record<string, PresetEntity | undefined>;
  leadVocalIds: readonly string[];
  backVocalIds: readonly string[];
  previous?: {
    readonly lineup: LineupMap;
    readonly leadVocalIds: readonly string[];
  };
}): DerivedVocalOverlayResult {
  const lineupMusicianIds = getUniqueSelectedMusicians(args.lineup, ROLE_ORDER);
  const groupByMusicianId = resolveGroupByMusicianId(args.lineup);

  const lineupMusicians: Musician[] = lineupMusicianIds.map((musicianId) => ({
    id: musicianId,
    firstName: "",
    lastName: "",
    group: groupByMusicianId.get(musicianId) ?? "vocs",
    presets: args.musicianPresetsById?.[musicianId] ?? [],
  }));

  return applyDerivedVocalOverlays({
    lineupMusicians,
    leadVocalIds: args.leadVocalIds,
    backVocalIds: args.backVocalIds,
    presetCatalog: args.presetCatalog,
    previous: args.previous
      ? {
          lineupMusicianIds: getUniqueSelectedMusicians(
            args.previous.lineup,
            ROLE_ORDER,
          ),
          leadVocalIds: args.previous.leadVocalIds,
        }
      : undefined,
  });
}

function resolveGroupByMusicianId(lineup: LineupMap): Map<string, Group> {
  const groupByMusicianId = new Map<string, Group>();
  for (const role of ROLE_ORDER) {
    for (const musicianId of getUniqueSelectedMusicians(
      { [role]: lineup[role] },
      [role],
    )) {
      if (groupByMusicianId.has(musicianId)) continue;
      groupByMusicianId.set(musicianId, role as Group);
    }
  }
  return groupByMusicianId;
}
