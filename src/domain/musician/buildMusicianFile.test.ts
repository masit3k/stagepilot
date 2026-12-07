import { describe, expect, it } from "vitest";
import {
  type DrumDefinition,
  createDefaultDrumDefinition,
  normalizeDrumDefinition,
  parsePersistedDrumDefinition,
} from "../drums/drumDefinition";
import {
  type BuildMusicianFileResult,
  buildMusicianDraftContext,
  buildMusicianFile,
} from "./buildMusicianFile";
import type { MusicianDraft } from "./musicianDraft";
import { MUSICIAN_TEST_PRESETS } from "./musicianTestPresets";

const PLASIL_RAW = {
  id: "plasil_pavel",
  firstName: "Pavel",
  lastName: "Plašil",
  group: "drums",
  presets: [],
};
const context = buildMusicianDraftContext({
  musicians: [PLASIL_RAW, { firstName: "No id" }],
  presets: MUSICIAN_TEST_PRESETS,
  reservedIds: ["new"],
});

function magda(overrides: Partial<MusicianDraft> = {}): MusicianDraft {
  return {
    firstName: "Magda",
    lastName: "Řehořová",
    section: "vocs",
    gender: "f",
    kit: createDefaultDrumDefinition(),
    instrumentRefs: [],
    vocalRef: "vocal_wired",
    monitorRef: "iem_stereo_wireless_own",
    powerSockets: "3",
    ...overrides,
  };
}

function codes(result: BuildMusicianFileResult): string[] {
  return result.ok ? [] : result.errors.map((error) => error.code);
}

function errorsOf(result: BuildMusicianFileResult) {
  return result.ok ? [] : result.errors;
}

function presetsOf(result: BuildMusicianFileResult): unknown[] {
  if (!result.ok) throw new Error("expected ok result");
  const presets = result.file.presets;
  if (!Array.isArray(presets)) throw new Error("presets is not an array");
  return presets;
}

