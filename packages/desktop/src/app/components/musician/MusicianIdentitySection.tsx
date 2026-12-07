import type { MusicianDraftError } from "../../../../../../src/domain/musician/buildMusicianFile";
import type {
  MusicianDraft,
  MusicianGenderChoice,
} from "../../../../../../src/domain/musician/musicianDraft";
import {
  MUSICIAN_SECTIONS,
  type MusicianSection,
  isMusicianSection,
} from "../../../../../../src/domain/musician/musicianPresetCatalog";
import { groupLabel } from "../band/BandLineupSection";
import { FieldErrors, hasFieldError } from "../band/FieldErrors";

export type MusicianDraftUpdate = (
  update: (draft: MusicianDraft) => MusicianDraft,
) => void;

const GENDER_OPTIONS: readonly {
  readonly value: MusicianGenderChoice;
  readonly label: string;
}[] = [
  { value: "m", label: "male" },
  { value: "f", label: "female" },
  { value: "unspecified", label: "not specified" },
];

const LOCKED_SECTION_HINT =
  "The section cannot be changed after the musician is created.";

type SectionProps = {
  draft: MusicianDraft;
  locked: boolean;
  errors: readonly MusicianDraftError[];
  onChange: MusicianDraftUpdate;
};

function NameField({
  field,
  label,
  draft,
  errors,
  onChange,
}: Omit<SectionProps, "locked"> & {
  field: "firstName" | "lastName";
  label: string;
}) {
  return (
    <label>
      {label}
      <input
        type="text"
        value={draft[field]}
        aria-invalid={hasFieldError(errors, field)}
        onChange={(event) => {
          const value = event.target.value;
          onChange((state) => ({ ...state, [field]: value }));
        }}
      />
      <FieldErrors errors={errors} field={field} />
    </label>
  );
}

function sectionFromValue(value: string): MusicianSection | null {
  return isMusicianSection(value) ? value : null;
}

function SectionField({ draft, locked, errors, onChange }: SectionProps) {
  if (locked) {
    return (
      <div>
        <p>Section: {draft.section ? groupLabel(draft.section) : ""}</p>
        <span className="subtle">{LOCKED_SECTION_HINT}</span>
      </div>
    );
  }
  return (
    <label>
      Section *
      <select
        value={draft.section ?? ""}
        aria-invalid={hasFieldError(errors, "section")}
        onChange={(event) => {
          const section = sectionFromValue(event.target.value);
          onChange((state) => ({ ...state, section }));
        }}
      >
        <option value="">Choose a section…</option>
        {MUSICIAN_SECTIONS.map((section) => (
          <option key={section} value={section}>
            {groupLabel(section)}
          </option>
        ))}
      </select>
      <FieldErrors errors={errors} field="section" />
    </label>
  );
}

function GenderField({ draft, onChange }: SectionProps) {
  return (
    <label>
      Gender
      <select
        value={draft.gender}
        onChange={(event) => {
          const gender = GENDER_OPTIONS.find(
            (option) => option.value === event.target.value,
          )?.value;
          if (gender) onChange((state) => ({ ...state, gender }));
        }}
      >
        {GENDER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MusicianIdentitySection(props: SectionProps) {
  const { draft, errors, onChange } = props;
  return (
    <section
      className="lineup-card"
      aria-labelledby="musician-identity-heading"
    >
      <h3 id="musician-identity-heading">Identity</h3>
      <div className="form-grid">
        <NameField
          field="firstName"
          label="First name *"
          draft={draft}
          errors={errors}
          onChange={onChange}
        />
        <NameField
          field="lastName"
          label="Last name *"
          draft={draft}
          errors={errors}
          onChange={onChange}
        />
        <FieldErrors errors={errors} field="name" />
        <SectionField {...props} />
        <GenderField {...props} />
      </div>
    </section>
  );
}
