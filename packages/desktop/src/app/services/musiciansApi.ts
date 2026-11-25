import { invoke } from "@tauri-apps/api/core";
import type { PresetEntity } from "../../../../../src/domain/model/types";
import {
  type MusicianDraftContext,
  type MusicianDraftError,
  buildMusicianFile,
} from "../../../../../src/domain/musician/buildMusicianFile";
import type { MusicianDraft } from "../../../../../src/domain/musician/musicianDraft";
import { describeApiError } from "./bandsApi";
import { TAURI_COMMANDS } from "./tauriCommands";

// Co? Jediná cesta desktopu k zápisu muzikanta (spec R11).
// Proč? Zápis jde vždy přes doménu, takže na disk se nedostane muzikant,
// kterého `buildMusicianFile` odmítl.

export type MusicianLibrary = {
  /** Syrové hodnoty: úprava (R10) pracuje se souborem tak, jak leží na disku. */
  readonly musicians: readonly unknown[];
  readonly presets: readonly PresetEntity[];
};

/** Rejectne, když selže `list_catalog_musicians` nebo `list_presets` (R12). */
export async function loadMusicianLibrary(): Promise<MusicianLibrary> {
  const [musicians, presets] = await Promise.all([
    invoke<unknown[]>(TAURI_COMMANDS.LIST_CATALOG_MUSICIANS),
    invoke<PresetEntity[]>(TAURI_COMMANDS.LIST_PRESETS),
  ]);
  return { musicians, presets };
}

export type SaveMusicianDraftResult =
  | { readonly ok: true; readonly musicianId: string }
  | {
      readonly ok: false;
      readonly kind: "invalid";
      readonly errors: readonly MusicianDraftError[];
    }
  | {
      readonly ok: false;
      readonly kind: "musicianExists";
      readonly errors: readonly MusicianDraftError[];
    }
  | {
      readonly ok: false;
      readonly kind: "writeFailed";
      readonly message: string;
    };

function toJsonFile(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * R11: doména postaví soubor muzikanta; při chybách se nezapíše nic. Chyby
 * zápisu se vrací jako výsledek, nerejectuje se.
 */
export async function saveMusicianDraft(
  draft: MusicianDraft,
  context: MusicianDraftContext,
): Promise<SaveMusicianDraftResult> {
  const built = buildMusicianFile(draft, context);
  if (!built.ok) return { ok: false, kind: "invalid", errors: built.errors };
  try {
    await invoke<void>(TAURI_COMMANDS.WRITE_MUSICIAN, {
      musicianId: built.id,
      json: toJsonFile(built.file),
      expectNew: !context.source,
    });
    return { ok: true, musicianId: built.id };
  } catch (error) {
    const { code, message } = describeApiError(error);
    if (code === "MUSICIAN_EXISTS") {
      return {
        ok: false,
        kind: "musicianExists",
        errors: [
          {
            code: "MUSICIAN_EXISTS",
            field: "name",
            message: "A musician with this name already exists.",
          },
        ],
      };
    }
    return { ok: false, kind: "writeFailed", message };
  }
}
