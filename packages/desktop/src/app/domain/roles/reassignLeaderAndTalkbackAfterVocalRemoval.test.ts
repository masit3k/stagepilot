import { describe, expect, it } from "vitest";
import type { LineupMap } from "../../../projectRules";
import { reassignLeaderAndTalkbackAfterVocalRemoval } from "./reassignLeaderAndTalkbackAfterVocalRemoval";

/** `voc-2` sedí jen na slotu `vocs` a uložení výběru ji ze sestavy vyřadilo (R1, R9). */
const BEFORE: LineupMap = {
  bass: [{ musicianId: "bass-1" }],
  vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
};
const AFTER: LineupMap = {
  bass: [{ musicianId: "bass-1" }],
  vocs: [{ musicianId: "voc-1" }],
};
const BAND = { bandLeader: "bass-1", defaultContactId: "voc-1" };

describe("reassignLeaderAndTalkbackAfterVocalRemoval", () => {
  it("keeps the leader and the talkback when neither of them left the lineup", () => {
    const talkback = { mode: "assigned" as const, ownerId: "voc-1" };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-1",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("voc-1");
    expect(result.talkback).toBe(talkback);
  });

  it("hands the leader to the band's leader when the leader left", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
  });

  it("falls back to the contact when the band's leader is not in the lineup", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: { bandLeader: "voc-3", defaultContactId: "voc-1" },
    });

    expect(result.bandLeaderId).toBe("voc-1");
  });

  it("falls back to the first lineup member without band defaults", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: null,
    });

    expect(result.bandLeaderId).toBe("bass-1");
  });

  it("moves an explicitly assigned talkback onto the new leader", () => {
    // Spec R7: talkback spadne na kapelníka i při výslovném výběru a zůstane výslovný.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "bass-1",
      talkback: { mode: "assigned", ownerId: "bass-1" },
    });
  });

  it("moves the talkback onto the leader who stays when only the talkback owner left", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-1" },
    });
  });

  it("keeps a leader and talkback owner who still plays an instrument", () => {
    // Spec R7: kdo vypadl z vokálů, ale dál hraje, zůstává kapelníkem i vlastníkem.
    const talkback = { mode: "assigned" as const, ownerId: "voc-2" };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: {
        keys: [{ musicianId: "voc-2" }],
        vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
      },
      nextLineup: {
        keys: [{ musicianId: "voc-2" }],
        vocs: [{ musicianId: "voc-1" }],
      },
      bandLeaderId: "voc-2",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("voc-2");
    expect(result.talkback).toBe(talkback);
  });

  it("keeps an explicit talkback none", () => {
    const talkback = { mode: "none" as const, ownerId: null };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
    expect(result.talkback).toBe(talkback);
  });

  it("leaves a project without a talkback key without one", () => {
    // Ruling 16: výslovný výběr, který uživatel neudělal, nevzniká.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
    expect(result.talkback).toBeUndefined();
  });

  it("leaves no leader and no talkback when the lineup ends up empty", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: { vocs: [{ musicianId: "voc-1" }] },
      nextLineup: { vocs: [] },
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-1" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "",
      talkback: { mode: "none", ownerId: null },
    });
  });

  it("keeps a stale leader this save did not drop and gives the talkback to nobody", () => {
    // Ruling 14: R7 spouští jen vyřazení kapelníka; talkback mimo sestavu nepřesouvá.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-3",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "voc-3",
      talkback: { mode: "none", ownerId: null },
    });
  });
});
