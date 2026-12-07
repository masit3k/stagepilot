import type { MusicianDraftError } from "../../../../../../src/domain/musician/buildMusicianFile";
import {
  type MusicianDraft,
  toggleInstrumentRef,
} from "../../../../../../src/domain/musician/musicianDraft";
import {
  type MusicianPresetCatalog,
  instrumentOptionGroups,
  optionLabel,
} from "../../../../../../src/domain/musician/musicianPresetCatalog";
import { DrumsPartsEditor } from "../../../components/setup/DrumsPartsEditor";
import { getRoleDisplayName } from "../../../projectRules";
import { FieldErrors, hasFieldError } from "../band/FieldErrors";
import type { MusicianDraftUpdate } from "./MusicianIdentitySection";

const VOCAL_NONE_HINT =
  "None — the musician does not sing. Projects will not suggest them for vocals.";

type FieldProps = {
  draft: MusicianDraft;
  catalog: MusicianPresetCatalog;
  errors: readonly MusicianDraftError[];
  onChange: MusicianDraftUpdate;
};

function KitField({ draft, errors, onChange }: FieldProps) {
  if (draft.section !== "drums") return null;
  return (
    <div>
      <DrumsPartsEditor
        setup={draft.kit}
        onChange={(kit) => onChange((state) => ({ ...state, kit }))}
      />
      <FieldErrors errors={errors} field="kit" />
    </div>
  );
}

function InstrumentsField({ draft, catalog, errors, onChange }: FieldProps) {
  return (
    <fieldset className="musician-form__instruments">
      <legend>Instruments</legend>
      {instrumentOptionGroups(catalog, draft.section).map((entry) => (
        <div key={entry.group} className="musician-form__instrument-group">
          <h4>{getRoleDisplayName(entry.group)}</h4>
          {entry.options.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                value={option.id}
                checked={draft.instrumentRefs.includes(option.id)}
                onChange={() =>
                  onChange((state) =>
                    toggleInstrumentRef(state, option.id, catalog),
                  )
                }
              />
              {option.label}
            </label>
          ))}
        </div>
      ))}
      <FieldErrors errors={errors} field="instruments" />
    </fieldset>
  );
}

function VocalField({ draft, catalog, errors, onChange }: FieldProps) {
  return (
    <label>
      Vocal mic
      <select
        value={draft.vocalRef ?? ""}
        aria-invalid={hasFieldError(errors, "vocal")}
        onChange={(event) => {
          const vocalRef = event.target.value || null;
          onChange((state) => ({ ...state, vocalRef }));
        }}
      >
        <option value="">None</option>
        {catalog.vocals.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {optionLabel(catalog, preset.id)}
          </option>
        ))}
      </select>
      <span className="subtle">{VOCAL_NONE_HINT}</span>
      <FieldErrors errors={errors} field="vocal" />
    </label>
  );
}

function MonitorField({ draft, catalog, errors, onChange }: FieldProps) {
  return (
    <label>
      Monitor *
      <select
        value={draft.monitorRef ?? ""}
        aria-invalid={hasFieldError(errors, "monitor")}
        onChange={(event) => {
          const monitorRef = event.target.value || null;
          onChange((state) => ({ ...state, monitorRef }));
        }}
      >
        <option value="">Choose a monitor…</option>
        {catalog.monitors.map((monitor) => (
          <option key={monitor.id} value={monitor.id}>
            {optionLabel(catalog, monitor.id)}
          </option>
        ))}
      </select>
      <FieldErrors errors={errors} field="monitor" />
    </label>
  );
}

function PowerField({ draft, errors, onChange }: FieldProps) {
  return (
    <label>
      Power sockets
      <input
        type="text"
        inputMode="numeric"
        value={draft.powerSockets}
        aria-invalid={hasFieldError(errors, "powerSockets")}
        onChange={(event) => {
          const powerSockets = event.target.value;
          onChange((state) => ({ ...state, powerSockets }));
        }}
      />
      <span className="subtle">230 V</span>
      <FieldErrors errors={errors} field="powerSockets" />
    </label>
  );
}

export function MusicianEquipmentSection(props: FieldProps) {
  return (
    <section
      className="lineup-card"
      aria-labelledby="musician-equipment-heading"
    >
      <h3 id="musician-equipment-heading">Equipment</h3>
      <div className="form-grid">
        <KitField {...props} />
        <InstrumentsField {...props} />
        <VocalField {...props} />
        <MonitorField {...props} />
        <PowerField {...props} />
      </div>
    </section>
  );
}
