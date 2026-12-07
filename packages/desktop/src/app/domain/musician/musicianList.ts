import {
  GROUP_ORDER,
  type Group,
  isGroup,
} from "../../../../../../src/domain/model/groups";
import { resolveMusicianDisplayName } from "../ui/musicianDisplayName";

export type MusicianListRow =
  | {
      readonly kind: "ok";
      readonly id: string;
      readonly name: string;
      readonly group: Group;
    }
  | {
      readonly kind: "error";
      readonly key: string;
      readonly name: string;
      readonly message: string;
    };

type OkRow = Extract<MusicianListRow, { kind: "ok" }>;
type ErrorRow = Extract<MusicianListRow, { kind: "error" }>;

const UNREADABLE_MESSAGE = "Unreadable musician file";

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toRow(value: unknown, index: number): OkRow | ErrorRow {
  const record = asRecord(value);
  const id = record.id;
  const group = record.group;
  const firstName = text(record.firstName);
  const lastName = text(record.lastName);

  if (typeof id !== "string" || typeof group !== "string" || !isGroup(group)) {
    const fullName = [firstName, lastName].filter(Boolean).join(" ");
    return {
      kind: "error",
      key: String(index),
      name: fullName || "—",
      message: UNREADABLE_MESSAGE,
    };
  }
  return {
    kind: "ok",
    id,
    group,
    name: resolveMusicianDisplayName({
      musicianId: id,
      preferredName: `${lastName} ${firstName}`,
    }),
  };
}

function compareRows(a: OkRow, b: OkRow): number {
  return (
    GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) ||
    a.name.localeCompare(b.name, "en") ||
    a.id.localeCompare(b.id, "en")
  );
}

/** Seznam Musicians ze syrových hodnot katalogu (Ruling 23): čitelné řádky seřazené, nečitelné na konci. */
export function buildMusicianListRows(
  musicians: readonly unknown[],
): readonly MusicianListRow[] {
  const rows = musicians.map(toRow);
  const ok = rows.filter((row): row is OkRow => row.kind === "ok");
  const errors = rows.filter((row): row is ErrorRow => row.kind === "error");
  return [...ok.sort(compareRows), ...errors];
}
