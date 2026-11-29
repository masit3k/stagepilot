// src/domain/model/types.ts
// Co? Typové definice doménových entit a výstupního view modelu.
// Proč? Musí odpovídat reálným JSONům, jinak se rozbije pipeline i TS kontrola.

import type { DrumDefinition } from "../drums/drumDefinition.js";
import type { Group } from "./groups.js";
export type { Group } from "./groups.js";

/* ============================================================
 * Project (domain) + ProjectJson (input)
 * ============================================================ */

/**
 * Účel stageplanu.
 * - event: jednorázová akce (vyžaduje datum + místo konání)
 * - generic: univerzální/sezónní dokument (datum = aktualizace/vytvoření, místo není vyžadováno)
 */
export type StagePlanPurpose = "event" | "generic";

export type StageplanInstrument = "Drums" | "Bass" | "Guitar" | "Keys" | "Lead vocal";
export type StageplanInstrumentKey = "drums" | "bass" | "guitar" | "vocs" | "keys";

export type StageplanPerson = {
  musicianId?: string;
  firstName: string | null;
  isBandLeader: boolean;
};

/** Slot, který se na stage planu kreslí jako blok. Shodný s tiskovými sloty PDF. */
export type StageplanBlockSlot =
  | "drums"
  | "bass"
  | "guitar"
  | "keys"
  | "lead_voc_1"
  | "lead_voc_2";

export type StageplanStageSize = {
  readonly widthM: number;
  readonly depthM: number;
};

/**
 * Zóna jednoho slotu na pódiu. Ukládá se **střed** zóny, protože rotace kolem
 * středu ho nemění — u levého horního rohu by každé otočení vypadalo jako posun.
 */
export type StageplanBlock = {
  readonly slot: StageplanBlockSlot;
  readonly centerXM: number;
  /** 0 = upstage hrana, roste směrem k publiku. */
  readonly centerYM: number;
  /** Zóna z F5a. Zachovaná jen kvůli tvaru uloženého souboru — žádný výpočet ji nečte. */
  readonly widthM: number;
  readonly depthM: number;
  /** 0–359, celé stupně, kolem středu boxu. */
  readonly rotationDeg: number;
};

export type StageplanLayout = {
  /** null = rozměr pódia nezadán; kreslí se na nominální plochu 12 × 8 m. */
  readonly stage: StageplanStageSize | null;
  readonly blocks: readonly StageplanBlock[];
};

export type LineupSlot = {
  slot: number;
  musicianId: string;
  presetOverride?: PresetOverridePatch;
  drumDefinition?: DrumDefinition;
};

export type ProjectLineup = Partial<Record<Group, LineupSlot[]>> & Record<string, unknown>;

export type ProjectOverlays = {
  leadVocals?: string[];
  backVocals?: string[];
  talkback?: { mode: "none"; ownerId: null } | { mode: "assigned"; ownerId: string };
};

/**
 * Normalizovaný doménový projekt (po načtení a normalizaci z JSONu).
 * Tohle má používat pipeline.
 */
export interface Project {
  id: string;
  slug?: string;
  displayName?: string;
  bandRef: string; // band.id

  purpose: StagePlanPurpose;

  /** Datum konání akce (jen pro purpose="event") */
  eventDate?: string; // ISO "YYYY-MM-DD"

  /** Místo konání akce (jen pro purpose="event") */
  eventVenue?: string;

  /** Datum vytvoření/aktualizace dokumentu (vždy) */
  documentDate: string; // ISO "YYYY-MM-DD"

  /** Poznámka k projektu (tour/sezóna/poznámka), typicky pro purpose="generic" */
  note?: string;
  createdAt?: string;
  updatedAt?: string;

  /** Poslední změna obsahu rideru. Čte ji hlavička PDF. */
  contentUpdatedAt?: string;

  /** Volitelně: volba template/layoutu */
  template?: string;
  lineup?: ProjectLineup | Record<string, unknown>;
  overlays?: ProjectOverlays;
  bandLeaderId?: string;
  talkbackOverride?:
    | { mode: "none" }
    | { mode: "assigned"; musicianId: string };

  stageplan?: {
    powerOverridesByMusician?: Record<string, PowerRequirement>;
    layout?: StageplanLayout;
  };