describe("buildMusicianFile (new musician)", () => {
  it("builds the file of a new lead singer", () => {
    const result = buildMusicianFile(magda(), context);
    if (!result.ok) throw new Error("expected ok result");
    expect(result.id).toBe("rehorova_magda");
    expect(result.section).toBe("vocs");
    expect(result.file).toEqual({
      id: "rehorova_magda",
      firstName: "Magda",
      lastName: "Řehořová",
      gender: "f",
      group: "vocs",
      presets: [
        { kind: "preset", ref: "vocal_wired" },
        { kind: "monitor", ref: "iem_stereo_wireless_own" },
      ],
      requirements: { power: { voltage: 230, sockets: 3 } },
    });
    expect(Object.keys(result.file)).toEqual([
      "id",
      "firstName",
      "lastName",
      "gender",
      "group",
      "presets",
      "requirements",
    ]);
  });

  it("writes the kit first for a drummer, without nulls, in a shape the loader parses", () => {
    const kit: DrumDefinition = {
      ...createDefaultDrumDefinition(),
      kickCount: 2,
      kicks: [
        { in: true, out: true },
        { in: true, out: false },
      ],
      tomCount: 3,
    };
    const result = buildMusicianFile(
      magda({
        firstName: "Petr",
        lastName: "Novák",
        section: "drums",
        gender: "unspecified",
        vocalRef: "vocal_no_mic",
        kit,
      }),
      context,
    );
    if (!result.ok) throw new Error("expected ok result");
    const presets = presetsOf(result);
    expect(presets.map((p) => (p as { kind: string }).kind)).toEqual([
      "drum_setup",
      "preset",
      "monitor",
    ]);
    expect(JSON.stringify(result.file)).not.toContain("null");
    const setup = (presets[0] as { setup: unknown }).setup;
    expect(parsePersistedDrumDefinition(setup)).toEqual(
      normalizeDrumDefinition(kit),
    );

    const single = buildMusicianFile(
      magda({ section: "drums", vocalRef: null }),
      context,
    );
    const singleSetup = (
      presetsOf(single)[0] as { setup: { kicks: unknown[] } }
    ).setup;
    expect(singleSetup.kicks).toHaveLength(1);
  });

  it("never writes drum_setup outside the drums section", () => {
    const result = buildMusicianFile(
      magda({
        section: "bass",
        kit: { ...createDefaultDrumDefinition(), tomCount: 4 },
        instrumentRefs: ["el_bass_xlr_amp"],
      }),
      context,
    );
    expect(
      presetsOf(result).some(
        (p) => (p as { kind: string }).kind === "drum_setup",
      ),
    ).toBe(false);
  });

  it("writes instruments in selection order before the vocal and the monitor", () => {
    const result = buildMusicianFile(
      magda({
        instrumentRefs: ["ac_guitar", "keys_stereo_jack"],
        vocalRef: "vocal_no_mic",
        monitorRef: "wedge_foh",
      }),
      context,
    );
    expect(presetsOf(result)).toEqual([
      { kind: "preset", ref: "ac_guitar" },
      { kind: "preset", ref: "keys_stereo_jack" },
      { kind: "preset", ref: "vocal_no_mic" },
      { kind: "monitor", ref: "wedge_foh" },
    ]);
  });

  it("writes no vocal item for None outside vocs", () => {
    const result = buildMusicianFile(
      magda({
        section: "bass",
        instrumentRefs: ["el_bass_xlr_amp"],
        vocalRef: null,
      }),
      context,
    );
    expect(presetsOf(result)).toEqual([
      { kind: "preset", ref: "el_bass_xlr_amp" },
      { kind: "monitor", ref: "iem_stereo_wireless_own" },
    ]);
  });

  it("omits gender for not specified and requirements for empty power", () => {
    const result = buildMusicianFile(
      magda({ gender: "unspecified", powerSockets: "  " }),
      context,
    );
    if (!result.ok) throw new Error("expected ok result");
    expect("gender" in result.file).toBe(false);
    expect("requirements" in result.file).toBe(false);
  });

  it("writes the trimmed names", () => {
    const result = buildMusicianFile(
      magda({ firstName: " Magda ", lastName: " Řehořová " }),
      context,
    );
    if (!result.ok) throw new Error("expected ok result");
    expect(result.file.firstName).toBe("Magda");
    expect(result.file.lastName).toBe("Řehořová");
  });

  it("requires both names", () => {
    const result = buildMusicianFile(
      magda({ firstName: "  ", lastName: "" }),
      context,
    );
    expect(codes(result)).toContain("FIRST_NAME_REQUIRED");
    expect(codes(result)).toContain("LAST_NAME_REQUIRED");
    expect(codes(result)).not.toContain("ID_EMPTY");
  });

  it("rejects a name that produces an empty id", () => {
    const result = buildMusicianFile(
      magda({ firstName: "—", lastName: "!!" }),
      context,
    );
    expect(codes(result)).toEqual(["ID_EMPTY"]);
    expect(errorsOf(result)[0]?.field).toBe("name");
  });

  it("rejects a name that produces the reserved id new", () => {
    const result = buildMusicianFile(
      magda({ firstName: "!!", lastName: "New" }),
      context,
    );
    expect(codes(result)).toContain("ID_RESERVED");
  });

  it("rejects a name taken by a musician in another section", () => {
    const result = buildMusicianFile(
      magda({ firstName: "Pavel", lastName: "Plašil" }),
      context,
    );
    expect(errorsOf(result)).toContainEqual({
      code: "MUSICIAN_EXISTS",
      field: "name",
      message: "A musician with this name already exists.",
    });
  });

  it("ignores library values without a string id", () => {
    expect(context.existingIds).toEqual(new Set(["plasil_pavel"]));
  });

  it("requires a section", () => {
    expect(
      codes(buildMusicianFile(magda({ section: null }), context)),
    ).toContain("SECTION_REQUIRED");
  });

  it("reports kit errors from validateDrumDefinition", () => {
    const kit: DrumDefinition = JSON.parse(
      JSON.stringify({ ...createDefaultDrumDefinition(), tomCount: 9 }),
    );
    const result = buildMusicianFile(
      magda({ section: "drums", kit, vocalRef: null }),
      context,
    );
    expect(errorsOf(result)).toContainEqual({
      code: "KIT_INVALID",
      field: "kit",
      message: "Tom count must be between 0 and 4.",
    });
  });

  it("rejects presets that are not in the catalog", () => {
    const result = buildMusicianFile(
      magda({
        instrumentRefs: ["nope"],
        vocalRef: "ac_guitar",
        monitorRef: "vocal_wired",
      }),
      context,
    );
    const unknown = errorsOf(result).filter((e) => e.code === "PRESET_UNKNOWN");
    expect(unknown.map((e) => e.field)).toEqual([
      "instruments",
      "vocal",
      "monitor",
    ]);
  });

  it("rejects the same instrument twice", () => {
    const result = buildMusicianFile(
      magda({ instrumentRefs: ["ac_guitar", "ac_guitar"] }),
      context,
    );
    expect(errorsOf(result)).toContainEqual({
      code: "INSTRUMENT_DUPLICATE",
      field: "instruments",
      message: "'Acoustic guitar' is selected more than once.",
    });
  });

  it("rejects two alternatives with the same setupGroup", () => {
    const result = buildMusicianFile(
      magda({
        section: "bass",
        instrumentRefs: ["el_bass_xlr_amp", "el_bass_xlr_pedalboard"],
        vocalRef: null,
      }),
      context,
    );
    expect(errorsOf(result)).toContainEqual({
      code: "SETUP_GROUP_CONFLICT",
      field: "instruments",
      message:
        "'Electric bass guitar (XLR out from amp)' and 'Electric bass guitar (XLR out from pedalboard)' are alternatives. Choose one.",
    });
  });

  it("rejects presets that share an input key", () => {
    const result = buildMusicianFile(
      magda({
        section: "keys",
        instrumentRefs: ["keys_mono_jack", "keys_mono_xlr"],
        vocalRef: null,
      }),
      context,
    );
    expect(codes(result)).toContain("INPUT_KEY_CONFLICT");
  });

  it("accepts an addition only next to a non-addition of its group", () => {
    const alone = buildMusicianFile(
      magda({
        section: "bass",
        instrumentRefs: ["el_bass_mic"],
        vocalRef: null,
      }),
      context,
    );
    expect(errorsOf(alone)).toContainEqual({
      code: "ADDITION_WITHOUT_PRIMARY",
      field: "instruments",
      message:
        "'Electric bass cabinet mic' can only be added together with another bass instrument.",
    });
    const together = buildMusicianFile(
      magda({
        section: "bass",
        instrumentRefs: ["bass_synth", "el_bass_mic"],
        vocalRef: null,
      }),
      context,
    );
    expect(together.ok).toBe(true);
  });

  it("requires an own-section instrument for bass, guitar and keys", () => {
    const bass = buildMusicianFile(
      magda({ section: "bass", instrumentRefs: [] }),
      context,
    );
    expect(errorsOf(bass)).toContainEqual({
      code: "OWN_INSTRUMENT_REQUIRED",
      field: "instruments",
      message: "A bass musician needs at least one bass instrument.",
    });
    const guitar = buildMusicianFile(
      magda({ section: "guitar", instrumentRefs: ["bass_synth"] }),
      context,
    );
    expect(codes(guitar)).toContain("OWN_INSTRUMENT_REQUIRED");
    const vocs = buildMusicianFile(magda({ section: "vocs" }), context);
    const drums = buildMusicianFile(
      magda({ section: "drums", vocalRef: null }),
      context,
    );
    expect(codes(vocs)).not.toContain("OWN_INSTRUMENT_REQUIRED");
    expect(codes(drums)).not.toContain("OWN_INSTRUMENT_REQUIRED");
  });

  it("requires a vocal for the vocs section and a monitor for everyone", () => {
    const result = buildMusicianFile(
      magda({ vocalRef: null, monitorRef: null }),
      context,
    );
    expect(codes(result)).toContain("VOCAL_REQUIRED");
    expect(codes(result)).toContain("MONITOR_REQUIRED");
  });

  it("needs an input source in every section", () => {
    for (const section of [
      "drums",
      "bass",
      "guitar",
      "keys",
      "vocs",
    ] as const) {
      const result = buildMusicianFile(
        magda({ section, instrumentRefs: [], vocalRef: null }),
        context,
      );
      expect(result.ok).toBe(section === "drums");
    }
  });

  it("validates power sockets", () => {
    for (const bad of ["0", "13", "2.5", "abc", "-1"]) {
      const result = buildMusicianFile(magda({ powerSockets: bad }), context);
      expect(codes(result)).toContain("POWER_SOCKETS_INVALID");
    }
    const twelve = buildMusicianFile(magda({ powerSockets: "12" }), context);
    const one = buildMusicianFile(magda({ powerSockets: " 1 " }), context);
    if (!twelve.ok || !one.ok) throw new Error("expected ok result");
    expect(twelve.file.requirements).toEqual({
      power: { voltage: 230, sockets: 12 },
    });
    expect(one.file.requirements).toEqual({
      power: { voltage: 230, sockets: 1 },
    });
  });
});
