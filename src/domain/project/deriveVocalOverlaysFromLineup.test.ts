import { describe, expect, it } from "vitest";
import { deriveVocalOverlaysFromLineup } from "./deriveVocalOverlaysFromLineup.js";

/** Ověřeno proti katalogu presetů: kdo nese preset s `capabilities: ["vocal"]`. */
const SINGERS = new Set([
  "krecmer_matej",
  "ernst_filip",
  "plasil_pavel",
  "cetel_tomas",
  "mludek_tomas",
  "zidek_jakub",
  "holoubek_lukas",
  "krecmerova_eliska",
  "mimrova_zuzana",
  "starkova_danka",
]);

const canSing = (musicianId: string): boolean => SINGERS.has(musicianId);

describe("deriveVocalOverlaysFromLineup", () => {
  it("without a previous state, puts every singing lineup member into back vocals", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: [
        "plasil_pavel",
        "krecmer_matej",
        "pisa_karel",
        "zidek_jakub",
        "krecmerova_eliska",
      ],
      leadVocalIds: ["krecmerova_eliska"],
      canSing,
    });

    expect(result.backVocalIds).toEqual([
      "plasil_pavel",
      "krecmer_matej",
      "zidek_jakub",
    ]);
    expect(result.leadVocalIds).toEqual(["krecmerova_eliska"]);
  });

  it("drops a musician who left the lineup and skips the non-singing replacement", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: [
        "skalicka_vit",
        "krecmer_matej",
        "pisa_karel",
        "zidek_jakub",
        "krecmerova_eliska",
      ],
      leadVocalIds: ["krecmerova_eliska"],
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej", "zidek_jakub"]);
  });

  it("never lists a lead vocalist among the back vocals", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "cetel_tomas", "mludek_tomas"],
      leadVocalIds: ["cetel_tomas"],
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej", "mludek_tomas"]);
  });

  it("is idempotent — a second pass over derived overlays changes nothing", () => {
    const lineupMusicianIds = [
      "plasil_pavel",
      "krecmer_matej",
      "pisa_karel",
      "zidek_jakub",
      "krecmerova_eliska",
    ];
    const first = deriveVocalOverlaysFromLineup({
      lineupMusicianIds,
      leadVocalIds: ["krecmerova_eliska"],
      canSing,
    });
    const second = deriveVocalOverlaysFromLineup({
      lineupMusicianIds,
      leadVocalIds: first.leadVocalIds,
      backVocalIds: first.backVocalIds,
      canSing,
    });

    expect(second.backVocalIds).toEqual(first.backVocalIds);
    expect(second.leadVocalIds).toEqual(first.leadVocalIds);
    expect(second.didChange).toBe(false);
  });

  it("reports didChange when the previous back vocals differ from the derived set", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "cetel_tomas"],
      leadVocalIds: [],
      backVocalIds: ["krecmer_matej"],
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej", "cetel_tomas"]);
    expect(result.didChange).toBe(true);
  });

  it("keeps the order of the previous back vocal selection", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["plasil_pavel", "krecmer_matej", "zidek_jakub"],
      leadVocalIds: [],
      backVocalIds: ["plasil_pavel", "zidek_jakub", "krecmer_matej"],
      canSing,
    });

    expect(result.backVocalIds).toEqual([
      "plasil_pavel",
      "zidek_jakub",
      "krecmer_matej",
    ]);
    expect(result.didChange).toBe(false);
  });

  it("appends newly eligible singers in lineup order after the kept selection", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: [
        "plasil_pavel",
        "krecmer_matej",
        "cetel_tomas",
        "zidek_jakub",
      ],
      leadVocalIds: [],
      backVocalIds: ["zidek_jakub", "skalicka_vit", "plasil_pavel"],
      canSing,
    });

    expect(result.backVocalIds).toEqual([
      "zidek_jakub",
      "plasil_pavel",
      "krecmer_matej",
      "cetel_tomas",
    ]);
    expect(result.didChange).toBe(true);
  });

  it("drops a lead vocalist who is no longer in the lineup", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "cetel_tomas"],
      leadVocalIds: ["mimrova_zuzana"],
      canSing,
    });

    expect(result.leadVocalIds).toEqual([]);
    expect(result.backVocalIds).toEqual(["krecmer_matej", "cetel_tomas"]);
  });

  it("ignores blank and duplicated lineup entries", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["", "krecmer_matej", " ", "krecmer_matej"],
      leadVocalIds: [],
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });
});

