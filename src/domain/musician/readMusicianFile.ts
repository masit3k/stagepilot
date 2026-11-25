import {
  type DrumDefinition,
  createDefaultDrumDefinition,
  parsePersistedDrumDefinition,
} from "../drums/drumDefinition.js";
import { collectSelectionErrors, isRecord } from "./buildMusicianFile.js";
import type { MusicianDraft, MusicianGenderChoice } from "./musicianDraft.js";
import {
  type MusicianPresetCatalog,
  type MusicianSection,
  findInstrument,
  findMonitor,
  findVocal,
  isMusicianSection,
} from "./musicianPresetCatalog.js";

export type MusicianRawItems = {
  readonly kit: unknown | null;
  /** Kanonické id -> syrová položka. */
  readonly instruments: Readonly<Record<string, unknown>>;
  readonly vocal: unknown | null;
  readonly monitor: unknown | null;
  /** Nepoznané položky v původním pořadí (Ruling 25). */
  readonly unknown: readonly unknown[];
};

export type MusicianSource = {
  readonly id: string;
  readonly section: MusicianSection;
  readonly raw: Readonly<Record<string, unknown>>;
  readonly rawItems: MusicianRawItems;
  /** Koncept, jak ho formulář po načtení ukáže; porovnává se s ním „změněno". */
  readonly original: MusicianDraft;
};

export type ReadMusicianFileResult =
  | { readonly ok: true; readonly source: MusicianSource }
  | {
      readonly ok: false;
      readonly id: string | null;
      readonly reasons: readonly string[];
    };

export type FindMusicianResult =
  | { readonly kind: "found"; readonly raw: unknown }
  | { readonly kind: "notFound" }
  | { readonly kind: "duplicate" };

type ReadItems = {
  readonly items: MusicianRawItems;
  readonly kit: DrumDefinition | null;
  readonly instrumentRefs: readonly string[];
  readonly vocalRef: string | null;
  readonly monitorRef: string | null;
  readonly reasons: readonly string[];
};

type ReadPower = { readonly sockets: string; readonly reasons: string[] };

const POWER_INVALID = "The power requirement is not valid.";

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function readIdentity(raw: Record<string, unknown>): {
  readonly firstName: string;
  readonly lastName: string;
  readonly reasons: string[];
} {
  const { firstName, lastName } = raw;
  const invalid =
    (firstName !== undefined && !isText(firstName)) ||
    (lastName !== undefined && !isText(lastName));
  return {
    firstName: isText(firstName) ? firstName : "",
    lastName: isText(lastName) ? lastName : "",
    reasons: invalid ? ["First name and last name must be text."] : [],
  };
}

function readGender(raw: Record<string, unknown>): {
  readonly gender: MusicianGenderChoice;
  readonly reasons: string[];
} {
  const value = raw.gender;
  if (value === undefined || value === "x") {
    return { gender: "unspecified", reasons: [] };
  }
  if (value === "m" || value === "male") return { gender: "m", reasons: [] };
  if (value === "f" || value === "female") return { gender: "f", reasons: [] };
  return {
    gender: "unspecified",
    reasons: [`Gender '${String(value)}' is not supported.`],
  };
}

function readSetup(item: Record<string, unknown>, reasons: string[]) {
  try {
    return parsePersistedDrumDefinition(item.setup);
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught);
    reasons.push(`The drum setup is not valid (${message}).`);
    return null;
  }
}

type ItemAccumulator = {
  kit: unknown | null;
  kitDefinition: DrumDefinition | null;
  kitCount: number;
  instruments: Record<string, unknown>;
  instrumentRefs: string[];
  vocal: unknown | null;
  vocalRef: string | null;
  vocalCount: number;
  monitor: unknown | null;
  monitorRef: string | null;
  monitorCount: number;
  unknown: unknown[];
  reasons: string[];
};

function readPresetItem(
  item: Record<string, unknown>,
  ref: string,
  catalog: MusicianPresetCatalog,
  acc: ItemAccumulator,
): void {
  const vocal = findVocal(catalog, ref);
  const instrument = findInstrument(catalog, ref);
  if (vocal) {
    acc.vocalCount += 1;
    acc.vocal = item;
    acc.vocalRef = vocal.id;
  } else if (instrument) {
    acc.instruments[instrument.id] = item;
    acc.instrumentRefs.push(instrument.id);
  } else {
    acc.reasons.push(`Preset '${ref}' is not in the preset catalog.`);
  }
}

function readMonitorItem(
  item: Record<string, unknown>,
  ref: string,
  catalog: MusicianPresetCatalog,
  acc: ItemAccumulator,
): void {
  const monitor = findMonitor(catalog, ref);
  if (!monitor) {
    acc.reasons.push(`Preset '${ref}' is not in the preset catalog.`);
    return;
  }
  acc.monitorCount += 1;
  acc.monitor = item;
  acc.monitorRef = monitor.id;
}

function readDrumItem(
  item: Record<string, unknown>,
  section: MusicianSection,
  acc: ItemAccumulator,
): void {
  acc.kitCount += 1;
  acc.kit = item;
  if (section !== "drums") {
    acc.reasons.push("A drum setup is only allowed in the drums section.");
    return;
  }
  acc.kitDefinition = readSetup(item, acc.reasons);
}

