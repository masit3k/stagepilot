// Co? Ruční kopie části `data/assets/presets/` pro doménové testy muzikanta.
// Proč? Doménové testy nedělají I/O a root tsconfig neumí importovat JSON;
// rozjetí s katalogem zachytí `src/app/usecases/musicianFile.integration.test.ts`.
import type { PresetEntity } from "../model/types.js";

export const MUSICIAN_TEST_PRESETS: readonly PresetEntity[] = [
  {
    type: "preset",
    id: "bass_synth",
    label: "Bass synth",
    group: "bass",
    inputs: [
      {
        key: "bass_synth",
        label: "Bass synth",
        note: "TS jack 6.3mm – DI box",
      },
    ],
    setupGroup: "bass_synth",
  },
  {
    type: "preset",
    id: "el_bass_mic",
    label: "Electric bass cabinet mic",
    group: "bass",
    inputs: [
      {
        key: "el_bass_mic",
        label: "Electric bass cabinet mic",
        note: "Beta 52A / D112 / e602 / D6 – boom mic stand",
      },
    ],
    setupGroup: "bass_mic",
    presetRole: "addition",
  },
  {
    type: "preset",
    id: "el_bass_xlr_amp",
    label: "Electric bass guitar",
    group: "bass",
    inputs: [
      {
        key: "el_bass_xlr_amp",
        label: "Electric bass guitar",
        note: "XLR out from amp",
      },
    ],
    setupGroup: "electric_bass",
    presetRole: "primary",
  },
  {
    type: "preset",
    id: "el_bass_xlr_pedalboard",
    label: "Electric bass guitar",
    group: "bass",
    inputs: [
      {
        key: "el_bass_xlr_pedalboard",
        label: "Electric bass guitar",
        note: "XLR out from pedalboard",
      },
    ],
    setupGroup: "electric_bass",
    presetRole: "primary",
  },
  {
    type: "preset",
    id: "ac_guitar",
    label: "Acoustic guitar",
    group: "guitar",
    inputs: [
      {
        key: "ac_guitar",
        label: "Acoustic guitar",
        note: "TS jack 6.3mm – DI box",
      },
    ],
  },
  {
    type: "preset",
    id: "el_guitar_mic",
    label: "Electric guitar (mic)",
    group: "guitar",
    inputs: [
      {
        key: "el_guitar_mic",
        label: "Electric guitar",
        note: "Mic on cabinet – small boom mic stand",
      },
    ],
  },
  {
    type: "preset",
    id: "el_guitar_xlr_mono",
    label: "Electric guitar (XLR mono)",
    group: "guitar",
    inputs: [
      {
        key: "el_guitar_xlr",
        label: "Electric guitar",
        note: "XLR out from pedalboard",
      },
    ],
  },
  {
    type: "preset",
    id: "keys_mono_jack",
    label: "Keys mono jack",
    group: "keys",
    inputs: [{ key: "keys", label: "Keys", note: "TS jack 6.3mm – DI box" }],
  },
  {
    type: "preset",
    id: "keys_mono_xlr",
    label: "Keys mono XLR",
    group: "keys",
    inputs: [{ key: "keys", label: "Keys", note: "XLR out from rack" }],
  },
  {
    type: "preset",
    id: "keys_stereo_jack",
    label: "Keys stereo jack",
    group: "keys",
    inputs: [
      {
        key: "keys_l",
        label: "Keys L",
        baseLabel: "Keys",
        compactGroupKey: "keys_stereo_jack",
        channel: "L",
        note: "TS jack 6.3mm – DI box",
      },
      {
        key: "keys_r",
        label: "Keys R",
        baseLabel: "Keys",
        compactGroupKey: "keys_stereo_jack",
        channel: "R",
        note: "TS jack 6.3mm – DI box",
      },
    ],
  },
  {
    type: "preset",
    id: "vocal_no_mic",
    label: "Vocal (no mic)",
    group: "vocs",
    capabilities: ["vocal"],
    inputs: [
      {
        key: "voc_input",
        label: "Vocal",
        note: "BETA 58A, SE V7, SM58 – boom mic stand (provided by FOH)",
      },
    ],
  },
  {
    type: "preset",
    id: "vocal_wired",
    label: "Vocal (wired)",
    group: "vocs",
    capabilities: ["vocal"],
    inputs: [
      {
        key: "voc_input",
        label: "Vocal",
        note: "Own wired mic – boom mic stand",
      },
    ],
  },
  {
    type: "preset",
    id: "vocal_wireless",
    label: "Vocal (wireless)",
    group: "vocs",
    capabilities: ["vocal"],
    inputs: [
      {
        key: "voc_input",
        label: "Vocal",
        note: "Own wireless mic – boom mic stand",
      },
    ],
  },
  {
    type: "talkback_type",
    id: "talkback",
    label: "Talkback",
    group: "talkback",
    input: {
      key: "tb_{ownerKey}",
      label: "Talkback – {ownerLabel}",
      note: "BETA 58A, SE V7, SM58 – boom mic stand (provided by FOH)",
    },
  },
  {
    type: "monitor",
    id: "wedge_foh",
    label: "Wedge monitor (provided by FOH)",
    kind: "wedge",
    supplier: "foh",
  },
  {
    type: "monitor",
    id: "wedge_own",
    label: "Wedge monitor (own)",
    kind: "wedge",
    supplier: "band",
  },
  {
    type: "monitor",
    id: "iem_mono_wired_own",
    label: "IEM MONO wired (own)",
    kind: "iem",
    supplier: "band",
    mode: "mono",
    wireless: false,
  },
  {
    type: "monitor",
    id: "iem_stereo_wired_own",
    label: "IEM STEREO wired (own)",
    kind: "iem",
    supplier: "band",
    mode: "stereo",
    wireless: false,
  },
  {
    type: "monitor",
    id: "iem_stereo_wireless_own",
    label: "IEM STEREO wireless (own)",
    kind: "iem",
    supplier: "band",
    mode: "stereo",
    wireless: true,
  },
];
