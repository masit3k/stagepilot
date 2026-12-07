import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { createDefaultDrumDefinition } from "../../../../../src/domain/drums/drumDefinition";
import {
  buildMusicianDraftContext,
  buildMusicianFile,
} from "../../../../../src/domain/musician/buildMusicianFile";
import type { MusicianDraft } from "../../../../../src/domain/musician/musicianDraft";
import { MUSICIAN_TEST_PRESETS } from "../../../../../src/domain/musician/musicianTestPresets";
import { readMusicianFile } from "../../../../../src/domain/musician/readMusicianFile";
import { describeApiError } from "./bandsApi";
import { loadMusicianLibrary, saveMusicianDraft } from "./musiciansApi";

const invokeMock = vi.mocked(invoke);

const CONTEXT = buildMusicianDraftContext({
  musicians: [],
  presets: MUSICIAN_TEST_PRESETS,
  reservedIds: ["new"],
});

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

function commandsCalled(): string[] {
  return invokeMock.mock.calls.map((call) => call[0]);
}

function argsOf(callIndex: number): Record<string, unknown> {
  const args = invokeMock.mock.calls[callIndex]?.[1];
  if (
    !args ||
    Array.isArray(args) ||
    args instanceof ArrayBuffer ||
    args instanceof Uint8Array
  ) {
    throw new Error(`invoke call ${callIndex} has no object arguments`);
  }
  return args;
}

function writtenJson(callIndex: number): string {
  const json = argsOf(callIndex).json;
  if (typeof json !== "string")
    throw new Error("json argument is not a string");
  return json;
}

beforeEach(() => {
  invokeMock.mockReset();
});

describe("loadMusicianLibrary", () => {
  it("loads the raw musicians and the preset catalog", async () => {
    invokeMock.mockImplementation(async (command) =>
      command === "list_catalog_musicians"
        ? [{ id: "plasil_pavel" }]
        : MUSICIAN_TEST_PRESETS,
    );

    const library = await loadMusicianLibrary();

    expect(library).toEqual({
      musicians: [{ id: "plasil_pavel" }],
      presets: MUSICIAN_TEST_PRESETS,
    });
    expect([...commandsCalled()].sort()).toEqual([
      "list_catalog_musicians",
      "list_presets",
    ]);
  });

  it("fails to load when one musician file is broken", async () => {
    const failure = {
      code: "MUSICIAN_LIST_FAILED",
      message: "Invalid JSON in C:/x/keys/zidek_jakub.json",
    };
    invokeMock.mockImplementation(async (command) => {
      if (command === "list_catalog_musicians") throw failure;
      return MUSICIAN_TEST_PRESETS;
    });

    const error = await loadMusicianLibrary().then(
      () => null,
      (caught: unknown) => caught,
    );

    expect(error).not.toBeNull();
    expect(describeApiError(error).message).toBe(failure.message);
  });
});

describe("saveMusicianDraft", () => {
  it("does not call the backend for an invalid draft", async () => {
    const result = await saveMusicianDraft(magda({ firstName: "" }), CONTEXT);

    expect(result.ok).toBe(false);
    if (result.ok || result.kind !== "invalid") {
      throw new Error("expected an invalid result");
    }
    expect(result.errors.map((error) => error.code)).toContain(
      "FIRST_NAME_REQUIRED",
    );
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("writes a new musician with expectNew and the domain JSON", async () => {
    invokeMock.mockResolvedValueOnce(undefined);

    const result = await saveMusicianDraft(magda(), CONTEXT);

    expect(result).toEqual({ ok: true, musicianId: "rehorova_magda" });
    expect(commandsCalled()).toEqual(["write_musician"]);
    expect(argsOf(0).musicianId).toBe("rehorova_magda");
    expect(argsOf(0).expectNew).toBe(true);
    const json = writtenJson(0);
    const built = buildMusicianFile(magda(), CONTEXT);
    if (!built.ok) throw new Error("domain rejected the draft");
    expect(json.endsWith("\n")).toBe(true);
    expect(JSON.parse(json)).toEqual(built.file);
  });

  it("writes an edited musician without expectNew", async () => {
    invokeMock.mockResolvedValueOnce(undefined);
    const opened = readMusicianFile(KRECMER, CONTEXT.catalog);
    if (!opened.ok) throw new Error("fixture does not open");
    const { source } = opened;
    const context = buildMusicianDraftContext({
      musicians: [KRECMER],
      presets: MUSICIAN_TEST_PRESETS,
      reservedIds: ["new"],
      source,
    });

    const result = await saveMusicianDraft(
      { ...source.original, monitorRef: "wedge_foh" },
      context,
    );

    expect(result).toEqual({ ok: true, musicianId: "krecmer_matej" });
    expect(argsOf(0).expectNew).toBe(false);
    expect(argsOf(0).musicianId).toBe("krecmer_matej");
    expect(JSON.parse(writtenJson(0)).contactRef).toBe("krecmer_matej");
  });

  it("maps MUSICIAN_EXISTS to an error at the name", async () => {
    invokeMock.mockRejectedValueOnce({
      code: "MUSICIAN_EXISTS",
      message: "A musician already exists at …",
    });

    const result = await saveMusicianDraft(magda(), CONTEXT);

    expect(result).toEqual({
      ok: false,
      kind: "musicianExists",
      errors: [
        {
          code: "MUSICIAN_EXISTS",
          field: "name",
          message: "A musician with this name already exists.",
        },
      ],
    });
  });

  it("maps a backend failure to writeFailed", async () => {
    const message =
      "Musician file C:/x/vocs/rehorova_magda.json was not found.";
    invokeMock.mockRejectedValueOnce({ code: "MUSICIAN_NOT_FOUND", message });

    const result = await saveMusicianDraft(magda(), CONTEXT);

    expect(result).toEqual({ ok: false, kind: "writeFailed", message });
  });
});
