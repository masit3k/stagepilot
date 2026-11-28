import { describe, expect, it } from "vitest";
import type { LineupMap } from "../../../projectRules";
import { removeDroppedVocalistsFromLineup } from "./removeDroppedVocalistsFromLineup";

describe("removeDroppedVocalistsFromLineup", () => {
  it("removes a demoted lead from the vocs slots", () => {
    const lineup: LineupMap = {
      bass: { musicianId: "bass-1" },
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1", "voc-2"],
      previousBackIds: [],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("keeps a demoted lead who sits on an instrument slot", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["bass-1"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("removes a demoted lead only from the vocs slots when she also plays", () => {
    const lineup: LineupMap = {
      keys: [{ musicianId: "voc-1" }],
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: [],
      nextLeadIds: ["voc-2"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-2" }]);
    expect(next.keys).toBe(lineup.keys);
  });

  it("keeps a demoted lead who moves into back vocals in the same save", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1", "voc-2"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: ["voc-2"],
      }),
    ).toBe(lineup);
  });

  it("keeps the presetOverride of the remaining vocs slots", () => {
    const lineup: LineupMap = {
      vocs: [
        {
          musicianId: "voc-1",
          presetOverride: { inputs: { remove: ["voc_input"] } },
        },
        { musicianId: "voc-2" },
      ],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1", "voc-2"],
      previousBackIds: [],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([
      {
        musicianId: "voc-1",
        presetOverride: { inputs: { remove: ["voc_input"] } },
      },
    ]);
  });

  it("returns the same lineup when nobody dropped out", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: [" voc-1 ", ""],
        previousBackIds: ["voc-2"],
        nextLeadIds: ["voc-1"],
        nextBackIds: ["voc-2"],
      }),
    ).toBe(lineup);
  });

  it("leaves an empty vocs role when the only vocalist is demoted", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: [],
      nextLeadIds: [],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("handles a vocs role stored as a single slot", () => {
    const lineup: LineupMap = {
      vocs: { musicianId: "voc-1" },
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: [],
        nextLeadIds: [],
        nextBackIds: [],
      }).vocs,
    ).toEqual([]);
  });

  it("removes a vocalist dropped from back vocals from the vocs slots", () => {
    // R9: zrcadlo R1 pro BACK VOCS.
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: ["voc-2"],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("keeps a back vocalist who moves into the lead in the same save", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: ["voc-2"],
        nextLeadIds: ["voc-1", "voc-2"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("keeps a playing member who is removed from back vocals", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: ["bass-1"],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("leaves a vocs member who was in neither selection untouched", () => {
    // R9: sloty `vocs` se nečistí plošně, jen o toho, kdo právě vypadl.
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });
});
