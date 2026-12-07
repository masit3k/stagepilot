import { useEffect, useState } from "react";
import { isMusicianSection } from "../../../../../src/domain/musician/musicianPresetCatalog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Inbox } from "../../components/ui/icons";
import { useToast } from "../../components/ui/toast/useToast";
import { getRoleDisplayName } from "../../projectRules";
import { groupLabel } from "../components/band/BandLineupSection";
import { LibraryTabs } from "../components/library/LibraryTabs";
import {
  type MusicianListRow,
  buildMusicianListRows,
} from "../domain/musician/musicianList";
import { describeApiError } from "../services/bandsApi";
import { loadMusicianLibrary } from "../services/musiciansApi";
import type { LibraryPageProps } from "./shared/pageTypes";

export type MusicianListState =
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly rows: readonly MusicianListRow[] }
  | { readonly kind: "error"; readonly message: string };

const NEW_MUSICIAN_PATH = "/library/musicians/new";

/** `/library/musicians`: seznam muzikantů z katalogu, vstup do formuláře (spec R1). */
export function LibraryMusiciansPage({
  navigate,
  registerNavigationGuard,
}: LibraryPageProps) {
  const { notify } = useToast();
  const [state, setState] = useState<MusicianListState>({ kind: "loading" });

  useEffect(() => {
    registerNavigationGuard(null);
    let active = true;
    loadMusicianLibrary()
      .then((library) => {
        if (!active) return;
        setState({
          kind: "ready",
          rows: buildMusicianListRows(library.musicians),
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const { message } = describeApiError(error);
        setState({ kind: "error", message });
        notify("error", `Musicians could not be loaded: ${message}`);
      });
    return () => {
      active = false;
      registerNavigationGuard(null);
    };
  }, [notify, registerNavigationGuard]);

  const openNewMusician = () => navigate(NEW_MUSICIAN_PATH);

  return (
    <section className="panel">
      <LibraryTabs active="musicians" navigate={navigate} />
      <div className="panel__header">
        <h2>Musicians</h2>
        <button
          type="button"
          className="button-primary"
          onClick={openNewMusician}
        >
          New musician
        </button>
      </div>
      <div aria-live="polite">
        <MusicianListBody
          state={state}
          navigate={navigate}
          onNewMusician={openNewMusician}
        />
      </div>
    </section>
  );
}

/** Exportované kvůli testu (bez jsdom se stránka s efektem nedá vykreslit naplněná). */
export function MusicianListBody({
  state,
  navigate,
  onNewMusician,
}: {
  state: MusicianListState;
  navigate: (path: string) => void;
  onNewMusician: () => void;
}) {
  if (state.kind === "loading") {
    return <p className="status">Loading musicians…</p>;
  }
  if (state.kind === "error") {
    return (
      <p className="status status--error" role="alert">
        {state.message}
      </p>
    );
  }
  if (state.rows.length === 0) {
    return (
      <EmptyState
        icon={<Inbox size={22} />}
        title="No musicians yet"
        description="A musician carries their instruments, vocal mic, monitor and power needs. Bands and projects pick musicians from this list."
        action={
          <button
            type="button"
            className="button-primary"
            onClick={onNewMusician}
          >
            New musician
          </button>
        }
      />
    );
  }
  return (
    <div className="library-table">
      {state.rows.map((row) =>
        row.kind === "error" ? (
          <UnreadableRow key={`error-${row.key}`} row={row} />
        ) : (
          <MusicianRow key={row.id} row={row} navigate={navigate} />
        ),
      )}
    </div>
  );
}

function UnreadableRow({
  row,
}: {
  row: Extract<MusicianListRow, { kind: "error" }>;
}) {
  return (
    <div className="library-row">
      <span>{row.name}</span>
      <span className="field-error">{row.message}</span>
      <span />
      <span>
        <span className="setup-badge setup-badge--override">Unreadable</span>
      </span>
      <span />
    </div>
  );
}

function MusicianRow({
  row,
  navigate,
}: {
  row: Extract<MusicianListRow, { kind: "ok" }>;
  navigate: (path: string) => void;
}) {
  return (
    <div className="library-row">
      <span>{row.name}</span>
      <span>
        {isMusicianSection(row.group)
          ? groupLabel(row.group)
          : getRoleDisplayName(row.group)}
      </span>
      <span />
      <span />
      <button
        type="button"
        className="button-secondary"
        onClick={() =>
          navigate(`/library/musicians/${encodeURIComponent(row.id)}`)
        }
      >
        Edit
      </button>
    </div>
  );
}
