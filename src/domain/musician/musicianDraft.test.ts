import { describe, expect, it } from "vitest";
import { createDefaultDrumDefinition } from "../drums/drumDefinition";
import {
  type MusicianDraft,
  createEmptyMusicianDraft,
  toggleInstrumentRef,
} from "./musicianDraft";
import { buildMusicianPresetCatalog } from "./musicianPresetCatalog";
import { MUSICIAN_TEST_PRESETS } from "./musicianTestPresets";

const catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS);

function draftWith(instrumentRefs: readonly string[]): MusicianDraft {
  return { ...createEmptyMusicianDraft(catalog), instrumentRefs };
}

describe("musicianDraft", () => {
  it("starts a new musician on wedge_foh with the default kit", () => {
    expect(createEmptyMusicianDraft(catalog)).toEqual({
      firstName: "",
      lastName: "",
      section: null,
      gender: "unspecified",
      kit: createDefaultDrumDefinition(),
      instrumentRefs: [],
      vocalRef: null,
      monitorRef: "wedge_foh",
      powerSockets: "",
    });
  });

  it("leaves the monitor empty when the catalog has no wedge_foh", () => {
    const withoutWedge = buildMusicianPresetCatalog(
      MUSICIAN_TEST_PRESETS.filter((p) => p.id !== "wedge_foh"),
    );
    expect(createEmptyMusicianDraft(withoutWedge).monitorRef).toBeNull();
  });

  it("adds an instrument at the end", () => {
    const next = toggleInstrumentRef(
      draftWith(["ac_guitar"]),
      "el_guitar_mic",
      catalog,
    );
    expect(next.instrumentRefs).toEqual(["ac_guitar", "el_guitar_mic"]);
  });

  it("removes a selected instrument", () => {
    const next = toggleInstrumentRef(
      draftWith(["ac_guitar", "el_guitar_mic"]),
      "ac_guitar",
      catalog,
    );
    expect(next.instrumentRefs).toEqual(["el_guitar_mic"]);
  });

  it("replaces an alternative with the same setupGroup", () => {
    const next = toggleInstrumentRef(
      draftWith(["el_bass_xlr_amp", "el_bass_mic"]),
      "el_bass_xlr_pedalboard",
      catalog,
    );
    expect(next.instrumentRefs).toEqual([
      "el_bass_mic",
      "el_bass_xlr_pedalboard",
    ]);
  });

  it("keeps presets that only share an input key", () => {
    const next = toggleInstrumentRef(
      draftWith(["keys_mono_jack"]),
      "keys_mono_xlr",
      catalog,
    );
    expect(next.instrumentRefs).toEqual(["keys_mono_jack", "keys_mono_xlr"]);
  });
});
