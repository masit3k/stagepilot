import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LibraryTabs } from "./LibraryTabs";

function countOccurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}

describe("LibraryTabs", () => {
  it("renders Bands and Musicians tabs and marks the active one", () => {
    const html = renderToStaticMarkup(
      <LibraryTabs active="musicians" navigate={() => {}} />,
    );

    expect(html).toContain('aria-label="Library"');
    expect(html).toContain(">Bands<");
    expect(html).toContain(">Musicians<");
    expect(countOccurrences(html, 'aria-current="page"')).toBe(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Musicians</);
  });

  it("marks Bands active on the band list", () => {
    const html = renderToStaticMarkup(
      <LibraryTabs active="bands" navigate={() => {}} />,
    );

    expect(countOccurrences(html, 'aria-current="page"')).toBe(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Bands</);
  });
});
