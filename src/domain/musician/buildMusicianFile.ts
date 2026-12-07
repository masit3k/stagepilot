import {
  type DrumDefinition,
  normalizeDrumDefinition,
} from "../drums/drumDefinition.js";
import { validateDrumDefinition } from "../drums/validateDrumDefinition.js";
import type { Preset, PresetEntity } from "../model/types.js";
import type { MusicianDraft } from "./musicianDraft.js";
import { deriveMusicianId } from "./musicianId.js";
import {
  type MusicianPresetCatalog,
  type MusicianSection,
  buildMusicianPresetCatalog,
  findInstrument,
  findMonitor,
  findVocal,
  optionLabel,
} from "./musicianPresetCatalog.js";
import type { MusicianSource } from "./readMusicianFile.js";

export type MusicianDraftField =
  | "name"
  | "firstName"
  | "lastName"
  | "section"
  | "kit"
  | "instruments"
  | "vocal"
  | "monitor"
  | "powerSockets";

export type MusicianDraftErrorCode =
  | "FIRST_NAME_REQUIRED"
  | "LAST_NAME_REQUIRED"
  | "ID_EMPTY"
  | "ID_RESERVED"
  | "MUSICIAN_EXISTS"
  | "SECTION_REQUIRED"
  | "KIT_INVALID"
  | "PRESET_UNKNOWN"
  | "INSTRUMENT_DUPLICATE"
  | "SETUP_GROUP_CONFLICT"
  | "INPUT_KEY_CONFLICT"
  | "ADDITION_WITHOUT_PRIMARY"
  | "OWN_INSTRUMENT_REQUIRED"
  | "VOCAL_REQUIRED"
  | "MONITOR_REQUIRED"
  | "POWER_SOCKETS_INVALID"
  | "SECTION_LOCKED";

export type MusicianDraftError = {
  readonly code: MusicianDraftErrorCode;
  readonly field: MusicianDraftField;
  readonly message: string;
};

export type MusicianDraftContext = {
  readonly catalog: MusicianPresetCatalog;
  /** Id všech muzikantů knihovny malými písmeny (Ruling 16). */
  readonly existingIds: ReadonlySet<string>;
  readonly reservedIds: ReadonlySet<string>;
  /** Nastaveno při úpravě existujícího souboru (R10). */
  readonly source?: MusicianSource;
};

export type MusicianFile = Readonly<Record<string, unknown>>;

export type BuildMusicianFileResult =
  | {
      readonly ok: true;
      readonly id: string;
      readonly section: MusicianSection;
      readonly file: MusicianFile;
    }
  | { readonly ok: false; readonly errors: readonly MusicianDraftError[] };

const POWER_VOLTAGE = 230;
const MIN_SOCKETS = 1;
const MAX_SOCKETS = 12;
const OWN_INSTRUMENT_SECTIONS: readonly MusicianSection[] = [
  "bass",
  "guitar",
  "keys",
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readExistingId(value: unknown): string | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const id = value.id.trim().toLowerCase();
  return id === "" ? null : id;
}

export function buildMusicianDraftContext(args: {
  readonly musicians: readonly unknown[];
  readonly presets: readonly PresetEntity[];
  readonly reservedIds?: readonly string[];
  readonly source?: MusicianSource;
}): MusicianDraftContext {
  const existing = args.musicians
    .map(readExistingId)
    .filter((id): id is string => id !== null);
  return {
    catalog: buildMusicianPresetCatalog(args.presets),
    existingIds: new Set(existing),
    reservedIds: new Set(
      (args.reservedIds ?? []).map((id) => id.trim().toLowerCase()),
    ),
    ...(args.source ? { source: args.source } : {}),
  };
}

function error(
  code: MusicianDraftErrorCode,
  field: MusicianDraftField,
  message: string,
): MusicianDraftError {
  return { code, field, message };
}

function collectNameErrors(draft: MusicianDraft): MusicianDraftError[] {
  const errors: MusicianDraftError[] = [];
  if (draft.firstName.trim() === "") {
    errors.push(
      error("FIRST_NAME_REQUIRED", "firstName", "First name is required."),
    );
  }
  if (draft.lastName.trim() === "") {
    errors.push(
      error("LAST_NAME_REQUIRED", "lastName", "Last name is required."),
    );
  }
  return errors;
}

