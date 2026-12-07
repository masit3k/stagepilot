import { describe, expect, it } from "vitest";
import { resolveMusicianDisplayName } from "../ui/musicianDisplayName";
import { buildMusicianListRows } from "./musicianList";

const VALUES: readonly unknown[] = [
  {
    id: "krecmerova_eliska",
    firstName: "Eliška",
    lastName: "Krečmerová",
    group: "vocs",
  },
  {
    id: "plasil_pavel",
    firstName: "Pavel",
    lastName: "Plašil",
    group: "drums",
  },
  {
    id: "holoubek_lukas",
    firstName: "Lukáš",
    lastName: "Holoubek",
    group: "vocs",
  },
];

describe("buildMusicianListRows", () => {
  it("orders rows by section, then by name", () => {
    const ids = buildMusicianListRows(VALUES).map((row) =>
      row.kind === "ok" ? row.id : row.key,
    );

    expect(ids).toEqual([
      "plasil_pavel",
      "holoubek_lukas",
      "krecmerova_eliska",
    ]);
  });

  it("labels a row Last name First name", () => {
    const row = buildMusicianListRows(VALUES).find(
      (r) => r.kind === "ok" && r.id === "plasil_pavel",
    );

    expect(row?.name).toBe("Plašil Pavel");
  });

  it("falls back to the id when the names are missing", () => {
    const [row] = buildMusicianListRows([{ id: "novak_petr", group: "drums" }]);

    expect(row?.name).toBe(
      resolveMusicianDisplayName({ musicianId: "novak_petr" }),
    );
  });

  it("marks values without an id or with an unknown section as unreadable", () => {
    const rows = buildMusicianListRows([
      { firstName: "X", group: "vocs" },
      { id: "tb", firstName: "T", lastName: "B", group: "talkback" },
      { id: "y", group: "singer" },
    ]);

    expect(rows.map((row) => row.kind)).toEqual(["ok", "error", "error"]);
    expect(rows[0]).toMatchObject({ kind: "ok", id: "tb", group: "talkback" });
    for (const row of rows.slice(1)) {
      expect(row).toMatchObject({
        kind: "error",
        message: "Unreadable musician file",
      });
    }
  });
});