  /**
   * Ruční pořadí kanálů jako seznam klíčů (R8). Chybí, dokud uživatel
   * nepřeřadil — projekt bez tohoto pole se řídí vypočteným pořadím.
   */
  inputOrder?: readonly string[];

  /** Odchylky poznámek proti šabloně kapely (R11). */
  notes?: ProjectNotesOverride;
}

/**
 * Legacy podoba project.json (současný stav v repu).
 * Loader může tenhle tvar přijmout a převést na Project (normalize).
 */
export interface LegacyProjectJson {
  id: string;
  bandRef: string;
  date: string; // ISO "YYYY-MM-DD"
  venue?: string;
  stageplan?: {
    powerOverridesByMusician?: Record<string, PowerRequirement>;
    layout?: StageplanLayout;
  };
}

/**
 * Nová podoba project.json (doporučený vstup do budoucna).
 * Pokud ji použiješ hned v datech, loader může být jednodušší.
 */
export interface ProjectJsonV2 {
  id: string;
  slug?: string;
  displayName?: string;
  bandRef: string;

  purpose: StagePlanPurpose;

  eventDate?: string;
  eventVenue?: string;

  documentDate: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;

  /** Poslední změna obsahu rideru. Čte ji hlavička PDF. */
  contentUpdatedAt?: string;
  /** Legacy read-compat only. */
  title?: string;
  template?: string;
  lineup?: ProjectLineup | Record<string, unknown>;
  overlays?: ProjectOverlays;
  bandLeaderId?: string;
  talkbackOverride?:
    | { mode: "none" }
    | { mode: "assigned"; musicianId: string };
  stageplan?: {
    powerOverridesByMusician?: Record<string, PowerRequirement>;
    layout?: StageplanLayout;
  };

  /**
   * Ruční pořadí kanálů jako seznam klíčů (R8). Chybí, dokud uživatel
   * nepřeřadil — projekt bez tohoto pole se řídí vypočteným pořadím.
   */
  inputOrder?: readonly string[];

  /** Odchylky poznámek proti šabloně kapely (R11). */
  notes?: ProjectNotesOverride;
}

/**
 * Projekt v JSONu může být dočasně legacy nebo V2.
 * Loader má zodpovědnost sjednotit na `Project`.
 */
export type ProjectJson = LegacyProjectJson | ProjectJsonV2;

/** Canonical default lineup kapely: group -> ordered musicianId[] */
export type DefaultLineup = Partial<Record<Group, string[]>>;

/** Canonical explicit vocal assignments overlaying default lineup membership. */
export type DefaultOverlays = {
  leadVocals?: string[];
  backVocals?: string[];
};

/** Kapela: statická definice (knihovna). */
export interface Band {
  type?: "band";
  id: string;
  code?: string;
  name: string;

  bandLeader: string;

  /** Výchozí obsazení kapely pro generování (group -> musicianId(s)). */
  defaultLineup: DefaultLineup;

  /** Výchozí overlay role nad default lineup membership. */
  defaultOverlays?: DefaultOverlays;
  /** @deprecated canonical alias */
  bandLeaderId?: string;
  defaultTalkbackOwnerId?: string;

  defaultContactId?: string;

  /** Volitelné: reference na notes template */
  notesTemplateRef?: string;

  /** Volitelné: relativní cesta k logu (od root projektu) */
  logoFile?: string;
}

/**
 * Kontaktní osoba kapely: `catalog/contacts/<id>.json`. Id je id muzikanta
 * ze sestavy (R2 specu editoru kapely); jméno se přebírá z muzikanta.
 * Soubor nemá vlastníka — sdílí ho každá kapela, která na něj ukazuje
 * přes `defaultContactId`.
 */
export interface Contact {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone?: string;
  readonly email?: string;
}

/** Muzikant: profil osoby a reference na presety, které používá. */
export interface Musician {
  id: string;
  firstName: string;
  lastName: string;
  gender?: "m" | "f" | "x";
  group: Group;
  contactRef?: string;

  /** V2: explicitní položky s discriminator `kind` */
  presets: PresetItem[];
  requirements?: {
    power?: PowerRequirement;
  };
}

/** Jedna položka presetů na muzikantovi (V2). */
export type PresetItem =
  | {
      kind: "preset";
      ref: string;
    }
  | {
      kind: "drum_setup";
      setup: DrumDefinition;
    }
  | {
      kind: "talkback";
      ref: string;
      ownerKey: string;
      ownerLabel?: string;
    }
  | {
      kind: "monitor";
      ref: string;
    };