function collectIdErrors(
  draft: MusicianDraft,
  context: MusicianDraftContext,
): MusicianDraftError[] {
  if (draft.firstName.trim() === "" || draft.lastName.trim() === "") return [];
  const id = deriveMusicianId(draft.firstName, draft.lastName);
  if (id === "") {
    return [
      error(
        "ID_EMPTY",
        "name",
        "The name must contain at least one letter or digit (a–z, 0–9).",
      ),
    ];
  }
  if (context.reservedIds.has(id)) {
    return [
      error(
        "ID_RESERVED",
        "name",
        "This name cannot be used because it produces a reserved id.",
      ),
    ];
  }
  if (context.existingIds.has(id)) {
    return [
      error(
        "MUSICIAN_EXISTS",
        "name",
        "A musician with this name already exists.",
      ),
    ];
  }
  return [];
}

function collectSectionErrors(draft: MusicianDraft): MusicianDraftError[] {
  return draft.section === null
    ? [error("SECTION_REQUIRED", "section", "Choose a section.")]
    : [];
}

function collectKitErrors(draft: MusicianDraft): MusicianDraftError[] {
  if (draft.section !== "drums") return [];
  return validateDrumDefinition(normalizeDrumDefinition(draft.kit)).map(
    (issue) => error("KIT_INVALID", "kit", issue.message),
  );
}

function unknownRef(
  field: "instruments" | "vocal" | "monitor",
  ref: string,
): MusicianDraftError {
  return error(
    "PRESET_UNKNOWN",
    field,
    `Preset '${ref}' is not in the preset catalog.`,
  );
}

function collectPresetRefErrors(
  draft: MusicianDraft,
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const errors: MusicianDraftError[] = [];
  for (const ref of draft.instrumentRefs) {
    if (!findInstrument(catalog, ref))
      errors.push(unknownRef("instruments", ref));
  }
  if (draft.vocalRef !== null && !findVocal(catalog, draft.vocalRef)) {
    errors.push(unknownRef("vocal", draft.vocalRef));
  }
  if (draft.monitorRef !== null && !findMonitor(catalog, draft.monitorRef)) {
    errors.push(unknownRef("monitor", draft.monitorRef));
  }
  return errors;
}

function collectDuplicateErrors(
  refs: readonly string[],
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const errors: MusicianDraftError[] = [];
  const seen = new Set<string>();
  const reported = new Set<string>();
  for (const ref of refs) {
    const preset = findInstrument(catalog, ref);
    if (!preset) continue;
    if (seen.has(preset.id) && !reported.has(preset.id)) {
      reported.add(preset.id);
      errors.push(
        error(
          "INSTRUMENT_DUPLICATE",
          "instruments",
          `'${optionLabel(catalog, preset.id)}' is selected more than once.`,
        ),
      );
    }
    seen.add(preset.id);
  }
  return errors;
}

function sharesInputKey(a: Preset, b: Preset): boolean {
  const keys = new Set(a.inputs.map((input) => input.key));
  return b.inputs.some((input) => keys.has(input.key));
}

function collectPairErrors(
  presets: readonly Preset[],
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const errors: MusicianDraftError[] = [];
  for (let i = 0; i < presets.length; i++) {
    for (let j = i + 1; j < presets.length; j++) {
      const a = presets[i];
      const b = presets[j];
      if (a.id === b.id) continue;
      const labels = `'${optionLabel(catalog, a.id)}' and '${optionLabel(catalog, b.id)}'`;
      if (a.setupGroup && a.setupGroup === b.setupGroup) {
        errors.push(
          error(
            "SETUP_GROUP_CONFLICT",
            "instruments",
            `${labels} are alternatives. Choose one.`,
          ),
        );
      } else if (sharesInputKey(a, b)) {
        errors.push(
          error(
            "INPUT_KEY_CONFLICT",
            "instruments",
            `${labels} use the same input. Choose one.`,
          ),
        );
      }
    }
  }
  return errors;
}

function collectAdditionErrors(
  instruments: readonly Preset[],
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const errors: MusicianDraftError[] = [];
  for (const preset of instruments) {
    if (preset.presetRole !== "addition") continue;
    const hasPrimary = instruments.some(
      (other) =>
        other.group === preset.group && other.presetRole !== "addition",
    );
    if (!hasPrimary) {
      errors.push(
        error(
          "ADDITION_WITHOUT_PRIMARY",
          "instruments",
          `'${optionLabel(catalog, preset.id)}' can only be added together with another ${preset.group} instrument.`,
        ),
      );
    }
  }
  return errors;
}

