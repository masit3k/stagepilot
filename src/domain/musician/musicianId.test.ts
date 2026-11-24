import { describe, expect, it } from "vitest";
import { deriveMusicianId } from "./musicianId";

describe("deriveMusicianId", () => {
  it("derives the id from the last name, then the first name", () => {
    expect(deriveMusicianId("Magda", "Řehořová")).toBe("rehorova_magda");
    expect(deriveMusicianId("Pavel", "Plašil")).toBe("plasil_pavel");
  });

  it("trims both names before joining them", () => {
    expect(deriveMusicianId("  Magda ", " Řehořová ")).toBe("rehorova_magda");
  });

  it("returns an empty id when no name has a letter or digit", () => {
    expect(deriveMusicianId("—", "!!")).toBe("");
  });
});