/** Jeden vstupní kanál (z presetů). */
export interface InputChannel {
  id?: string;
  key: string;
  label: string;
  baseLabel?: string;
  compactGroupKey?: string;
  channel?: "L" | "R";
  group?: Group; // když chybí, doplní se podle lineup group
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** FOH preset: sada inputů pro jednu část setupu (např. drums standard 9). */
export interface Preset {
  type: "preset";
  id: string;
  label: string;
  group: Group;
  capabilities?: PresetCapability[];
  /** Optional subgroup used by setup editors (e.g. bass connection variants). */
  setupGroup?: string;
  presetRole?: "primary" | "addition";
  inputs: InputChannel[];
}

export type PresetCapability = "vocal";

export type MonitoringPreset = {
  monitorRef: string;
  additionalWedgeCount?: number;
};

export type PartialInputUpdate = {
  key: string;
  label?: string;
  baseLabel?: string;
  compactGroupKey?: string;
  channel?: "L" | "R";
  note?: string;
  group?: Group;
};

export type InputReplacePatch = {
  targetKey: string;
  with: InputChannel;
};

/**
 * Poznámky pod tabulkami jako odchylka projektu nad šablonou kapely (R11).
 * Šablona dál určuje, co se nabídne; projekt drží jen rozdíl, takže nový
 * řádek v šabloně se ve starším projektu objeví sám.
 */
export type ProjectNotesOverride = {
  /** id řádků šablony, které se v tomto projektu netisknou */
  readonly disabled?: readonly string[];
  /** id řádku šablony -> vlastní znění */
  readonly overrides?: Readonly<Record<string, string>>;
  /** vlastní řádky projektu, řadí se za šablonové ve své sekci */
  readonly custom?: readonly {
    /** vždy s prefixem `custom_`, aby nekolidovalo s id ze šablony */
    readonly id: string;
    readonly section: "inputs" | "monitors";
    readonly text: string;
  }[];
};

export type PresetOverridePatch = {
  monitoring?: Partial<MonitoringPreset>;
  inputs?: {
    add?: InputChannel[];
    remove?: string[];
    replace?: InputReplacePatch[];
    /** Legacy alias kept for read compatibility. */
    removeKeys?: string[];
    update?: PartialInputUpdate[];
  };
};

export type MusicianSetupPreset = {
  inputs: InputChannel[];
  monitoring: MonitoringPreset;
};

export type PowerRequirement = {
  voltage: number;
  sockets: number;
};

/** Talkback "typ" – šablona pro talkback input. */
export interface TalkbackType {
  type: "talkback_type";
  id: string;
  label: string;
  group: Group; // "talkback"
  input: {
    key: string; // např. "tb_{ownerKey}"
    label: string; // např. "Talkback ({ownerLabel})"
    note?: string;
  createdAt?: string;
  updatedAt?: string;
  };
}

/** Kdo odposlech na místě dodává. */
export type MonitorSupplier = "band" | "foh";

/** Monitor mix typ (zatím se nepromítá do FOH input listu). */
export type Monitor =
  | {
      type: "monitor";
      id: string;
      label: string;
      kind: "iem";
      supplier: MonitorSupplier;
      mode: "mono" | "stereo";
      wireless: boolean;
    }
  | {
      type: "monitor";
      id: string;
      label: string;
      kind: "wedge";
      supplier: MonitorSupplier;
    };

/** Union všech entit v data/assets/presets */
export type PresetEntity = Preset | TalkbackType | Monitor;

/* ============================================================
 * Notes (pod tabulkami)
 * ============================================================ */

export type NoteSeverity = "info" | "warning";

export type NoteCondition = {
  monitors: {
    hasWedge?: true;
    hasBandSuppliedIem?: true;
    hasFohSuppliedIem?: true;
  };
};

export interface NoteLine {
  id: string;
  text: string;
  severity?: NoteSeverity;
  when?: NoteCondition;
  /** Verze šablony, ve které položka přibyla. Chybí-li, platí 0. */
  since?: number;
}

/** Notes template držíme jako data (JSON), ne hardcode v šabloně. */
export interface NotesTemplate {
  id: string;
  lang: "cs";
  inputs: NoteLine[];
  monitors: NoteLine[];
  /** Verze výchozí šablony, ze které soubor pochází. Chybí-li, platí 0. */
  version?: number;
}

/* ============================================================
 * Output view model (pipeline -> template)
 * ============================================================ */

/**
 * Hlavička dokumentu rozložená na části.
 *
 * Druh strany (INPUT LIST / STAGE PLAN) doplňuje renderer — liší se stránku od
 * stránky a doména nemá vědět, kolik má dokument stran. Verzálky dělá CSS, aby
 * v datech zůstaly názvy tak, jak je uživatel zadal.
 */
export interface DocumentHeaderModel {
  /** event: ["22. 8. 2026", "Zámek Bon Repos"] · general: ["Univerzální stage plan 2026"] */
  readonly contextParts: readonly string[];
  /** "12. 8. 2026" */
  readonly updatedDate: string;
}

/** Výstup pipeline – připraveno pro render (PDF) nebo export. */
export interface DocumentViewModel {
  meta: {
    projectId: string;
    bandName: string;

    purpose: StagePlanPurpose;

    /** Normalizovaná projektová data (pro debug/export i template) */
    eventDate?: string;
    eventVenue?: string;
    documentDate: string;
    note?: string;
  createdAt?: string;
  updatedAt?: string;

    /** Poslední změna obsahu rideru. Čte ji hlavička PDF. */
    contentUpdatedAt?: string;

    /** Části hlavičky, které renderer poskládá do mono řádku */
    header: DocumentHeaderModel;

    /** Volitelné: relativní cesta k logu (od root projektu) */
    logoFile?: string;
  };

