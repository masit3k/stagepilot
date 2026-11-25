import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MusicianDraftContext,
  MusicianDraftError,
} from "../../../../../src/domain/musician/buildMusicianFile";
import type { MusicianDraft } from "../../../../../src/domain/musician/musicianDraft";
import { useToast } from "../../components/ui/toast/useToast";
import { MusicianEquipmentSection } from "../components/musician/MusicianEquipmentSection";
import {
  type MusicianDraftUpdate,
  MusicianIdentitySection,
} from "../components/musician/MusicianIdentitySection";
import {
  type MusicianFormLoad,
  isMusicianFormDirty,
  resolveMusicianFormLoad,
  serializeMusicianDraft,
} from "../domain/musician/musicianFormModel";
import { describeApiError } from "../services/bandsApi";
import {
  type SaveMusicianDraftResult,
  loadMusicianLibrary,
  saveMusicianDraft,
} from "../services/musiciansApi";
import { NEW_MUSICIAN_ROUTE_SEGMENT } from "../shell/routes";
import type { LibraryPageProps } from "./shared/pageTypes";

export type LibraryMusicianFormPageProps = LibraryPageProps & {
  /** `null` = zakládá se nový muzikant (`/library/musicians/new`). */
  readonly musicianId: string | null;
};

type LoadState =
  | { readonly kind: "loading" }
  | { readonly kind: "error"; readonly message: string }
  | Exclude<MusicianFormLoad, { kind: "ready" }>
  | Extract<MusicianFormLoad, { kind: "ready" }>;

type Notify = (kind: "success" | "error", message: string) => void;

const LIST_PATH = "/library/musicians";
const EDIT_NOTE =
  "Changes apply to every project that uses this musician. Changes saved on a project's lineup slot still take precedence.";

/** `/library/musicians/new` a `/library/musicians/:id`: jeden formulář pro založení i úpravu (spec R1). */
export function LibraryMusicianFormPage({
  musicianId,
  navigate,
  registerNavigationGuard,
}: LibraryMusicianFormPageProps) {
  const { notify } = useToast();
  const load = useMusicianLoad(musicianId, notify);

  if (load.kind !== "ready") {
    return (
      <MusicianFormStatus
        load={load}
        musicianId={musicianId}
        navigate={navigate}
      />
    );
  }
  return (
    <MusicianForm
      musicianId={musicianId}
      context={load.context}
      initial={load.draft}
      navigate={navigate}
      registerNavigationGuard={registerNavigationGuard}
      notify={notify}
    />
  );
}

function MusicianForm({
  musicianId,
  context,
  initial,
  navigate,
  registerNavigationGuard,
  notify,
}: LibraryPageProps & {
  musicianId: string | null;
  context: MusicianDraftContext;
  initial: MusicianDraft;
  notify: Notify;
}) {
  const [draft, setDraft] = useState<MusicianDraft>(initial);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const baselineRef = useRef<string | null>(serializeMusicianDraft(initial));
  const { persist, errors, isSaving } = useMusicianPersistence({
    context,
    draftRef,
    baselineRef,
    notify,
  });

  useEffect(() => {
    registerNavigationGuard({
      isDirty: () => isMusicianFormDirty(baselineRef.current, draftRef.current),
      save: async () => {
        const result = await persist();
        if (!result?.ok) throw new Error("The musician was not saved.");
      },
    });
    return () => registerNavigationGuard(null);
  }, [persist, registerNavigationGuard]);

  /** Ruling 1: po uložení (založení i úprava) návrat na seznam. */
  const handleSave = () => {
    void persist().then((result) => {
      if (result?.ok) navigate(LIST_PATH);
    });
  };
  const update: MusicianDraftUpdate = (change) => setDraft(change);

  return (
    <section className="panel musician-form">
      <div className="panel__header">
        <h2>{formTitle(musicianId, draft)}</h2>
      </div>
      {musicianId ? <p className="subtle">{EDIT_NOTE}</p> : null}
      <MusicianIdentitySection
        draft={draft}
        locked={musicianId !== null}
        errors={errors}
        onChange={update}
      />
      <MusicianEquipmentSection
        draft={draft}
        catalog={context.catalog}
        errors={errors}
        onChange={update}
      />
      <div className="setup-action-bar setup-action-bar--equal">
        <button
          type="button"
          className="button-secondary"
          onClick={() => navigate(LIST_PATH)}
        >
          Back to musicians
        </button>
        <button
          type="button"
          className="button-primary"
          disabled={isSaving}
          onClick={handleSave}
        >
          {isSaving ? "Saving…" : "Save musician"}
        </button>
      </div>
    </section>
  );
}