function classifyItem(
  item: unknown,
  index: number,
  section: MusicianSection,
  catalog: MusicianPresetCatalog,
  acc: ItemAccumulator,
): void {
  if (!isRecord(item) || !isText(item.kind)) {
    acc.reasons.push(`Preset item ${index} is not valid.`);
    return;
  }
  const { kind, ref } = item;
  if (kind === "drum_setup") {
    readDrumItem(item, section, acc);
    return;
  }
  if (kind !== "preset" && kind !== "monitor") {
    acc.unknown.push(item);
    return;
  }
  if (!isText(ref)) {
    acc.reasons.push(`Preset item ${index} is not valid.`);
    return;
  }
  if (kind === "preset") readPresetItem(item, ref, catalog, acc);
  else readMonitorItem(item, ref, catalog, acc);
}

function countReasons(acc: ItemAccumulator): string[] {
  const reasons: string[] = [];
  if (acc.kitCount > 1) reasons.push("More than one drum setup.");
  if (acc.monitorCount > 1) reasons.push("More than one monitor.");
  if (acc.vocalCount > 1) reasons.push("More than one vocal preset.");
  return reasons;
}

function readPresetItems(
  raw: Record<string, unknown>,
  section: MusicianSection,
  catalog: MusicianPresetCatalog,
): ReadItems {
  const acc: ItemAccumulator = {
    kit: null,
    kitDefinition: null,
    kitCount: 0,
    instruments: {},
    instrumentRefs: [],
    vocal: null,
    vocalRef: null,
    vocalCount: 0,
    monitor: null,
    monitorRef: null,
    monitorCount: 0,
    unknown: [],
    reasons: [],
  };
  if (!Array.isArray(raw.presets)) {
    acc.reasons.push("The presets entry must be a list.");
  } else {
    raw.presets.forEach((item, index) => {
      classifyItem(item, index, section, catalog, acc);
    });
  }
  const selection = collectSelectionErrors(
    { instrumentRefs: acc.instrumentRefs, vocalRef: acc.vocalRef },
    catalog,
  ).map((error) => error.message);
  return {
    items: {
      kit: acc.kit,
      instruments: acc.instruments,
      vocal: acc.vocal,
      monitor: acc.monitor,
      unknown: acc.unknown,
    },
    kit: acc.kitDefinition,
    instrumentRefs: acc.instrumentRefs,
    vocalRef: acc.vocalRef,
    monitorRef: acc.monitorRef,
    reasons: [...acc.reasons, ...countReasons(acc), ...selection],
  };
}

function readPower(raw: Record<string, unknown>): ReadPower {
  const { requirements } = raw;
  if (requirements === undefined) return { sockets: "", reasons: [] };
  if (!isRecord(requirements)) return { sockets: "", reasons: [POWER_INVALID] };
  const { power } = requirements;
  if (power === undefined) return { sockets: "", reasons: [] };
  const valid =
    isRecord(power) &&
    Number.isInteger(power.sockets) &&
    (power.voltage === undefined || typeof power.voltage === "number");
  return valid
    ? { sockets: String(power.sockets), reasons: [] }
    : { sockets: "", reasons: [POWER_INVALID] };
}

function rejection(
  id: string | null,
  reasons: readonly string[],
): ReadMusicianFileResult {
  return { ok: false, id, reasons };
}

function readHeader(
  raw: unknown,
): { readonly raw: Record<string, unknown>; readonly id: string } | string {
  if (!isRecord(raw)) return "The file is not a JSON object.";
  if (!isText(raw.id) || raw.id.trim() === "") return "The file has no id.";
  return { raw, id: raw.id };
}

export function readMusicianFile(
  value: unknown,
  catalog: MusicianPresetCatalog,
): ReadMusicianFileResult {
  const header = readHeader(value);
  if (typeof header === "string") {
    return rejection(null, [header]);
  }
  const { raw, id } = header;
  if (!isMusicianSection(raw.group)) {
    return rejection(id, [
      `Section '${String(raw.group)}' cannot be edited here. Only drums, bass, guitar, keys and vocs can.`,
    ]);
  }
  const section = raw.group;
  const identity = readIdentity(raw);
  const gender = readGender(raw);
  const read = readPresetItems(raw, section, catalog);
  const power = readPower(raw);
  const reasons = [
    ...identity.reasons,
    ...gender.reasons,
    ...read.reasons,
    ...power.reasons,
  ];
  if (reasons.length > 0) return rejection(id, reasons);
  return {
    ok: true,
    source: {
      id,
      section,
      raw,
      rawItems: read.items,
      original: {
        firstName: identity.firstName,
        lastName: identity.lastName,
        section,
        gender: gender.gender,
        kit: read.kit ?? createDefaultDrumDefinition(),
        instrumentRefs: read.instrumentRefs,
        vocalRef: read.vocalRef,
        monitorRef: read.monitorRef,
        powerSockets: power.sockets,
      },
    },
  };
}

export function findMusicianById(
  musicians: readonly unknown[],
  id: string,
): FindMusicianResult {
  const matches = musicians.filter((item) => isRecord(item) && item.id === id);
  if (matches.length === 0) return { kind: "notFound" };
  if (matches.length > 1) return { kind: "duplicate" };
  return { kind: "found", raw: matches[0] };
}
