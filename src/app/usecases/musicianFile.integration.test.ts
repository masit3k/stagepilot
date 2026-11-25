import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  createDefaultDrumDefinition,
  parsePersistedDrumDefinition,
} from "../../domain/drums/drumDefinition.js";
import { resolveDrumDefinitionInputs } from "../../domain/drums/resolveDrumDefinitionInputs.js";
import type { DocumentViewModel } from "../../domain/model/types.js";
import {
  buildMusicianDraftContext,
  buildMusicianFile,
} from "../../domain/musician/buildMusicianFile.js";
import { createEmptyMusicianDraft } from "../../domain/musician/musicianDraft.js";
import { MUSICIAN_TEST_PRESETS } from "../../domain/musician/musicianTestPresets.js";
import { buildDocument } from "../../domain/pipeline/buildDocument.js";
import { catalogPathsForRoot } from "../../infra/storage/catalogPaths.js";
import { loadCatalogRepository } from "../../infra/storage/catalogRepository.js";
import { normalizeProject } from "./normalizeProject.js";

const tmpDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tmpDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
  tmpDirs.length = 0;
});

async function makeTempRoot(prefix: string): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tmpDirs.push(root);
  return root;
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

type PersistedMusician = {
  readonly presets: readonly { kind: string; setup?: unknown }[];
};

type Scenario = {
  readonly vm: DocumentViewModel;
  readonly drummerFile: PersistedMusician;
  readonly group: (id: string) => string | undefined;
};

async function setup(): Promise<Scenario> {
  const userDataRoot = await makeTempRoot("stagepilot-musician-editor-");
  const paths = catalogPathsForRoot(userDataRoot);
  const context = buildMusicianDraftContext({
    musicians: [],
    presets: MUSICIAN_TEST_PRESETS,
    reservedIds: ["new"],
  });
  const empty = createEmptyMusicianDraft(context.catalog);

  const magda = buildMusicianFile(
    {
      ...empty,
      firstName: "Magda",
      lastName: "Řehořová",
      section: "vocs",
      gender: "f",
      vocalRef: "vocal_wired",
      monitorRef: "iem_stereo_wireless_own",
      powerSockets: "3",
    },
    context,
  );
  const drummer = buildMusicianFile(
    {
      ...empty,
      firstName: "Petr",
      lastName: "Novák",
      section: "drums",
      kit: {
        ...createDefaultDrumDefinition(),
        kickCount: 2,
        kicks: [
          { in: true, out: true },
          { in: true, out: false },
        ],
        tomCount: 3,
      },
      monitorRef: "wedge_foh",
      powerSockets: "2",
    },
    context,
  );
  if (!magda.ok || !drummer.ok) {
    throw new Error("Editor refused to build a musician file");
  }
  for (const built of [magda, drummer]) {
    await writeJson(
      path.join(paths.musicians, built.section, `${built.id}.json`),
      built.file,
    );
  }

  await writeJson(path.join(paths.bands, "zaskok_band.json"), {
    id: "zaskok_band",
    name: "Zaskok",
    bandLeader: "rehorova_magda",
    defaultLineup: { drums: ["novak_petr"], vocs: ["rehorova_magda"] },
    defaultOverlays: { leadVocals: ["rehorova_magda"], backVocals: [] },
  });
  await writeJson(path.join(paths.templatesNotes, "notes_default_cs.json"), {
    id: "notes_default_cs",
    lang: "cs",
    inputs: [],
    monitors: [],
  });

  const repo = await loadCatalogRepository({ userDataRoot });
  const project = normalizeProject({
    id: "p-zaskok",
    bandRef: "zaskok_band",
    purpose: "generic",
    documentDate: "2026-11-24",
    overlays: { leadVocals: ["rehorova_magda"], backVocals: [] },
  });
  return {
    vm: buildDocument(project, repo),
    drummerFile: drummer.file as PersistedMusician,
    group: (id) => repo.getMusician(id)?.group,
  };
}

describe("musician files written by the editor", () => {
  let scenario: Scenario;

  beforeEach(async () => {
    scenario = await setup();
  });

  it("a new singer written by the editor gets an input, a monitor and a power badge in the document", () => {
    const { vm, group } = scenario;

    expect(group("rehorova_magda")).toBe("vocs");
    expect(
      vm.inputs.some(
        (input) =>
          input.ownerMusicianId === "rehorova_magda" && input.group === "vocs",
      ),
    ).toBe(true);
    expect(vm.monitors.map((monitor) => monitor.id)).toContain(
      "rehorova_magda:iem_stereo_wireless_own",
    );
    expect(vm.stageplan.powerByRole.vocs).toEqual({
      hasPowerBadge: true,
      powerBadgeText: "3x 230 V",
    });
  });

  it("a new drummer's kit is read by the loader and builds the drum rows", () => {
    const { vm, drummerFile } = scenario;
    const persisted = drummerFile.presets.find(
      (item) => item.kind === "drum_setup",
    );
    const expectedRows = resolveDrumDefinitionInputs(
      parsePersistedDrumDefinition(persisted?.setup),
    );

    const drumRows = vm.inputs.filter(
      (input) =>
        input.ownerMusicianId === "novak_petr" && input.group === "drums",
    );

    expect(drumRows.length).toBe(expectedRows.length);
    expect(vm.stageplan.powerByRole.drums?.powerBadgeText).toBe("2x 230 V");
  });
});