function formTitle(musicianId: string | null, draft: MusicianDraft): string {
  if (!musicianId) return "New musician";
  const name = `${draft.lastName} ${draft.firstName}`.trim();
  return `Edit musician: ${name || musicianId}`;
}

/** R12: selhání načtení ukáže chybový stav a toast. */
function useMusicianLoad(musicianId: string | null, notify: Notify): LoadState {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    loadMusicianLibrary()
      .then((library) => {
        if (!active) return;
        setLoad(
          resolveMusicianFormLoad({
            ...library,
            musicianId,
            reservedIds: [NEW_MUSICIAN_ROUTE_SEGMENT],
          }),
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        const { message } = describeApiError(error);
        setLoad({ kind: "error", message });
        notify("error", `The musicians could not be loaded: ${message}`);
      });
    return () => {
      active = false;
    };
  }, [musicianId, notify]);

  return load;
}

function errorsOf(
  result: SaveMusicianDraftResult,
): readonly MusicianDraftError[] {
  return !result.ok && result.kind !== "writeFailed" ? result.errors : [];
}

function useMusicianPersistence(args: {
  readonly context: MusicianDraftContext;
  readonly draftRef: { readonly current: MusicianDraft };
  readonly baselineRef: { current: string | null };
  readonly notify: Notify;
}) {
  const { context, draftRef, baselineRef, notify } = args;
  const [errors, setErrors] = useState<readonly MusicianDraftError[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const persist =
    useCallback(async (): Promise<SaveMusicianDraftResult | null> => {
      const submitted = draftRef.current;
      setIsSaving(true);
      try {
        const result = await saveMusicianDraft(submitted, context);
        setErrors(errorsOf(result));
        if (result.ok) {
          baselineRef.current = serializeMusicianDraft(submitted);
          notify("success", "Musician saved.");
        } else if (result.kind === "writeFailed") {
          notify("error", `The musician could not be saved: ${result.message}`);
        }
        return result;
      } finally {
        setIsSaving(false);
      }
    }, [context, draftRef, baselineRef, notify]);

  return { persist, errors, isSaving };
}

function statusMessage(
  load: Exclude<LoadState, { kind: "ready" | "loading" }>,
  musicianId: string | null,
): string {
  if (load.kind === "notFound") {
    return `Musician '${musicianId ?? ""}' was not found in your library.`;
  }
  if (load.kind === "unreadable") {
    return `Musician '${load.id}' cannot be opened in the editor. Nothing was changed.`;
  }
  return load.message;
}

function MusicianFormStatus({
  load,
  musicianId,
  navigate,
}: {
  load: Exclude<LoadState, { kind: "ready" }>;
  musicianId: string | null;
  navigate: (path: string) => void;
}) {
  return (
    <section className="panel">
      {load.kind === "loading" ? (
        <p className="status">Loading musician…</p>
      ) : (
        <p className="status status--error" role="alert">
          {statusMessage(load, musicianId)}
        </p>
      )}
      {load.kind === "unreadable" ? (
        <ul>
          {load.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <div className="setup-action-bar">
        <button
          type="button"
          className="button-secondary"
          onClick={() => navigate(LIST_PATH)}
        >
          Back to musicians
        </button>
      </div>
    </section>
  );
}
