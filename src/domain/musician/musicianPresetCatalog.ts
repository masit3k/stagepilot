import {
  LINEUP_ASSIGNMENT_ROLES,
  type LineupRole,
} from "../lineup/lineupAssignments.js";
import { GROUP_ORDER, type Group } from "../model/groups.js";
import { resolvePresetIdAlias } from "../model/presetAliases.js";
import type { Monitor, Preset, PresetEntity } from "../model/types.js";

export type MusicianSection = LineupRole;

export const MUSICIAN_SECTIONS: readonly MusicianSection[] =
  LINEUP_ASSIGNMENT_ROLES;

export function isMusicianSection(value: unknown): value is MusicianSection {
  return (
    typeof value === "string" &&
    (MUSICIAN_SECTIONS as readonly string[]).includes(value)
  );
}

export type MusicianPresetCatalog = {
  readonly instruments: readonly Preset[];
  readonly vocals: readonly Preset[];
  readonly monitors: readonly Monitor[];
  /** id -> popisek volby (Ruling 7). */
  readonly labels: Readonly<Record<string, string>>;
};

export type InstrumentOption = { readonly id: string; readonly label: string };
export type InstrumentOptionGroup = {
  readonly group: Group;
  readonly options: readonly InstrumentOption[];
};

type CatalogEntry = Preset | Monitor;

function isVocal(preset: Preset): boolean {
  return preset.capabilities?.includes("vocal") === true;
}

function noteOf(entry: CatalogEntry): string {
  return entry.type === "preset" ? (entry.inputs[0]?.note?.trim() ?? "") : "";
}

function disambiguator(
  member: CatalogEntry,
  members: readonly CatalogEntry[],
): string {
  const notes = members.map(noteOf);
  const distinct =
    notes.every((n) => n !== "") && new Set(notes).size === notes.length;
  return distinct ? noteOf(member) : member.id;
}

function labelsFor(entries: readonly CatalogEntry[]): Record<string, string> {
  const byLabel = new Map<string, CatalogEntry[]>();
  for (const entry of entries) {
    byLabel.set(entry.label, [...(byLabel.get(entry.label) ?? []), entry]);
  }
  const result: Record<string, string> = {};
  for (const [label, members] of byLabel) {
    for (const member of members) {
      result[member.id] =
        members.length === 1
          ? label
          : `${label} (${disambiguator(member, members)})`;
    }
  }
  return result;
}

export function buildMusicianPresetCatalog(
  presets: readonly PresetEntity[],
): MusicianPresetCatalog {
  const instruments: Preset[] = [];
  const vocals: Preset[] = [];
  const monitors: Monitor[] = [];
  for (const entity of presets) {
    if (entity.type === "monitor") {
      monitors.push(entity);
    } else if (entity.type === "preset") {
      if (isVocal(entity)) vocals.push(entity);
      else if (entity.group !== "talkback") instruments.push(entity);
    }
  }
  return {
    instruments,
    vocals,
    monitors,
    labels: {
      ...labelsFor(instruments),
      ...labelsFor(vocals),
      ...labelsFor(monitors),
    },
  };
}

function findById<T extends { readonly id: string }>(
  items: readonly T[],
  ref: string,
): T | undefined {
  const id = resolvePresetIdAlias(ref);
  return items.find((item) => item.id === id);
}

export function findInstrument(
  catalog: MusicianPresetCatalog,
  ref: string,
): Preset | undefined {
  return findById(catalog.instruments, ref);
}

export function findVocal(
  catalog: MusicianPresetCatalog,
  ref: string,
): Preset | undefined {
  return findById(catalog.vocals, ref);
}

export function findMonitor(
  catalog: MusicianPresetCatalog,
  ref: string,
): Monitor | undefined {
  return findById(catalog.monitors, ref);
}

/** Popisek volby; neznámé id vrátí samo sebe. */
export function optionLabel(
  catalog: MusicianPresetCatalog,
  id: string,
): string {
  return catalog.labels[id] ?? id;
}

function compareOptions(a: InstrumentOption, b: InstrumentOption): number {
  return a.label.localeCompare(b.label, "en") || a.id.localeCompare(b.id, "en");
}

function groupOptions(
  catalog: MusicianPresetCatalog,
  group: Group,
): InstrumentOptionGroup {
  const options = catalog.instruments
    .filter((preset) => preset.group === group)
    .map((preset) => ({
      id: preset.id,
      label: optionLabel(catalog, preset.id),
    }))
    .sort(compareOptions);
  return { group, options };
}

export function instrumentOptionGroups(
  catalog: MusicianPresetCatalog,
  section: MusicianSection | null,
): readonly InstrumentOptionGroup[] {
  const order: Group[] = section === null ? [] : [section];
  for (const group of GROUP_ORDER) {
    if (group !== "talkback" && !order.includes(group)) order.push(group);
  }
  return order
    .map((group) => groupOptions(catalog, group))
    .filter((entry) => entry.options.length > 0);
}
