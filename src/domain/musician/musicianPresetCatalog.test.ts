import { describe, expect, it } from "vitest";
import type { PresetEntity } from "../model/types";
import {
  buildMusicianPresetCatalog,
  findInstrument,
  findMonitor,
  findVocal,
  instrumentOptionGroups,
  isMusicianSection,
  optionLabel,
} from "./musicianPresetCatalog";
import { MUSICIAN_TEST_PRESETS } from "./musicianTestPresets";

const catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS);

describe("musicianPresetCatalog", () => {
  it("classifies presets into instruments, vocals and monitors", () => {
    expect(catalog.vocals.map((p) => p.id).sort()).toEqual([
      "vocal_no_mic",
      "vocal_wired",
      "vocal_wireless",
    ]);
    const instrumentIds = catalog.instruments.map((p) => p.id);
    expect(instrumentIds.some((id) => id.startsWith("vocal_"))).toBe(false);
    expect(instrumentIds).not.toContain("talkback");
    expect(instrumentIds).toContain("ac_guitar");
    expect(instrumentIds).toContain("el_bass_mic");
    expect(catalog.monitors.map((m) => m.id).sort()).toEqual([
      "iem_mono_wired_own",
      "iem_stereo_wired_own",
      "iem_stereo_wireless_own",
      "wedge_foh",
      "wedge_own",
    ]);
  });

  it("recognises exactly the five musician sections", () => {
    for (const ok of ["drums", "bass", "guitar", "keys", "vocs"]) {
      expect(isMusicianSection(ok)).toBe(true);
    }
    for (const bad of ["talkback", "Drums", "", 42, null]) {
      expect(isMusicianSection(bad)).toBe(false);
    }
  });

  it("finds presets through their aliases", () => {
    expect(findInstrument(catalog, "el_bass_xlr")?.id).toBe("el_bass_xlr_amp");
    expect(findInstrument(catalog, "keys_jack")?.id).toBe("keys_stereo_jack");
    expect(findMonitor(catalog, "wedge")?.id).toBe("wedge_foh");
  });

  it("does not find a preset of another kind", () => {
    expect(findInstrument(catalog, "vocal_wired")).toBeUndefined();
    expect(findVocal(catalog, "ac_guitar")).toBeUndefined();
    expect(findMonitor(catalog, "talkback")).toBeUndefined();
    expect(findInstrument(catalog, "talkback")).toBeUndefined();
  });

  it("labels options with the catalog label", () => {
    expect(optionLabel(catalog, "ac_guitar")).toBe("Acoustic guitar");
    expect(optionLabel(catalog, "wedge_foh")).toBe(
      "Wedge monitor (provided by FOH)",
    );
    expect(optionLabel(catalog, "nope")).toBe("nope");
  });

  it("tells identical labels apart by the first input note", () => {
    expect(optionLabel(catalog, "el_bass_xlr_amp")).toBe(
      "Electric bass guitar (XLR out from amp)",
    );
    expect(optionLabel(catalog, "el_bass_xlr_pedalboard")).toBe(
      "Electric bass guitar (XLR out from pedalboard)",
    );
  });

  it("falls back to the id when identical labels share no distinct note", () => {
    const presets: PresetEntity[] = [
      {
        type: "preset",
        id: "x_a",
        label: "Same",
        group: "keys",
        inputs: [{ key: "x_a", label: "A" }],
      },
      {
        type: "preset",
        id: "x_b",
        label: "Same",
        group: "keys",
        inputs: [{ key: "x_b", label: "B" }],
      },
    ];
    const local = buildMusicianPresetCatalog(presets);
    expect(optionLabel(local, "x_a")).toBe("Same (x_a)");
    expect(optionLabel(local, "x_b")).toBe("Same (x_b)");
  });

  it("puts the musician's own section first and sorts options by label", () => {
    const guitar = instrumentOptionGroups(catalog, "guitar");
    expect(guitar.map((g) => g.group)).toEqual(["guitar", "bass", "keys"]);
    expect(guitar[0]?.options.map((o) => o.label)).toEqual([
      "Acoustic guitar",
      "Electric guitar (mic)",
      "Electric guitar (XLR mono)",
    ]);
    for (const section of ["vocs", null] as const) {
      expect(
        instrumentOptionGroups(catalog, section).map((g) => g.group),
      ).toEqual(["bass", "guitar", "keys"]);
    }
  });
});
