import type { PresetEntity } from "../../../../../../src/domain/model/types";
import {
  type MusicianDraftContext,
  buildMusicianDraftContext,
} from "../../../../../../src/domain/musician/buildMusicianFile";
import {
  type MusicianDraft,
  createEmptyMusicianDraft,
} from "../../../../../../src/domain/musician/musicianDraft";
import {
  findMusicianById,
  readMusicianFile,
} from "../../../../../../src/domain/musician/readMusicianFile";

export type MusicianFormLoad =
  | {
      readonly kind: "ready";
      readonly context: MusicianDraftContext;
      readonly draft: MusicianDraft;
    }
  | { readonly kind: "notFound" }
  | {
      readonly kind: "unreadable";
      readonly id: string;
      readonly reasons: readonly string[];
    };

const DUPLICATE_ID_REASON = "More than one file uses this id.";

export function serializeMusicianDraft(draft: MusicianDraft): string {
  return JSON.stringify(draft);
}

/** Bez načteného základu (`null`) není co porovnávat, formulář není špinavý. */
export function isMusicianFormDirty(
  baseline: string | null,
  draft: MusicianDraft,
): boolean {
  return baseline !== null && baseline !== serializeMusicianDraft(draft);
}

/** Skládá doménové funkce; žádné pravidlo R3–R10 se tu neopakuje. */
export function resolveMusicianFormLoad(args: {
  readonly musicians: readonly unknown[];
  readonly presets: readonly PresetEntity[];
  readonly musicianId: string | null;
  readonly reservedIds: readonly string[];
}): MusicianFormLoad {
  const { musicians, presets, musicianId, reservedIds } = args;
  const base = buildMusicianDraftContext({ musicians, presets, reservedIds });
  if (musicianId === null) {
    return {
      kind: "ready",
      context: base,
      draft: createEmptyMusicianDraft(base.catalog),
    };
  }
  const found = findMusicianById(musicians, musicianId);
  if (found.kind === "notFound") return { kind: "notFound" };
  if (found.kind === "duplicate") {
    return {
      kind: "unreadable",
      id: musicianId,
      reasons: [DUPLICATE_ID_REASON],
    };
  }
  const read = readMusicianFile(found.raw, base.catalog);
  if (!read.ok) {
    return { kind: "unreadable", id: musicianId, reasons: read.reasons };
  }
  return {
    kind: "ready",
    context: buildMusicianDraftContext({
      musicians,
      presets,
      reservedIds,
      source: read.source,
    }),
    draft: read.source.original,
  };
}
