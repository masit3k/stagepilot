import { describe, expect, it } from "vitest";
import {
  type BuildMusicianFileResult,
  buildMusicianDraftContext,
  buildMusicianFile,
  toPersistedDrumSetup,
} from "./buildMusicianFile";
import type { MusicianDraft } from "./musicianDraft";
import { buildMusicianPresetCatalog } from "./musicianPresetCatalog";
import { MUSICIAN_TEST_PRESETS } from "./musicianTestPresets";
import {
  type MusicianSource,
  findMusicianById,
  readMusicianFile,
} from "./readMusicianFile";

const DRUM_SETUP = {
  kickCount: 1,
  kicks: [{ in: true, out: true }],
  snareCount: 1,
  snares: [{ top: true, bottom: true }],
  hasHiHat: true,
  tomCount: 2,
  floorCount: 1,
  hasOverheads: true,
  pad: { enabled: true, mode: "sfx", channels: "mono" },
  tracks: { enabled: false },
};
const PLASIL = {
  id: "plasil_pavel",
  firstName: "Pavel",
  lastName: "Plašil",
  group: "drums",
  presets: [
    { kind: "drum_setup", setup: DRUM_SETUP },
    {
      kind: "preset",
      ref: "vocal_no_mic",
      ownerKey: "drums",
      ownerLabel: "drums",
    },
    { kind: "monitor", ref: "iem_stereo_wired_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};
const KRECMER = {
  id: "krecmer_matej",
  firstName: "Matěj",
  lastName: "Krečmer",
  group: "bass",
  contactRef: "krecmer_matej",
  presets: [
    { kind: "preset", ref: "el_bass_xlr_pedalboard" },
    {
      kind: "preset",
      ref: "vocal_no_mic",
      ownerKey: "bass",
      ownerLabel: "bass",
    },
    { kind: "monitor", ref: "iem_stereo_wireless_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 5 } },
};
const HOLOUBEK = {
  id: "holoubek_lukas",
  firstName: "Lukáš",
  lastName: "Holoubek",
  gender: "male",
  group: "vocs",
  presets: [
    { kind: "preset", ref: "ac_guitar" },
    {
      kind: "preset",
      ref: "vocal_no_mic",
      ownerKey: "vocs",
      ownerLabel: "vocs",
    },
    { kind: "monitor", ref: "wedge_foh" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};
const KRECMEROVA = {
  id: "krecmerova_eliska",
  firstName: "Eliška",
  lastName: "Krečmerová",
  gender: "female",
  group: "vocs",
  presets: [
    {
      kind: "preset",
      ref: "vocal_wireless",
      ownerKey: "vocs",
      ownerLabel: "vocs",
    },
    { kind: "monitor", ref: "iem_stereo_wireless_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};

const catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS);

function open(raw: unknown): MusicianSource {
  const result = readMusicianFile(raw, catalog);
  if (!result.ok) throw new Error(`not opened: ${result.reasons.join("; ")}`);
  return result.source;
}

function editResult(
  raw: unknown,
  change: (draft: MusicianDraft) => MusicianDraft = (draft) => draft,
): BuildMusicianFileResult {
  const source = open(raw);
  return buildMusicianFile(
    change(source.original),
    buildMusicianDraftContext({
      musicians: [raw],
      presets: MUSICIAN_TEST_PRESETS,
      reservedIds: ["new"],
      source,
    }),
  );
}

function edit(
  raw: unknown,
  change: (draft: MusicianDraft) => MusicianDraft = (draft) => draft,
): Record<string, unknown> {
  const result = editResult(raw, change);
  if (!result.ok) {
    throw new Error(result.errors.map((e) => e.message).join("; "));
  }
  return { ...result.file };
}

function presetsOf(file: Record<string, unknown>): Record<string, unknown>[] {
  return file.presets as Record<string, unknown>[];
}

function codesOf(result: BuildMusicianFileResult): string[] {
  return result.ok ? [] : result.errors.map((e) => e.code);
}

describe("editing a musician file", () => {
  it("round-trips the drummer with a kit and an owner-tagged vocal", () => {
    expect(JSON.stringify(edit(PLASIL))).toBe(JSON.stringify(PLASIL));
    const { original } = open(PLASIL);
    expect(original.section).toBe("drums");
    expect(original.vocalRef).toBe("vocal_no_mic");
    expect(original.monitorRef).toBe("iem_stereo_wired_own");
    expect(original.powerSockets).toBe("3");
    expect(original.gender).toBe("unspecified");
  });

  it("round-trips the bassist with a contact", () => {
    expect(JSON.stringify(edit(KRECMER))).toBe(JSON.stringify(KRECMER));
    expect(open(KRECMER).original.instrumentRefs).toEqual([
      "el_bass_xlr_pedalboard",
    ]);
  });

  it("round-trips the singer with a guitar and gender male", () => {
    expect(JSON.stringify(edit(HOLOUBEK))).toBe(JSON.stringify(HOLOUBEK));
    const { original } = open(HOLOUBEK);
    expect(original.gender).toBe("m");
    expect(original.instrumentRefs).toEqual(["ac_guitar"]);
  });

  it("round-trips the singer with gender female", () => {
    expect(JSON.stringify(edit(KRECMEROVA))).toBe(JSON.stringify(KRECMEROVA));
    expect(open(KRECMEROVA).original.gender).toBe("f");
  });

  it("changing the monitor keeps the vocal's ownerKey and the contact", () => {
    const file = edit(KRECMER, (d) => ({ ...d, monitorRef: "wedge_foh" }));
    expect(presetsOf(file)[1]).toEqual(KRECMER.presets[1]);
    expect(presetsOf(file)[2]).toEqual({ kind: "monitor", ref: "wedge_foh" });
    expect(file.contactRef).toBe("krecmer_matej");
  });

  it("writes a changed vocal choice without owner fields", () => {
    const file = edit(PLASIL, (d) => ({ ...d, vocalRef: "vocal_wired" }));
    expect(presetsOf(file)[1]).toEqual({ kind: "preset", ref: "vocal_wired" });
  });

  it("writes a changed gender canonically and removes it for not specified", () => {
    expect(edit(KRECMEROVA, (d) => ({ ...d, gender: "m" })).gender).toBe("m");
    const cleared = edit(KRECMEROVA, (d) => ({ ...d, gender: "unspecified" }));
    expect("gender" in cleared).toBe(false);
  });

  it("keeps gender x while the choice is unchanged", () => {
    const raw = { ...KRECMEROVA, gender: "x" };
    expect(open(raw).original.gender).toBe("unspecified");
    expect(edit(raw).gender).toBe("x");
  });

  it("keeps unknown fields and unknown preset items at the end", () => {
    const raw = {
      ...HOLOUBEK,
      notes: "keep me",
      presets: [
        HOLOUBEK.presets[0],
        { kind: "talkback", ref: "talkback", ownerKey: "vocs" },
        HOLOUBEK.presets[1],
        HOLOUBEK.presets[2],
      ],
    };
    const file = edit(raw);
    expect(file.notes).toBe("keep me");
    expect(presetsOf(file).map((p) => p.kind)).toEqual([
      "preset",
      "preset",
      "monitor",
      "talkback",
    ]);
  });

  it("opens a file that uses a preset alias and writes the alias back unchanged", () => {
    const raw = {
      ...KRECMER,
      presets: [
        { kind: "preset", ref: "el_bass_xlr" },
        KRECMER.presets[1],
        { kind: "monitor", ref: "wedge" },
      ],
    };
    const { original } = open(raw);
    expect(original.instrumentRefs).toEqual(["el_bass_xlr_amp"]);
    expect(original.monitorRef).toBe("wedge_foh");
    expect(JSON.stringify(edit(raw))).toBe(JSON.stringify(raw));
  });

  it("clearing power keeps other requirements", () => {
    const raw = {
      ...KRECMER,
      requirements: { power: { voltage: 230, sockets: 5 }, riser: true },
    };
    const file = edit(raw, (d) => ({ ...d, powerSockets: "" }));
    expect(file.requirements).toEqual({ riser: true });
  });

  it("clearing the only power requirement removes requirements", () => {
    const file = edit(KRECMER, (d) => ({ ...d, powerSockets: "" }));
    expect("requirements" in file).toBe(false);
  });

  it("changing the sockets keeps the stored voltage", () => {
    const raw = {
      ...KRECMER,
      requirements: { power: { voltage: 110, sockets: 5 } },
    };
    const file = edit(raw, (d) => ({ ...d, powerSockets: "4" }));
    expect((file.requirements as Record<string, unknown>).power).toEqual({
      voltage: 110,
      sockets: 4,
    });
  });

  it("writes a changed kit canonically and an unchanged kit as stored", () => {
    const { original } = open(PLASIL);
    const kit = { ...original.kit, tomCount: 3 as const };
    const file = edit(PLASIL, (d) => ({ ...d, kit }));
    expect(presetsOf(file)[0]).toEqual({
      kind: "drum_setup",
      setup: toPersistedDrumSetup(kit),
    });
    expect(presetsOf(edit(PLASIL))[0]).toEqual(PLASIL.presets[0]);
  });

  it("keeps the id and refuses a section change on edit", () => {
    const renamed = editResult(PLASIL, (d) => ({ ...d, firstName: "Pavlík" }));
    expect(renamed.ok).toBe(true);
    if (renamed.ok) {
      expect(renamed.id).toBe("plasil_pavel");
      expect(renamed.file.firstName).toBe("Pavlík");
    }
    const moved = editResult(PLASIL, (d) => ({ ...d, section: "bass" }));
    expect(codesOf(moved)).toContain("SECTION_LOCKED");
  });

  it("opens a file without a monitor or an own instrument and reports them on save", () => {
    const raw = { ...KRECMER, presets: [KRECMER.presets[1]] };
    expect(readMusicianFile(raw, catalog).ok).toBe(true);
    const codes = codesOf(editResult(raw));
    expect(codes).toContain("MONITOR_REQUIRED");
    expect(codes).toContain("OWN_INSTRUMENT_REQUIRED");
  });

  it("finds a musician by id and spots duplicates", () => {
    expect(findMusicianById([PLASIL, KRECMER], "krecmer_matej")).toEqual({
      kind: "found",
      raw: KRECMER,
    });
    expect(findMusicianById([PLASIL, KRECMER], "nope")).toEqual({
      kind: "notFound",
    });
    expect(findMusicianById([PLASIL, { ...PLASIL }], "plasil_pavel")).toEqual({
      kind: "duplicate",
    });
  });
});

describe("opening a file", () => {
  const SETUP_CONFLICT = {
    ...KRECMER,
    presets: [
      { kind: "preset", ref: "el_bass_xlr_amp" },
      { kind: "preset", ref: "el_bass_xlr_pedalboard" },
      KRECMER.presets[2],
    ],
  };
  const cases: [string, unknown, string][] = [
    [
      "unknown preset",
      {
        ...KRECMEROVA,
        presets: [{ kind: "preset", ref: "theremin" }, KRECMEROVA.presets[1]],
      },
      "Preset 'theremin' is not in the preset catalog.",
    ],
    [
      "two monitors",
      {
        ...KRECMEROVA,
        presets: [...KRECMEROVA.presets, { kind: "monitor", ref: "wedge_foh" }],
      },
      "More than one monitor.",
    ],
    [
      "two vocal presets",
      {
        ...KRECMEROVA,
        presets: [
          ...KRECMEROVA.presets,
          { kind: "preset", ref: "vocal_wired" },
        ],
      },
      "More than one vocal preset.",
    ],
    [
      "drum setup outside drums",
      {
        ...KRECMER,
        presets: [
          { kind: "drum_setup", setup: DRUM_SETUP },
          ...KRECMER.presets,
        ],
      },
      "A drum setup is only allowed in the drums section.",
    ],
    [
      "talkback section",
      { ...KRECMEROVA, group: "talkback" },
      "Section 'talkback' cannot be edited here. Only drums, bass, guitar, keys and vocs can.",
    ],
    [
      "setupGroup alternatives",
      SETUP_CONFLICT,
      "are alternatives. Choose one.",
    ],
    [
      "shared input key",
      {
        id: "k",
        firstName: "K",
        lastName: "K",
        group: "keys",
        presets: [
          { kind: "preset", ref: "keys_mono_jack" },
          { kind: "preset", ref: "keys_mono_xlr" },
        ],
      },
      "use the same input. Choose one.",
    ],
    [
      "addition without primary",
      { ...KRECMER, presets: [{ kind: "preset", ref: "el_bass_mic" }] },
      "'Electric bass cabinet mic' can only be added together with another bass instrument.",
    ],
    [
      "unsupported gender",
      { ...KRECMEROVA, gender: "F" },
      "Gender 'F' is not supported.",
    ],
    [
      "presets not a list",
      { ...KRECMEROVA, presets: {} },
      "The presets entry must be a list.",
    ],
  ];

  it.each(cases)(
    "refuses a file it cannot show faithfully: %s",
    (_name, raw, text) => {
      const result = readMusicianFile(raw, catalog);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reasons.some((reason) => reason.includes(text))).toBe(
          true,
        );
      }
    },
  );
});