/** Pravidla výběru R7 nad nástroji a vokálem; sdílí je čtení souboru (Task 3). */
export function collectSelectionErrors(
  selection: {
    readonly instrumentRefs: readonly string[];
    readonly vocalRef: string | null;
  },
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const instruments = selection.instrumentRefs
    .map((ref) => findInstrument(catalog, ref))
    .filter((preset): preset is Preset => preset !== undefined);
  const vocal =
    selection.vocalRef === null
      ? undefined
      : findVocal(catalog, selection.vocalRef);
  return [
    ...collectDuplicateErrors(selection.instrumentRefs, catalog),
    ...collectPairErrors(
      vocal ? [...instruments, vocal] : instruments,
      catalog,
    ),
    ...collectAdditionErrors(instruments, catalog),
  ];
}

function collectOwnInstrumentErrors(
  draft: MusicianDraft,
  catalog: MusicianPresetCatalog,
): MusicianDraftError[] {
  const section = draft.section;
  if (section === null || !OWN_INSTRUMENT_SECTIONS.includes(section)) return [];
  const hasOwn = draft.instrumentRefs.some((ref) => {
    const preset = findInstrument(catalog, ref);
    return preset?.group === section && preset.presetRole !== "addition";
  });
  return hasOwn
    ? []
    : [
        error(
          "OWN_INSTRUMENT_REQUIRED",
          "instruments",
          `A ${section} musician needs at least one ${section} instrument.`,
        ),
      ];
}

function collectVocalErrors(draft: MusicianDraft): MusicianDraftError[] {
  return draft.section === "vocs" && draft.vocalRef === null
    ? [
        error(
          "VOCAL_REQUIRED",
          "vocal",
          "A lead vocalist needs a vocal mic (no mic, wired or wireless).",
        ),
      ]
    : [];
}

function collectMonitorErrors(draft: MusicianDraft): MusicianDraftError[] {
  return draft.monitorRef === null
    ? [error("MONITOR_REQUIRED", "monitor", "Choose a monitor.")]
    : [];
}

/** `null` = nevyplněno; `NaN` = neplatný text (Ruling 13). */
function parseSockets(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  const value = Number(trimmed);
  return value >= MIN_SOCKETS && value <= MAX_SOCKETS ? value : Number.NaN;
}

function collectPowerErrors(draft: MusicianDraft): MusicianDraftError[] {
  return Number.isNaN(parseSockets(draft.powerSockets))
    ? [
        error(
          "POWER_SOCKETS_INVALID",
          "powerSockets",
          "Power sockets must be a whole number from 1 to 12, or empty.",
        ),
      ]
    : [];
}

/** Ruling 11: kanonický tvar sady pro zápis (bez null, pořadí klíčů jako createDefaultDrumDefinition). */
export function toPersistedDrumSetup(
  kit: DrumDefinition,
): Record<string, unknown> {
  return {
    kickCount: kit.kickCount,
    kicks: kit.kicks
      .slice(0, kit.kickCount)
      .map((kick) => (kick ? { in: kick.in, out: kick.out } : kick)),
    snareCount: kit.snareCount,
    snares: kit.snares
      .slice(0, kit.snareCount)
      .map((snare) =>
        snare ? { top: snare.top, bottom: snare.bottom } : snare,
      ),
    hasHiHat: kit.hasHiHat,
    tomCount: kit.tomCount,
    floorCount: kit.floorCount,
    hasOverheads: kit.hasOverheads,
    pad: { ...kit.pad },
    tracks: { enabled: kit.tracks.enabled },
  };
}

function composePresets(
  draft: MusicianDraft,
  section: MusicianSection,
): Record<string, unknown>[] {
  const items: Record<string, unknown>[] = [];
  if (section === "drums") {
    items.push({ kind: "drum_setup", setup: toPersistedDrumSetup(draft.kit) });
  }
  for (const ref of draft.instrumentRefs) items.push({ kind: "preset", ref });
  if (draft.vocalRef !== null)
    items.push({ kind: "preset", ref: draft.vocalRef });
  if (draft.monitorRef !== null)
    items.push({ kind: "monitor", ref: draft.monitorRef });
  return items;
}

function composeNewFile(
  draft: MusicianDraft,
  section: MusicianSection,
  id: string,
): MusicianFile {
  const sockets = parseSockets(draft.powerSockets);
  return {
    id,
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    ...(draft.gender === "unspecified" ? {} : { gender: draft.gender }),
    group: section,
    presets: composePresets(draft, section),
    ...(sockets === null
      ? {}
      : { requirements: { power: { voltage: POWER_VOLTAGE, sockets } } }),
  };
}

function collectSectionLockErrors(
  draft: MusicianDraft,
  source: MusicianSource,
): MusicianDraftError[] {
  return draft.section === source.section
    ? []
    : [
        error(
          "SECTION_LOCKED",
          "section",
          "The section of an existing musician cannot be changed.",
        ),
      ];
}

