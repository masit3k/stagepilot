import {
  type DrumDefinition,
  createDefaultDrumDefinition,
} from "../drums/drumDefinition.js";
import {
  type MusicianPresetCatalog,
  type MusicianSection,
  findInstrument,
  findMonitor,
} from "./musicianPresetCatalog.js";

export type MusicianGenderChoice = "m" | "f" | "unspecified";

export type MusicianDraft = {
  readonly firstName: string;
  readonly lastName: string;
  readonly section: MusicianSection | null;
  readonly gender: MusicianGenderChoice;
  readonly kit: DrumDefinition;
  readonly instrumentRefs: readonly string[];
  readonly vocalRef: string | null;
  readonly monitorRef: string | null;
  readonly powerSockets: string;
};

export const DEFAULT_MONITOR_REF = "wedge_foh";

export function createEmptyMusicianDraft(
  catalog: MusicianPresetCatalog,
): MusicianDraft {
  return {
    firstName: "",
    lastName: "",
    section: null,
    gender: "unspecified",
    kit: createDefaultDrumDefinition(),
    instrumentRefs: [],
    vocalRef: null,
    monitorRef: findMonitor(catalog, DEFAULT_MONITOR_REF)
      ? DEFAULT_MONITOR_REF
      : null,
    powerSockets: "",
  };
}

function setupGroupOf(
  catalog: MusicianPresetCatalog,
  ref: string,
): string | undefined {
  const group = findInstrument(catalog, ref)?.setupGroup;
  return group ? group : undefined;
}

export function toggleInstrumentRef(
  draft: MusicianDraft,
  ref: string,
  catalog: MusicianPresetCatalog,
): MusicianDraft {
  if (draft.instrumentRefs.includes(ref)) {
    return {
      ...draft,
      instrumentRefs: draft.instrumentRefs.filter((item) => item !== ref),
    };
  }
  const group = setupGroupOf(catalog, ref);
  const kept = draft.instrumentRefs.filter(
    (item) => group === undefined || setupGroupOf(catalog, item) !== group,
  );
  return { ...draft, instrumentRefs: [...kept, ref] };
}
