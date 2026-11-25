import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MusicianListRow } from "../domain/musician/musicianList";
import { MusicianListBody } from "./LibraryMusiciansPage";

function render(state: Parameters<typeof MusicianListBody>[0]["state"]) {
  return renderToStaticMarkup(
    <MusicianListBody
      state={state}
      navigate={() => {}}
      onNewMusician={() => {}}
    />,
  );
}

function countOccurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}

describe("MusicianListBody", () => {
  it("shows an empty state with a New musician button", () => {
    const html = render({ kind: "ready", rows: [] });

    expect(html).toContain("No musicians yet");
    expect(html).toContain(">New musician<");
  });

  it("lists musicians with their section and an Edit button", () => {
    const rows: readonly MusicianListRow[] = [
      { kind: "ok", id: "plasil_pavel", name: "Plašil Pavel", group: "drums" },
      {
        kind: "ok",
        id: "krecmerova_eliska",
        name: "Krečmerová Eliška",
        group: "vocs",
      },
      {
        kind: "error",
        key: "2",
        name: "—",
        message: "Unreadable musician file",
      },
    ];

    const html = render({ kind: "ready", rows });

    expect(html).toContain("Plašil Pavel");
    expect(html).toContain("DRUMS");
    expect(html).toContain("LEAD VOCS");
    expect(countOccurrences(html, ">Edit<")).toBe(2);
    expect(html).toContain("Unreadable musician file");
  });

  it("shows the backend message when the list cannot be loaded", () => {
    const html = render({
      kind: "error",
      message: "Invalid JSON in C:/x/keys/zidek_jakub.json",
    });

    expect(html).toContain("Invalid JSON in C:/x/keys/zidek_jakub.json");
    expect(html).toContain('role="alert"');
  });
});
