import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MusicianDraftError } from "../../../../../../src/domain/musician/buildMusicianFile";
import {
  type MusicianDraft,
  createEmptyMusicianDraft,
} from "../../../../../../src/domain/musician/musicianDraft";
import {
  type MusicianSection,
  buildMusicianPresetCatalog,
} from "../../../../../../src/domain/musician/musicianPresetCatalog";
import { MUSICIAN_TEST_PRESETS } from "../../../../../../src/domain/musician/musicianTestPresets";
import { MusicianEquipmentSection } from "./MusicianEquipmentSection";

const catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS);

function render(
  section: MusicianSection,
  overrides: Partial<MusicianDraft> = {},
  errors: readonly MusicianDraftError[] = [],
): string {
  const draft = { ...createEmptyMusicianDraft(catalog), section, ...overrides };
  return renderToStaticMarkup(
    <MusicianEquipmentSection
      draft={draft}
      catalog={catalog}
      errors={errors}
      onChange={() => {}}
    />,
  );
}

describe("MusicianEquipmentSection", () => {
  it("shows the kit editor only for the drums section", () => {
    expect(render("drums")).toContain("Kicks");
    expect(render("bass")).not.toContain("Kicks");
  });

  it("lists the own section's instruments first and checks the selected ones", () => {
    const html = render("guitar", { instrumentRefs: ["ac_guitar"] });

    expect(html.indexOf("Acoustic guitar")).toBeGreaterThan(-1);
    expect(html.indexOf("Acoustic guitar")).toBeLessThan(
      html.indexOf("Bass synth"),
    );
    expect(html).toContain(
      '<input type="checkbox" checked="" value="ac_guitar"/>',
    );
    expect(html).toContain('<input type="checkbox" value="el_guitar_mic"/>');
    expect(html).toContain("Electric bass guitar (XLR out from amp)");
    expect(html).toContain("Electric bass guitar (XLR out from pedalboard)");
  });

  it("offers None for the vocal mic and shows field errors", () => {
    const html = render("bass", {}, [
      {
        code: "MONITOR_REQUIRED",
        field: "monitor",
        message: "Choose a monitor.",
      },
    ]);

    expect(html).toContain('<option value="" selected="">None</option>');
    expect(html).toContain(
      "None — the musician does not sing. Projects will not suggest them for vocals.",
    );
    expect(html).toContain('role="alert">Choose a monitor.</span>');
  });
});