function isKitUnchanged(draft: MusicianDraft, source: MusicianSource): boolean {
  return (
    JSON.stringify(toPersistedDrumSetup(draft.kit)) ===
    JSON.stringify(toPersistedDrumSetup(source.original.kit))
  );
}

function pickRaw(
  rawItem: unknown | null,
  unchanged: boolean,
  fresh: Record<string, unknown>,
): Record<string, unknown> {
  return unchanged && isRecord(rawItem) ? rawItem : fresh;
}

function composeEditedPresets(
  draft: MusicianDraft,
  source: MusicianSource,
  catalog: MusicianPresetCatalog,
): unknown[] {
  const { rawItems, original } = source;
  const items: unknown[] = [];
  if (source.section === "drums") {
    items.push(
      pickRaw(rawItems.kit, isKitUnchanged(draft, source), {
        kind: "drum_setup",
        setup: toPersistedDrumSetup(draft.kit),
      }),
    );
  }
  for (const ref of draft.instrumentRefs) {
    const id = findInstrument(catalog, ref)?.id ?? ref;
    items.push(rawItems.instruments[id] ?? { kind: "preset", ref });
  }
  if (draft.vocalRef !== null) {
    items.push(
      pickRaw(rawItems.vocal, draft.vocalRef === original.vocalRef, {
        kind: "preset",
        ref: draft.vocalRef,
      }),
    );
  }
  if (draft.monitorRef !== null) {
    items.push(
      pickRaw(rawItems.monitor, draft.monitorRef === original.monitorRef, {
        kind: "monitor",
        ref: draft.monitorRef,
      }),
    );
  }
  return [...items, ...rawItems.unknown];
}

function without(
  record: Readonly<Record<string, unknown>>,
  key: string,
): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

function applyEditedPower(
  file: Record<string, unknown>,
  draft: MusicianDraft,
  source: MusicianSource,
): Record<string, unknown> {
  if (draft.powerSockets.trim() === source.original.powerSockets) return file;
  const requirements = isRecord(source.raw.requirements)
    ? source.raw.requirements
    : {};
  const sockets = parseSockets(draft.powerSockets);
  if (sockets === null) {
    const rest = without(requirements, "power");
    return Object.keys(rest).length === 0
      ? without(file, "requirements")
      : { ...file, requirements: rest };
  }
  const power = isRecord(requirements.power) ? requirements.power : {};
  return {
    ...file,
    requirements: {
      ...requirements,
      power: { ...power, voltage: power.voltage ?? POWER_VOLTAGE, sockets },
    },
  };
}

function composeEditedFile(
  draft: MusicianDraft,
  source: MusicianSource,
  catalog: MusicianPresetCatalog,
): MusicianFile {
  const { original } = source;
  let file: Record<string, unknown> = { ...source.raw };
  if (draft.firstName.trim() !== original.firstName.trim()) {
    file.firstName = draft.firstName.trim();
  }
  if (draft.lastName.trim() !== original.lastName.trim()) {
    file.lastName = draft.lastName.trim();
  }
  if (draft.gender !== original.gender) {
    file =
      draft.gender === "unspecified"
        ? without(file, "gender")
        : { ...file, gender: draft.gender };
  }
  file.presets = composeEditedPresets(draft, source, catalog);
  return applyEditedPower(file, draft, source);
}

export function buildMusicianFile(
  draft: MusicianDraft,
  context: MusicianDraftContext,
): BuildMusicianFileResult {
  const { catalog, source } = context;
  const errors = [
    ...collectNameErrors(draft),
    ...(source
      ? collectSectionLockErrors(draft, source)
      : [...collectIdErrors(draft, context), ...collectSectionErrors(draft)]),
    ...collectKitErrors(draft),
    ...collectPresetRefErrors(draft, catalog),
    ...collectSelectionErrors(draft, catalog),
    ...collectOwnInstrumentErrors(draft, catalog),
    ...collectVocalErrors(draft),
    ...collectMonitorErrors(draft),
    ...collectPowerErrors(draft),
  ];
  if (errors.length > 0 || draft.section === null) {
    return { ok: false, errors };
  }
  if (source) {
    return {
      ok: true,
      id: source.id,
      section: source.section,
      file: composeEditedFile(draft, source, catalog),
    };
  }
  const id = deriveMusicianId(draft.firstName, draft.lastName);
  return {
    ok: true,
    id,
    section: draft.section,
    file: composeNewFile(draft, draft.section, id),
  };
}