  /**
   * Canonical FOH inputs (1 řádek = 1 fyzický input kanál).
   * Používá se pro validaci (limity, unikátní klíče) a pro deterministické číslování.
   */
  inputs: Array<{
    ch: number;
    key: string;
    label: string;
    baseLabel?: string;
    compactGroupKey?: string;
    channel?: "L" | "R";
    group: Group;
    note?: string;
    ownerRole?: Group;
    ownerMusicianId?: string;
    /** True when the label is computed by a formatter that ignores any rename (drum kick/snare/tom/floor families, every lead/back vocal row) — see `buildDocument.ts`'s `finalizedInputs` (task 12c). Optional like the other pipeline-only fields on this type: a synthetic filler channel inserted downstream in `assignPdfChannels` never carries it. */
    labelIsCanonical?: boolean;
  createdAt?: string;
  updatedAt?: string;
  }>;

  /**
   * View-only řádky pro Input list (to, co se tiskne do tabulky).
   * Umožňuje sloučení stereo párů do formátu "13+14" bez toho, aby se měnila kanonická data.
   */
  inputRows: Array<{
    no: string;
    label: string;
    note?: string;
  createdAt?: string;
  updatedAt?: string;
  }>;

  /**
   * Monitory (pro podmínky poznámek).
   * kind = "wedge" znamená klasický pódiový odposlech.
   */
  monitors: Array<{
    id: string;
    label: string;
    kind: "iem" | "wedge";
    supplier: MonitorSupplier;
  }>;

  /** Poznámky pod tabulkami (už vyfiltrované podle podmínek). */
  notes: {
    inputs: NoteLine[];
    monitors: NoteLine[];
  };

  monitorTableRows: Array<{
    no: string;
    output: string;
    note: string;
    ownerRole: Group;
    ownerMusicianId: string;
  }>;

  stageplan: {
    /** Rozmístění, které tisk kreslí. Dopočítává se v paměti, nikdy se neukládá (R8). */
    layout: StageplanLayout;
    lineupByRole: Partial<Record<StageplanInstrumentKey, StageplanPerson>>;
    leadVocals?: StageplanPerson[];
    inputs: Array<{
      channelNo: number;
      label: string;
      group: Group;
      ownerRole?: Group;
      ownerMusicianId?: string;
    }>;
    monitorOutputs: Array<{
      no: number;
      output: string;
      note: string;
      ownerRole?: Group;
      ownerMusicianId?: string;
    }>;
    powerByRole: Partial<
      Record<
        StageplanInstrumentKey,
        {
          hasPowerBadge: boolean;
          powerBadgeText: string;
        }
      >
    >;
  };
}
