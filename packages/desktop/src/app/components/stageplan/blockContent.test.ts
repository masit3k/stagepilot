import { describe, expect, it } from "vitest";
import { formatScale, formatZone } from "./blockContent";

describe("formatZone", () => {
  it("uses a decimal point, because the interface is English (R14)", () => {
    expect(formatZone(2.8, 1.6)).toBe("2.8 m × 1.6 m");
  });
});

describe("formatScale", () => {
  it("rounds the scale to one decimal", () => {
    expect(formatScale(12.885)).toBe("12.9 mm/m");
  });
});
