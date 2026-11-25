import { describe, expect, it } from "vitest";
import { createEmptyMusicianDraft } from "../../../../../../src/domain/musician/musicianDraft";
import { MUSICIAN_TEST_PRESETS } from "../../../../../../src/domain/musician/musicianTestPresets";
import {
  isMusicianFormDirty,
  resolveMusicianFormLoad,
  serializeMusicianDraft,
} from "./musicianFormModel";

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

function load(musicians: readonly unknown[], musicianId: string | null) {
  return resolveMusicianFormLoad({
    musicians,
    presets: MUSICIAN_TEST_PRESETS,
    musicianId,
    reservedIds: ["new"],
  });
}

describe("resolveMusicianFormLoad", () => {
  it("is dirty only after the draft changes", () => {
    const result = load([PLASIL, KRECMER], null);
    if (result.kind !== "ready") throw new Error("expected a ready load");
    const { draft } = result;

    expect(isMusicianFormDirty(null, draft)).toBe(false);
    expect(isMusicianFormDirty(serializeMusicianDraft(draft), draft)).toBe(
      false,
    );
    expect(
      isMusicianFormDirty(serializeMusicianDraft(draft), {
        ...draft,
        firstName: "Pavel",
      }),
    ).toBe(true);
  });

  it("prepares an empty draft for a new musician", () => {
    const result = load([PLASIL, KRECMER], null);
    if (result.kind !== "ready") throw new Error("expected a ready load");

    expect(result.draft).toEqual(
      createEmptyMusicianDraft(result.context.catalog),
    );
    expect(result.context.source).toBeUndefined();
    expect(result.context.existingIds.has("plasil_pavel")).toBe(true);
    expect(result.context.reservedIds.has("new")).toBe(true);
  });

  it("opens an existing musician with its stored values", () => {
    const result = load([PLASIL, KRECMER], "krecmer_matej");
    if (result.kind !== "ready") throw new Error("expected a ready load");

    expect(result.draft).toEqual(result.context.source?.original);
    expect(result.draft.section).toBe("bass");
  });

  it("reports a missing, duplicated or unreadable musician", () => {
    expect(load([PLASIL, KRECMER], "nope")).toEqual({ kind: "notFound" });
    expect(load([PLASIL, PLASIL], "plasil_pavel")).toEqual({
      kind: "unreadable",
      id: "plasil_pavel",
      reasons: ["More than one file uses this id."],
    });
    expect(
      load([PLASIL, { ...KRECMER, group: "talkback" }], "krecmer_matej"),
    ).toEqual({
      kind: "unreadable",
      id: "krecmer_matej",
      reasons: [
        "Section 'talkback' cannot be edited here. Only drums, bass, guitar, keys and vocs can.",
      ],
    });
  });
});