describe("deriveVocalOverlaysFromLineup with the state before the change", () => {
  it("appends a singer who joined the lineup after the kept selection", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: [
        "plasil_pavel",
        "krecmer_matej",
        "zidek_jakub",
        "krecmerova_eliska",
      ],
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: ["krecmer_matej"],
      previous: {
        lineupMusicianIds: [
          "plasil_pavel",
          "krecmer_matej",
          "krecmerova_eliska",
        ],
        leadVocalIds: ["krecmerova_eliska"],
      },
      canSing,
    });

    // plasil_pavel zpívá a v sestavě byl i předtím: uživatel ho z back odebral.
    expect(result.backVocalIds).toEqual(["krecmer_matej", "zidek_jakub"]);
    expect(result.didChange).toBe(true);
  });

  it("never brings back a singer the user removed while the lineup stayed the same", () => {
    const lineup = ["plasil_pavel", "krecmer_matej", "zidek_jakub"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["zidek_jakub"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
    expect(result.didChange).toBe(false);
  });

  it("drops a back vocalist who left the lineup", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["plasil_pavel", "zidek_jakub"],
      leadVocalIds: [],
      backVocalIds: ["krecmer_matej", "zidek_jakub"],
      previous: {
        lineupMusicianIds: ["plasil_pavel", "krecmer_matej", "zidek_jakub"],
        leadVocalIds: [],
      },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
    expect(result.didChange).toBe(true);
  });

  it("keeps a non-singing member the user picked by hand", () => {
    const lineup = ["pisa_karel", "krecmer_matej"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["pisa_karel"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["pisa_karel"]);
    expect(result.didChange).toBe(false);
  });

  it("does not append a non-singer who joined the lineup", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "pisa_karel"],
      leadVocalIds: [],
      backVocalIds: ["krecmer_matej"],
      previous: { lineupMusicianIds: ["krecmer_matej"], leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("appends a demoted lead who stays in the lineup and sings", () => {
    const lineup = ["krecmer_matej", "krecmerova_eliska"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: [],
      previous: { lineupMusicianIds: lineup, leadVocalIds: ["krecmer_matej"] },
      canSing,
    });

    expect(result.leadVocalIds).toEqual(["krecmerova_eliska"]);
    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("does not append a demoted lead who cannot sing", () => {
    const lineup = ["pisa_karel", "krecmerova_eliska"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: [],
      previous: { lineupMusicianIds: lineup, leadVocalIds: ["pisa_karel"] },
      canSing,
    });

    expect(result.backVocalIds).toEqual([]);
  });

  it("does not append a joining singer who is a lead vocalist", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "mimrova_zuzana"],
      leadVocalIds: ["mimrova_zuzana"],
      backVocalIds: ["krecmer_matej"],
      previous: { lineupMusicianIds: ["krecmer_matej"], leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("leaves out a demoted lead who also left the lineup", () => {
    // Stav po R1: vyřazená lead ze slotu `vocs` už v sestavě není.
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "mimrova_zuzana"],
      leadVocalIds: ["mimrova_zuzana"],
      backVocalIds: ["krecmer_matej"],
      previous: {
        lineupMusicianIds: ["krecmer_matej", "krecmerova_eliska"],
        leadVocalIds: ["krecmerova_eliska"],
      },
      canSing,
    });

    expect(result.leadVocalIds).toEqual(["mimrova_zuzana"]);
    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("only intersects when the previous state equals the current one", () => {
    const lineup = ["plasil_pavel", "krecmer_matej", "zidek_jakub"];
    const previous = {
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmer_matej"],
    };
    const stale = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmer_matej"],
      backVocalIds: [
        "krecmer_matej",
        "cetel_tomas",
        "zidek_jakub",
        "plasil_pavel",
      ],
      previous,
      canSing,
    });
    const clean = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmer_matej"],
      backVocalIds: ["zidek_jakub", "plasil_pavel"],
      previous,
      canSing,
    });

    expect(stale.backVocalIds).toEqual(["zidek_jakub", "plasil_pavel"]);
    expect(stale.didChange).toBe(true);
    expect(clean.backVocalIds).toEqual(["zidek_jakub", "plasil_pavel"]);
    expect(clean.didChange).toBe(false);
  });

  it("dedupes blank and duplicated stored back vocal ids", () => {
    const lineup = ["krecmer_matej", "zidek_jakub"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["", "zidek_jakub", " ", "zidek_jakub"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
  });
});
