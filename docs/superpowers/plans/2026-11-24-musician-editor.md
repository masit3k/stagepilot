# Editor muzikanta v Library — implementační plán

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Library dostane stránku Musicians (seznam, „New musician") a jeden formulář pro založení i úpravu muzikanta, který zapisuje přímo `catalog/musicians/<sekce>/<id>.json` ve stávajícím tvaru a při úpravě nepřepíše nic, co formulář nezná.

**Architecture:** Všechna pravidla R3–R10 žijí v čisté doméně `src/domain/musician/` (odvození id, pohled na katalog presetů, koncept formuláře `MusicianDraft`, čtení syrového souboru, validace a sestavení souboru). Rust dostane jeden tenký příkaz `write_musician` nad `serde_json::Value` (bezpečné id, shoda id, platná sekce, `MUSICIAN_EXISTS` napříč složkami, atomický zápis). Desktop volá Rust jen přes nový `packages/desktop/src/app/services/musiciansApi.ts`; stránky `LibraryMusiciansPage` a `LibraryMusicianFormPage` jsou vzorem `LibraryBandsPage` a `LibraryBandFormPage`.

**Tech Stack:** TypeScript (ESM, strict), React + Vite, Vitest (`environment: "node"`, bez jsdom; komponenty přes `renderToStaticMarkup`), Biome 1.9, Tauri 2 (Rust, `serde_json`).

**Spec:** `docs/superpowers/specs/2026-11-24-musician-editor-design.md` — **závazný**, včetně sekcí „Mimo rozsah", „Čemu se vyhnout", „Ponecháno na builderovi" a „Tvrzení k ověření v plánu". Plán z něj argumentuje; kde spec mlčí nebo nechává volbu, rozhoduje sekce *Rulings*. Kde ověření v kódu specu odporuje, je to v sekci *Otázky k rozhodnutí* hned níže.

---

## Otázky k rozhodnutí (před Taskem 1)

> **Rozhodnuto uživatelem 2026-11-24:** Q1 = výchozí volba (Ruling 1, návrat na seznam po založení i úpravě). Q2 = výchozí volba (Ruling 22, text „…Projects will not suggest them for vocals."). Spuštění plánu včetně commitů po tascích schváleno; pracuje se na větvi `feat/musician-editor` (z `main` @ `2d7488a`).

Ověření tvrzení specu v kódu (sekce *Ověření tvrzení specu* níže) našlo dva rozpory. Ani jeden neblokuje Tasky 1–7; plán pro oba volí výchozí řešení (Ruling 1, Ruling 22) a změna je lokální, ale **uživatel by je měl potvrdit před Taskem 8**.

**Q1 — Co po uložení: návrat na seznam, nebo „jako u kapely"?** Spec R12: „Po uložení: toast a návrat na seznam, **jako u kapely**." Kapela se ale na seznam **nevrací**: `LibraryBandFormPage.tsx:119-124` (`handleSave`) po založení nové kapely přejde na její stránku úpravy `/library/bands/<id>` a při úpravě zůstává na formuláři; na seznam vede jen tlačítko „Back to bands" (`:177-183`). Obě poloviny věty R12 nejdou splnit zároveň.
- *Výchozí volba plánu (Ruling 1):* doslovné „návrat na seznam" — po úspěšném uložení (založení i úpravě) toast „Musician saved." a `navigate("/library/musicians")`.
- *Alternativa:* chování kapely — po založení přechod na `/library/musicians/<id>`, po úpravě zůstat. Změna je jediný handler `handleSave` v Tasku 8.

**Q2 — Volba Vocal mic „none" a nabídka vokálů v projektu.** Spec R7: „Volba ‚none' znamená, že muzikant nezpívá a projekt ho nenabídne mezi vokály." Kód to potvrzuje jen napůl: `resolveLineupVocalCandidates` (`packages/desktop/src/app/domain/roles/resolveLineupVocalCandidates.ts:76-87`) muzikanta bez vokálního presetu **nevyřadí**, pokud je v sestavě projektu nebo má sekci `vocs`; jen ho přesune ze sekce `suggested` do `other_lineup_members`, odkud jde vybrat ručně. Rozhodnutí specu (vokál nepovinný mimo `vocs`, „none" nic nezapíše) to nemění; mění to jen to, co smí formulář uživateli slíbit.
- *Výchozí volba plánu (Ruling 22):* nápověda u Vocal mic říká „None — the musician does not sing. Projects will not suggest them for vocals." (nenavrhne, ne nenabídne).
- *Alternativa:* jiný text. Mění se jen řetězec v Tasku 8.

---

## Global Constraints

Platí pro **každý** task. Neopakují se v tělech tasků, ale jejich požadavky je implicitně obsahují.

### Výchozí stav pracovního stromu (neměnit, necommitovat)

Plán se psal a baseline měřil na `main` @ **`2d7488a`** s těmito necommitnutými změnami **třetí strany**:

```
 M docs/superpowers/specs/index.md
 M packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts
 M src/domain/project/deriveVocalOverlaysFromLineup.test.ts
 M src/domain/project/deriveVocalOverlaysFromLineup.ts
?? docs/superpowers/specs/2026-11-24-musician-editor-design.md
```

Žádný task tyhle soubory nemění ani nestageuje. Každý commit přidává **jen soubory vyjmenované v kroku Commit** (`git add <soubory>`, nikdy `git add -A` / `git add .` / `git commit -a`). Pokud je mezitím někdo commitne, nic se nemění — baseline níže je změřená s nimi.

### Vrstvy (z `CLAUDE.md`, nesmí se překročit)

- `src/domain/musician/` — čistá logika, nula I/O, nula vedlejších efektů. Sem patří **všechna** pravidla R3–R10 (spec R11).
- `packages/desktop/src-tauri/src/lib.rs` — jen souborový systém: bezpečné id, parsovatelný JSON, shoda `id`, platná `group`, existence souboru, atomický zápis. **Žádné serde typy entit**; muzikant se čte jako `serde_json::Value` (spec R11).
- `packages/desktop/` — UI. Tauri příkazy pro muzikanty **jen** přes `packages/desktop/src/app/services/musiciansApi.ts` (+ jméno v `tauriCommands.ts`). Stránka ani komponenta nikdy nevolá `invoke`.
- `packages/desktop/src/app/domain/**` — čisté funkce desktopu, bez Reactu a bez importu ze `services/`. Směr závislosti `services → app/domain → src/domain`.
- Formulář **nikdy** nezapisuje přes `musician_defaults` / `update_musician_defaults` (spec „Čemu se vyhnout").

### Importy a cesty (ověřeno na `2d7488a`)

- Uvnitř `src/domain/**` se v produkčním kódu píše přípona `.js` (vzor `src/domain/band/bandId.ts:1`: `from "../ids/slug.js"`). Testy v `src/domain/**` importují bez přípony nebo s `.js` — obojí funguje (vzor `src/domain/setup/resolveEffectiveProjectSetup.test.ts:2-3` s `.js`).
- Desktop importuje doménu **bez přípony**. Hloubka:
  - z `packages/desktop/src/app/services/` a `app/pages/` → `../../../../../src/domain/...` (5×, vzor `bandsApi.ts:2-14`, `LibraryBandFormPage.tsx:2-6`);
  - z `packages/desktop/src/app/domain/<x>/` a `app/components/<x>/` → `../../../../../../src/domain/...` (6×, vzor `bandFormModel.ts:1-13`, `BandLineupSection.tsx:2-7`).
- UI primitiva z `app/components/<x>/`: `../../../components/ui/...` (vzor `BandLineupSection.tsx:8-9`); z `app/pages/`: `../../components/ui/...` (vzor `LibraryBandsPage.tsx:2-4`).
- `DrumsPartsEditor` z `app/components/musician/`: `../../../components/setup/DrumsPartsEditor` (soubor `packages/desktop/src/components/setup/DrumsPartsEditor.tsx`, export `DrumsPartsEditor` na ř. 121, props `{ setup: DrumDefinition; onChange: (next: DrumDefinition) => void }` na ř. 16-19).
- `packages/desktop/tsconfig.json` má `lib: ["ES2020", …]`, `noUnusedLocals`, `noUnusedParameters` a typově kontroluje i každý soubor `src/domain/**`, který desktop importuje. **Nepoužívej** `Array.prototype.at`, `String.prototype.replaceAll`, `Object.hasOwn`, `Array.prototype.findLast`.
- Root `tsconfig.json` nemá `resolveJsonModule`: soubory pod `src/` **nesmí** importovat `.json`.

### Testy

- Vitest, jediný `vitest.config.ts` v rootu (`environment: "node"`), pouští i testy v `packages/desktop/`. **jsdom se nezavádí.** Komponenty přes `renderToStaticMarkup` z `react-dom/server` (vzor `packages/desktop/src/app/components/band/BandLineupSection.test.tsx:1-11`).
- Mock Tauri: `vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));` před importy, odpovědi přes `vi.mocked(invoke).mockResolvedValueOnce` / `mockRejectedValueOnce` (vzor `packages/desktop/src/app/services/bandsApi.test.ts:1-18`).
- Rust testy nad temp adresářem přes `temp_test_dir` v modulu `tests` v `packages/desktop/src-tauri/src/lib.rs` (modul od ř. 2095, `temp_test_dir` ř. 2109-2117, import `use super::{…}` ř. 2097-2102).
- Integrační test FS → doména: vzor `src/infra/storage/catalogRepository.test.ts:1-28` (`makeTempRoot`, `writeJson`, `catalogPathsForRoot`, `loadCatalogRepository({ userDataRoot, dataRoot })`).
- **Každý task končí plným `npm test`** (ne jen jedním souborem); Rust task navíc `cargo test` v `packages/desktop/src-tauri`; tasky, které mění `packages/desktop/**`, navíc desktop `tsc`.

### Baseline — měř deltu, nikdy úspěch podle absolutní nuly

Změřeno **2026-11-24 na `main` @ `2d7488a` + necommitnuté změny třetí strany výše** (BASE pro všechna porovnání):

| Kontrola | Baseline | Řádek výstupu |
|---|---|---|
| `npm test` | **191 souborů, 1550 testů: 1547 zelených, 3 padající** | ` Test Files  3 failed \| 188 passed (191)` / `      Tests  3 failed \| 1547 passed (1550)` |
| `npx tsc --noEmit` (root) | **0 chyb** (exit 0) | — |
| `cd packages/desktop && npx tsc --noEmit` | **14 chyb v 7 souborech** (exit 2), seznam níže | — |
| `cargo test` v `packages/desktop/src-tauri` | **51 passed, 0 failed, 0 warningů** | `test result: ok. 51 passed; 0 failed; 0 ignored; …` |
| `npx vite build` v `packages/desktop` | **projde** | `✓ built in 4.94s` |
| `npm run lint` (agregát) | **2047 errors v 1950 souborech** — **NEPOUŽÍVAT jako signál**, měřit po dotčených souborech (recept níže) | `Checked 1950 files in 7s. No fixes applied.` / `Found 2047 errors.` |

Tři trvale padající testy (předexistující, **neopravovat**):

1. `src/infra/fs/assetsPaths.test.ts` > assetsPaths > „resolves canonical drums setup blueprint path" — `expected '\repo\data\assets\setup-blueprints\dr…' to be '/repo/data/assets/setup-blueprints/dr…'` (oddělovač cest na Windows).
2. `src/infra/fs/repoAssets.test.ts` > loadRepository split sources > „loads notes template from AppData even when data root has no notes assets".
3. `src/infra/pdf/pdf.test.ts` > PDF export > „embeds the brand fonts, not a fallback" — `expected 'SpaceGrotesk-Light IBMPlexMono-Regular' to contain 'Space-Grotesk'`. (Spec zmiňuje, že dokumentovaná baseline měla 2; potvrzeno, že dnes jsou 3.)

Desktop tsc baseline (porovnávej **soubor + kód chyby**, ne číslo řádku):

```
src/app/components/setup/fields/BassFieldRendering.test.tsx        2× TS2322 ToggleFieldDef | ToggleWithStepperFieldDef
src/app/components/setup/instruments/bass/buildBassFields.test.ts  3× TS2345/TS2322
src/app/components/setup/instruments/keys/buildKeysFields.test.ts  3× TS2339 Property 'setCount'
src/app/domain/roles/applyDerivedVocalOverlays.test.ts             2× TS2352 Conversion ... to type 'PresetEntity'
src/app/pages/ProjectSetupPage.tsx                                 1× TS2322 Record<string, PresetEntity> | undefined
src/app/services/projectMaintenance.test.ts                        2× TS2353 'documentDate'
../../src/domain/stageplan/resolveStagePositionOrder.ts            1× TS2550 Property 'at'
```

**Očekávané počty po taskech** (kumulativně; když se liší, rozhoduje delta proti BASE — každý task přidá přesně tolik zelených testů, kolik jich jeho kroky vyjmenovávají; rozdíl patří do reportu tasku):

| Po tasku | Testové soubory | Zelené testy | Padající | `cargo test` |
|---|---|---|---|---|
| BASE | 191 | 1547 | 3 (baseline) | 51 |
| 1 | 193 (+2) | 1558 (+11) | 3 | 51 |
| 2 | 195 (+2) | 1587 (+29) | 3 | 51 |
| 3 | 196 (+1) | 1614 (+27) | 3 | 51 |
| 4 | 197 (+1, +1 test v existujícím souboru) | 1617 (+3) | 3 | 51 |
| 5 | 197 | 1617 | 3 | 59 (+8) |
| 6 | 198 (+1) | 1624 (+7) | 3 | 59 |
| 7 | 201 (+3) | 1633 (+9) | 3 | 59 |
| 8 | 203 (+2) | 1640 (+7) | 3 | 59 |
| 9 | 203 (+2 testy v existujícím souboru) | 1642 (+2) | 3 | 59 |

**Lint — `npm run lint` je pro deltu nepoužitelný** (99 % nálezů je CRLF: `core.autocrlf=true`, Biome čeká LF; počet se mezi běhy hýbe). Pro **upravený** soubor jediná platná metoda je LF-normalizovaná kopie na HEAD i na BASE:

```bash
# $SCRATCH = scratchpad session. biome.json MUSÍ ležet v kořeni scratch stromu.
S="$SCRATCH/lintcheck"; F=packages/desktop/src/app/shell/routes.ts
mkdir -p "$S/head/$(dirname $F)" "$S/base/$(dirname $F)"
cp biome.json "$S/head/"; cp biome.json "$S/base/"
tr -d '\r' < "$F" > "$S/head/$F"
git show 2d7488a:"$F" | tr -d '\r' > "$S/base/$F"
npx biome check "$S/head/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
npx biome check "$S/base/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
```

Delta = nálezy na HEAD, které na BASE nejsou. Recept platí pro `.ts`, `.tsx` i `.css`. Rust Biome nekontroluje — tam je signálem `cargo test` bez nových warningů. **Nové soubory** se kontrolují přímo: `npx biome check --write <soubor>` (jen bezpečné opravy), pak `npx biome check <soubor>` → `Checked 1 file … No fixes applied.` bez chyb; hlásí-li druhá kontrola CRLF/format, normalizuj konce řádků (`tr -d '\r'`) a pusť `--write` znovu. **Nikdy** `npm run format` ani `biome format --write .` nad celým repem.

Nesouvisející předexistující selhání (testy, tsc, lint) se **neopravují**. Narazíš-li na ně, napiš je do reportu tasku i s nabídkou, zda je má člověk chtít opravit.

### Rozhraní a texty

- Jazyk UI i chybových zpráv domény je **angličtina** (spec R2). Přesné texty chyb jsou v tabulce u Tasku 2 a jsou závazné.
- Toasty: `const { notify } = useToast();` z `packages/desktop/src/components/ui/toast/useToast` (vzor `LibraryBandFormPage.tsx:7`, `:61`), `notify("success" | "error", message)`.
- Navigační guard: `registerNavigationGuard({ isDirty, save })` v `useEffect`, úklid `registerNavigationGuard(null)` (vzor `LibraryBandFormPage.tsx:84-93`). Seznamové stránky guard ruší (`LibraryBandsPage.tsx:29`, `:53`).
- Prázdný stav: `EmptyState` z `packages/desktop/src/components/ui/EmptyState.tsx` (props `icon`, `title`, `description?`, `action?`, ř. 11-21); ikony `Inbox`, `Info` z `components/ui/icons`.
- Chyby u polí: `FieldErrors` (`packages/desktop/src/app/components/band/FieldErrors.tsx`), po Tasku 8 generický (Ruling 18).
- Tlačítka: `button-primary`, `button-secondary`, `button-ghost`; lišta akcí `setup-action-bar setup-action-bar--equal` (vzor `LibraryBandFormPage.tsx:176-192`).
- **Žádné inline styly** (`style={…}`) v nových souborech; nové třídy patří do `packages/desktop/src/styles/features/library.css`.
- Funkce do ~40 řádků (CLAUDE.md); delší komponentu rozděl na podkomponenty v témže souboru.

### Commit

- **Jednořádková zpráva bez těla a patičky** — hook obojí odmítne.
- Formát `<typ>(<scope>): <co>`, anglicky, malými písmeny na začátku, bez tečky. Scope: `musician`, `library`, `tauri`, `band`.
- Každý task končí krokem „Commit". **Commity se provádí, jen když člověk spuštění plánu výslovně schválil.**

### Měř, nepředpokládej

Každá cesta, symbol a číslo řádku v plánu je ověřené k `2d7488a` (čtením nebo grepem při psaní plánu); co ověřit nešlo, je označeno **„neověřeno"**. Než se o číslo řádku opřeš, ověř ho — předchozí task mohl soubor posunout; rozhoduje symbol, ne řádek. Tvrzení o datech v `%APPDATA%/StagePilot/` ověřuj čtením (skript do souboru v `$SCRATCH`, ne do heredocu); **nic pod `%APPDATA%` tasky nemění** — zápis tam dělá jen člověk při ručním ověření.

---

## Review Focus

Pět vstupů, které spec implikuje, ale výslovně je netestuje, seřazeno podle pravděpodobnosti, že kousnou uživatele. Každý má test v tasku, který vlastní kód.

1. **Ručně psaný soubor s aliasem presetu** (`"ref": "wedge"`, `"el_bass_xlr"`, `"keys_jack"` — aliasy z `src/domain/model/presetAliases.ts:1-10`). Pipeline je rozřeší (`resolvePresetIdAlias`), takže soubor v projektu funguje. Očekávání: formulář ho otevře (alias = známý preset), a když uživatel volbu nezmění, zapíše položku zpět **s původním aliasem**. → Task 3, test „opens a file that uses a preset alias and writes the alias back unchanged".
2. **Jméno, ze kterého nevznikne id** (`First name "—"`, `Last name "!!"`) nebo vznikne rezervované `new`. Očekávání: chyba u jména, nic se nezapíše. → Task 2, testy „rejects a name that produces an empty id" a „rejects a name that produces the reserved id new".
3. **Nový muzikant: uživatel upraví Kit, pak přepne sekci na `bass`.** Draft si sadu drží (Ruling 4). Očekávání: soubor basisty **nemá** `drum_setup`. → Task 2, test „never writes drum_setup outside the drums section".
4. **Úprava: vymazání Power sockets u souboru, jehož `requirements` nese i jiné klíče.** Očekávání: zmizí jen `power`, ostatní klíče zůstanou; když `requirements` zůstane prázdné, zmizí celé. → Task 3, testy „clearing power keeps other requirements" a „clearing the only power requirement removes requirements".
5. **Úprava muzikanta, jehož soubor mezitím zmizel nebo leží v jiné složce sekce.** Očekávání: Rust zápis odmítne (`MUSICIAN_NOT_FOUND`), nezaloží druhý soubor, UI ukáže chybový toast. → Task 5, testy `write_musician_update_refuses_a_missing_file` a `write_musician_update_never_creates_a_file_in_another_section`; Task 6 test „maps a backend failure to writeFailed".

---

## Rulings

Rozhodnutí, která spec nechal na builderovi, nebo kde se spec dotýká kódu, o kterém nic neříká. Formát: *co — proč — co to stojí, když je to špatně*.

**Ruling 1 — po úspěšném uložení toast „Musician saved." a návrat na `/library/musicians` (založení i úprava).** Spec R12 říká „návrat na seznam" i „jako u kapely", kapela se ale na seznam nevrací (Q1). Plán drží doslovné „návrat na seznam". — Cena: když uživatel v Q1 zvolí chování kapely, mění se jeden handler v Tasku 8.

**Ruling 2 — chyba domény je `{ code, field, message }`; `field` je „path" z `ARCHITECTURE.md` §7.** Spec R9 chce „tvar `code, message, path`". Chyby kapely nesou jen `{ field, message }` (`src/domain/band/buildBandFromDraft.ts:26-29`); muzikant přidá `code`, aby testy porovnávaly kód a ne text, a `field` slouží jako cesta k poli formuláře. `field` je strukturálně kompatibilní s generickým `FieldErrors` (Ruling 18). — Cena: žádná.

**Ruling 3 — rozdělení domény do souborů v `src/domain/musician/`:** `musicianId.ts` (R3), `musicianPresetCatalog.ts` (pohled na katalog presetů pro R7/R8, popisky voleb), `musicianDraft.ts` (typ konceptu, prázdný koncept, `toggleInstrumentRef`), `buildMusicianFile.ts` (kontext, validace R6–R9, sestavení souboru, větev úpravy R10), `readMusicianFile.ts` (syrový soubor → koncept, odmítnutí nezobrazitelného souboru R10), `musicianTestPresets.ts` (testovací kopie katalogu, Ruling 26). Každý soubor jedna odpovědnost; validace a sestavení jsou spolu, protože sestavení bez validace nesmí existovat (vzor `buildBandFromDraft`). — Cena: žádná.

**Ruling 4 — tvar konceptu `MusicianDraft`:**

```ts
export type MusicianGenderChoice = "m" | "f" | "unspecified";
export type MusicianDraft = {
  readonly firstName: string;
  readonly lastName: string;
  readonly section: MusicianSection | null;   // null = ještě nevybráno (nový muzikant)
  readonly gender: MusicianGenderChoice;
  readonly kit: DrumDefinition;                // drží se vždy; zapíše se jen u sekce drums
  readonly instrumentRefs: readonly string[];  // v pořadí výběru / pořadí v souboru
  readonly vocalRef: string | null;            // null = „None"
  readonly monitorRef: string | null;
  readonly powerSockets: string;               // text z pole; "" = nevyplněno
};
```

`kit` je vždy přítomný (nový muzikant `createDefaultDrumDefinition()`), aby přepnutí sekce tam a zpět neztratilo rozdělanou sadu; zápis ho mimo `drums` ignoruje (Review Focus 3). `powerSockets` je text, protože validace „celé číslo 1–12 nebo prázdné" (R9) se musí dát vyjádřit i pro nesmysl, který uživatel napíše. — Cena: žádná; koncept je interní typ mezi formulářem a doménou.

**Ruling 5 — aliasy presetů: vyhledává se přes `resolvePresetIdAlias`, nezměněná položka si nechá původní `ref`.** Pipeline aliasy rozřeší (`src/domain/model/presetAliases.ts:12-14`; volá se např. v `resolveMusicianHasVocalCapability.ts:27`, `buildPdfMonitorRows.ts:107`), takže soubor s aliasem není „odkaz na preset, který v katalogu není" (R10). Koncept drží kanonické id (`el_bass_xlr` → `el_bass_xlr_amp`), aby formulář ukázal správnou volbu; při zápisu nezměněné volby se vrátí syrová položka s aliasem (R10). Dnešní soubory aliasy nepoužívají (ověřeno čtením všech 16 souborů v `%APPDATA%/StagePilot/catalog/musicians/`). — Cena: žádná.

**Ruling 6 — třídění katalogu pro formulář.** Ze vstupu `PresetEntity[]` (`listPresets()`):
- **vokál** = `type: "preset"` se schopností `vocal` (dnes `vocal_no_mic`, `vocal_wired`, `vocal_wireless`);
- **nástroj** = `type: "preset"` bez schopnosti `vocal` a s `group !== "talkback"`;
- **monitor** = `type: "monitor"`;
- `talkback_type` se nenabízí nikde.
Položka `kind: "preset"`, jejíž `ref` vede na monitor nebo `talkback_type`, a položka `kind: "monitor"`, jejíž `ref` vede na cokoli jiného než monitor, je pro R10 „odkaz na preset, který v katalogu není" → soubor se neotevře. — Cena: ručně rozbitý soubor uživatel opraví ručně, jako dnes.

**Ruling 7 — odlišení shodných popisků: `label (poznámka prvního vstupu)`, záložně `label (id)`.** Oba primární basové presety mají `label: "Electric bass guitar"`, ale liší se `inputs[0].note` („XLR out from amp" / „XLR out from pedalboard", ověřeno v `data/assets/presets/groups/bass/`). Popisek volby je `preset.label`; když stejný popisek nese víc presetů téhož druhu (nástroje / vokály / monitory zvlášť) a jejich první poznámky jsou neprázdné a navzájem různé, přidá se ` (<note>)`, jinak ` (<id>)`. Výsledek: „Electric bass guitar (XLR out from amp)", „Electric bass guitar (XLR out from pedalboard)". Žádný jiný popisek se dnes neshoduje. — Cena: kdyby katalog později přidal shodné popisky bez poznámek, uživatel uvidí id.

**Ruling 8 — Instruments: zaškrtávací seznam seskupený podle `preset.group`; zaškrtnutí alternativy (stejný `setupGroup`) **nahradí** dosavadní volbu.** Logika je v doméně (`toggleInstrumentRef`, Task 2), aby UI neneslo pravidlo R7. Validace zůstává i tak (soubor nebo koncept mohou alternativy obsahovat odjinud). Sdílený klíč vstupu (např. `keys_mono_jack` + `keys_mono_xlr`, oba klíč `keys`) se **nenahrazuje** — nejsou to deklarované alternativy; ukáže se chyba při uložení. — Cena: uživatel u kláves uvidí chybu místo automatického přepnutí.

**Ruling 9 — pořadí voleb Instruments: skupiny vlastní sekce první, pak ostatní v `GROUP_ORDER` (bez `talkback` a bez prázdných skupin); uvnitř skupiny podle popisku (`localeCompare(…, "en")`), při shodě podle id.** Spec R7 chce vlastní sekci nahoře; zbytek pořadí určuje pevné pořadí skupin (`src/domain/model/groups.ts:4-11`). Sekce `vocs` a `drums` nemají vlastní nástrojové presety (vokály jsou zvlášť, bicí jsou Kit), takže u nich pořadí začíná `bass`. Sekce `null` (nový, nevybraná) = jen `GROUP_ORDER`. — Cena: žádná.

**Ruling 10 — „beze změny obsahu" v kruhovém testu = hluboká rovnost hodnot a stejné pořadí klíčů; formátování se nezachová.** Dnešní soubory jsou odsazené 4 mezerami, mají CRLF a nekončí novým řádkem (ověřeno `od -c` na `drums/plasil_pavel.json`). Zápis používá `JSON.stringify(file, null, 2) + "\n"` jako kapela (`bandsApi.ts:212-214`). Pořadí klíčů se zachová tím, že sestavení úpravy začne kopií syrového objektu a jen přepisuje hodnoty (nové klíče jdou na konec). Kruhový test proto porovnává `JSON.stringify(built.file)` s `JSON.stringify(raw)` (pořadí klíčů je součástí řetězce). — Cena: první uložení existujícího souboru změní jeho whitespace; `git diff` souboru (pokud ho někdo verzuje) bude celý.

**Ruling 11 — Kit: nezměněná sada se zapíše jako syrová položka; změněná v kanonickém tvaru bez `null`.** `normalizeDrumDefinition` (`src/domain/drums/drumDefinition.ts:82-92`) dává `kicks: [k0, undefined]`, což `JSON.stringify` zapíše jako `null`. Kanonický zápis proto ořízne `kicks` na `kickCount` a `snares` na `snareCount` prvků a klíče píše v pořadí `createDefaultDrumDefinition` (`drumDefinition.ts:62-75`): `kickCount, kicks, snareCount, snares, hasHiHat, tomCount, floorCount, hasOverheads, pad, tracks`. „Nezměněná" = kanonický tvar konceptu se rovná kanonickému tvaru `parsePersistedDrumDefinition(raw.setup)`. Výsledek musí projít `parsePersistedDrumDefinition` (`drumDefinition.ts:180-182`), kterým ho čte loader (`catalogRepository.ts:59-64`) — test v Tasku 2. — Cena: žádná.

**Ruling 12 — gender.** Čtení: `"m"`/`"male"` → `"m"`, `"f"`/`"female"` → `"f"`, `"x"` nebo chybějící → `"unspecified"`; **jiná hodnota** (např. `"M"`, `42`) = soubor, který formulář neumí věrně zobrazit → neotevře se (R10). Zápis: když se volba nezměnila proti načtené, syrová hodnota (i chybějící klíč) zůstane; jinak `"m"` / `"f"`, resp. klíč se odstraní u „not specified" (R5). Nový muzikant: `"unspecified"` = žádný klíč. Popisky voleb: „male", „female", „not specified". — Cena: soubor s neobvyklou hodnotou gender otevře uživatel až po ruční opravě.

**Ruling 13 — Power sockets.** Text se ořízne; `""` = nevyplněno, jinak musí odpovídat `/^\d+$/` a hodnota 1–12 (R9). Zápis nového: vyplněno → `requirements: { power: { voltage: 230, sockets } }`, nevyplněno → bez `requirements`. Úprava: když se číslo rovná načtenému `requirements.power.sockets`, syrové `requirements` zůstane beze změny; jinak `requirements = { ...syrové, power: { ...syrové.power, voltage: syrové.power.voltage ?? 230, sockets } }`; vymazání odstraní `power` a, zůstane-li `requirements` bez klíčů, i `requirements` (Review Focus 4). Existující soubor s `sockets` mimo 1–12 se **otevře** a uložení neprojde, dokud ho uživatel neopraví (stejně jako chybějící monitor, R10); soubor, kde `requirements` není objekt nebo `power.sockets` není celé číslo, se neotevře. — Cena: žádná.

**Ruling 14 — jména se zapisují oříznutá; nezměněné (po oříznutí shodné s načteným) jméno zůstane syrové.** Dnešní soubory mají jména bez okrajových mezer, takže kruhový test drží. — Cena: žádná.

**Ruling 15 — Rust příkaz `write_musician(musicianId: string, json: string, expectNew: boolean)` nad čistou `write_musician_at(musicians_dir, musician_id, json, expect_new)`.** Kódy: `MUSICIAN_WRITE_FAILED` (nebezpečné id, neparsovatelný JSON, nesouhlas id, neplatná `group`, I/O), `MUSICIAN_EXISTS` (založení, soubor s id existuje v **kterékoli** ze šesti složek `drums, bass, guitar, keys, vocs, talkback` — loader prochází všechny role včetně `talkback`, `catalogRepository.ts:66-90`, a na duplicitním id spadne), `MUSICIAN_NOT_FOUND` (úprava, `catalog/musicians/<group>/<id>.json` neexistuje). `group` smí být jen pět sekcí (spec R11). Zápis přes stávající `write_catalog_json` (`lib.rs:388-393`, vytvoří složku a volá `atomic_write_bytes`); zapisuje se **původní text** `json`, ne re-serializovaná hodnota, aby přežilo pořadí klíčů z domény (stejný princip jako `ensure_json_matches_id`, `lib.rs:365-377`). — Cena: žádná.

**Ruling 16 — kolize id při založení se hlídá proti id **všech** souborů z `list_catalog_musicians` (malými písmeny), bez ohledu na sekci.** Spec R3 „v kterékoli sekci"; Rust to při zápisu zopakuje (Ruling 15), doména dává čitelnou chybu u jména dřív. Hodnota bez řetězcového `id` se do množiny nezapočítá. — Cena: žádná.

**Ruling 17 — rezervované id `new`.** Trasa `/library/musicians/new` by jinak kolidovala s muzikantem id `new` (vzor `NEW_BAND_ROUTE_SEGMENT`, `routes.ts:78-79`). `NEW_MUSICIAN_ROUTE_SEGMENT = "new"` v `routes.ts`; doména dostane `reservedIds` v kontextu. Slug „příjmení jméno" s dvěma neprázdnými jmény obsahuje `_`, takže `new` vznikne jen ze jména typu `New` + `!!` — test to přesto drží (Review Focus 2). — Cena: žádná.

**Ruling 18 — `FieldErrors` a `hasFieldError` se zobecní na libovolný typ pole; chování pro kapelu se nemění.** Spec R9 chce chyby „stejným způsobem jako ve formuláři kapely (`FieldErrors.tsx`)". Dnešní signatura je pevně `BandDraftError`/`BandDraftField` (`FieldErrors.tsx:1-17`). Nová: `FieldErrors<F extends string>({ errors: readonly { readonly field: F; readonly message: string }[]; field: F })`, `hasFieldError<F extends string>(errors, field: F)`. Volání v kapele se odvodí na `F = BandDraftField` beze změny zdrojáku. Soubor zůstává v `app/components/band/` (přesun by zasahoval do čtyř importů editoru kapely). — Cena: muzikant importuje z adresáře kapely.

**Ruling 19 — popisky sekcí: `groupLabel` z `BandLineupSection.tsx:30-32` se jen exportuje.** Spec R4 chce stejnou funkci jako editor kapely, aby se texty nerozešly. Přesun do sdíleného modulu by byl druhý zásah do editoru kapely; přidání `export` je beze změny chování. — Cena: komponenty muzikanta importují z komponenty kapely.

**Ruling 20 — odkaz na Musicians: záložky `LibraryTabs` (Bands | Musicians) nahoře na obou seznamových stránkách; `/library` zůstává seznam kapel.** `/library` i `/library/bands` dnes renderuje `LibraryBandsPage` (`ShellRouter.tsx:168-170`) a její komentář (`LibraryBandsPage.tsx:17-20`) počítá s „vlastní záložkou" pro muzikanty. Záložky jsou dvě tlačítka `button-ghost` v `<nav aria-label="Library">`, aktivní nese `aria-current="page"` a třídu `library-tabs__tab--active`. Hlavní navigace (`navItems.ts:18`) svítí Library pro celé `/library*`, takže se nemění. — Cena: žádná.

**Ruling 21 — vzhled formuláře: kořen `panel musician-form`, bloky `lineup-card` (jako kapela), pole `form-grid`; nové třídy jen `.musician-form`, `.musician-form__instruments`, `.musician-form__instrument-group`, `.library-tabs`, `.library-tabs__tab--active` v `styles/features/library.css`.** Třída `band-form` se pro muzikanta nepoužije, protože nese layout řádků sestavy (`library.css:37-80`). — Cena: žádná.

**Ruling 22 — texty nápověd.** U Vocal mic: „None — the musician does not sing. Projects will not suggest them for vocals." (Q2). Poznámka při úpravě (R12): „Changes apply to every project that uses this musician. Changes saved on a project's lineup slot still take precedence." U zamčené sekce: „The section cannot be changed after the musician is created." — Cena: jen texty.

**Ruling 23 — seznam Musicians stavěný ze syrových hodnot.** Řádek = id, popisek „Příjmení Jméno" (stejně jako `musicianLabel`, `bandFormModel.ts:132-138`, přes `resolveMusicianDisplayName` z `app/domain/ui/musicianDisplayName.ts:15-23`), sekce (`groupLabel`, Ruling 19; pro `talkback` `getRoleDisplayName` → „TALKBACK"). Řazení: `GROUP_ORDER`, uvnitř popisek (`localeCompare(…, "en")`), pak id. Hodnota bez řetězcového `id` nebo s `group` mimo `GROUP_ORDER` je řádek `kind: "error"` s textem „Unreadable musician file" a bez tlačítka Edit (vzor řádků „Unreadable" kapel, `LibraryBandsPage.tsx:111-123`). — Cena: žádná.

**Ruling 24 — načtení pro úpravu: `list_catalog_musicians` + najít hodnotu se shodným `id`.** Žádná hodnota → stav „not found" (vzor `LibraryBandFormPage.tsx:212-215`); víc hodnot se stejným id → stav „cannot be opened" s důvodem „More than one file uses this id." (loader by na tom spadl). — Cena: žádná.

**Ruling 25 — neznámé položky `presets` a jejich pořadí.** „Nepoznaná" položka = objekt s `kind`, který není `"preset"`, `"drum_setup"` ani `"monitor"` (tedy i `"talkback"`); taková se zachová a zapíše na konec v původním pořadí (R10). Položka, která není objekt, nebo nemá řetězcový `kind`, nebo `kind: "preset"`/`"monitor"` bez řetězcového `ref`, je důvod soubor neotevřít. — Cena: žádná.

**Ruling 26 — testovací katalog `src/domain/musician/musicianTestPresets.ts` je ruční kopie části `data/assets/presets/`.** Root `tsconfig.json` nemá `resolveJsonModule` a doménové testy nedělají I/O. Soubor exportuje `MUSICIAN_TEST_PRESETS: readonly PresetEntity[]` s přesnými hodnotami (`id`, `label`, `group`, `capabilities`, `setupGroup`, `presetRole`, `inputs[].key/label/note`) těchto presetů: `bass_synth`, `el_bass_mic`, `el_bass_xlr_amp`, `el_bass_xlr_pedalboard`, `ac_guitar`, `el_guitar_mic`, `el_guitar_xlr_mono`, `keys_mono_jack`, `keys_mono_xlr`, `keys_stereo_jack`, `vocal_no_mic`, `vocal_wired`, `vocal_wireless`, `talkback` (`talkback_type`), monitory `wedge_foh`, `wedge_own`, `iem_mono_wired_own`, `iem_stereo_wired_own`, `iem_stereo_wireless_own`. Hodnoty opiš z `data/assets/presets/**` (ne z tohoto plánu). Integrační test v Tasku 4 ale čte **skutečné** `data/assets`, takže rozjetí kopie od katalogu odhalí. — Cena: kopie se může rozejít s katalogem; Task 4 to zachytí.

**Ruling 27 — po uložení se v shellu nic neobnovuje.** Muzikanti nejsou ve stavu shellu (`ShellRouter.tsx:28-44` drží jen `bands` a `projects`); formulář kapely i sestava projektu je čtou při každém načtení (`bandsApi.ts:130-142`, `get_band_setup_data`). — Cena: žádná.

---

## Ověření tvrzení specu (sekce „Tvrzení k ověření v plánu" + odkazy v textu specu)

Ověřeno čtením/grepem na `2d7488a` při psaní plánu.

| # | Tvrzení specu | Výsledek | Důkaz | Co z toho plyne |
|---|---|---|---|---|
| T1 | `LibraryBandFormPage.tsx` a `saveBandDraft` jako vzor (struktura, toasty, chování při odchodu) | **Potvrzeno, s výhradou** | Struktura: `LibraryBandFormPage.tsx:55-195` (stav `LoadState` ř. 43-47, `useBandFormData` ř. 198-231, `useBandPersistence` ř. 250-286, `reportSaveResult` ř. 289-310, `BandFormStatus` ř. 327-362). Toasty: `notify` ř. 61, 291, 304-309. Odchod: guard ř. 84-93. `saveBandDraft`: `bandsApi.ts:169-210` (doména nejdřív ř. 173-174, zápis ř. 188-194, `BAND_EXISTS` → chyba u jména ř. 198-206, výsledek jako unie ř. 144-162). **Výhrada:** po uložení se kapela na seznam nevrací (ř. 119-124). | Rozpor s R12 „návrat na seznam, jako u kapely" → **Q1**, Ruling 1. |
| T2 | `ownerKey`/`ownerLabel` u `kind: "preset"` nečte ani Rust (`get_band_setup_data`) | **Potvrzeno** | `grep -n "owner" lib.rs` → jen `default_talkback_owner_id` (ř. 56, 1259) a vlastník `musician_defaults` (ř. 1898-1940). `get_band_setup_data` kopíruje `presets` celé jako `Value` (ř. 1104-1111) a čte z nich jen `kind: "monitor"` (ř. 1083-1097). V TS: `ownerKey` jen v typu talkbacku (`types.ts:278-279`) a v `buildPdfTalkback.ts:50-60` (šablona `{ownerKey}` talkbacku). | R7 „nové položky nenesou `ownerKey`" je bezpečné. |
| T3 | `validateDrumDefinition` a `createDefaultDrumDefinition` v `src/domain/drums/` | **Potvrzeno** | `src/domain/drums/validateDrumDefinition.ts:17` (`validateDrumDefinition(definition): DrumValidationError[]`, chyba `{ code, field, message }` ř. 11-15); `src/domain/drums/drumDefinition.ts:62-75` (`createDefaultDrumDefinition()`); `parsePersistedDrumDefinition` ř. 180-182. | Task 2 je použije přímo. |
| T4 | Schopnost zpívat se v projektu odvozuje z presetu se schopností `vocal` (`resolveMusicianCapabilityDefaultInputs`, `supportsCapabilitySection`) | **Potvrzeno ve věci, jména nepřesná, důsledek „nenabídne" vyvrácen** | Nabídka vokálů: `resolveMusicianHasVocalCapability` (`src/domain/project/resolveMusicianHasVocalCapability.ts:21-33`, čte `capabilities: ["vocal"]` přes alias) volaná z `resolveLineupVocalCandidates.ts:73-75` a `applyDerivedVocalOverlays.ts:46`. `resolveMusicianCapabilityDefaultInputs` **není exportovaná funkce**, je to lokální `useCallback` v `ProjectSetupPage.tsx:949-956`; `supportsCapabilitySection` (`src/domain/lineup/resolveLineupInstrumentMembership.ts:76-85`) řeší sekce sestavy podle prefixu klíče (`voc_`, ř. 57-62), ne vokály. Muzikant bez vokálního presetu, který je v sestavě nebo má sekci `vocs`, zůstává v nabídce jako `other_lineup_members` (`resolveLineupVocalCandidates.ts:76-87`). | Rozhodnutí R7 stojí; text nápovědy nesmí slibovat „nenabídne" → **Q2**, Ruling 22. |
| T5 | Pořadí položek v `presets` nemá vliv na pořadí řádků v PDF | **Potvrzeno pro dnešní katalog** | Finální řazení `inputs.sort(comparePdfInputs)` (`buildDocument.ts:771`); `comparePdfInputs` (`src/domain/pipeline/pdf/pdfOrdering.ts:62-98`) je úplné pořadí (skupina, bicí, vokál, kytara, pak lineup index, popisek, klíč) **kromě** skupiny `bass`, kde vrací `compareInputsForRole` (ř. 84-86) a remízu nechává stabilnímu řazení. Basové klíče mají různé priority (`orderInputsForRole.ts:4-9`: `el_bass_xlr_*` 0, `el_bass_mic` 1, `bass_synth` 2) a oba primární presety současně vybrat nejde (R7 `setupGroup`), takže remíza uvnitř jednoho basisty dnes nevznikne. Stejně `resolveDefaultMusicianSetup` řadí přes `orderInputs` a hlavní basový preset vybírá podle priority (`resolveDefaultMusicianSetup.ts:26-38`, `:84-100`). | Pořadí zápisu „sada, nástroje, vokál, monitor, nepoznané" (R10) je bezpečné. Nový basový preset se stejnou prioritou by to změnil — mimo rozsah. |
| T6 | `get_band_setup_data` zužuje nabídku jen při poli `members` (`lib.rs:1124-1163`) | **Potvrzeno** (blok je dnes `lib.rs:1124-1164`) | `if let Some(band_members) = json.get("members")…` ř. 1124; bez něj zůstane nabídka celého katalogu po rolích (ř. 1040-1122). | Žádný zásah do sestavy projektu (spec „Co se nemění"). |
| T7 | PDF dohledává muzikanta z katalogu podle id (`resolveDocumentContext.ts:45-46`) | **Potvrzeno** | `src/domain/pipeline/resolveDocumentContext.ts:44-46` (`repo.getMusician(musicianId)`). | — |
| T8 | `tauriCommands.ts` zná pro muzikanty jen `list_catalog_musicians` a `update_musician_defaults`; v `lib.rs` není zápis muzikanta | **Potvrzeno** | `tauriCommands.ts:9-10`; `lib.rs` `generate_handler!` ř. 2062-2090 bez zápisu muzikanta. | Task 5 přidá `write_musician`. |
| T9 | `listPresets()` (`bandsApi.ts:28`) nepotřebuje kapelu ani projekt | **Potvrzeno** | `bandsApi.ts:28-30` → `list_presets` (`lib.rs:1290-1293`, jen `load_preset_catalog_at`). | musiciansApi volá `LIST_PRESETS` sám (Task 6). |
| T10 | `groupLabel` v `BandLineupSection.tsx:31`; „LEAD VOCS" pro `vocs`, jinak `getRoleDisplayName` | **Potvrzeno** | `BandLineupSection.tsx:30-32`; `getRoleDisplayName` v `packages/desktop/src/projectRules.ts:419-430`. Funkce není exportovaná. | Ruling 19. |
| T11 | `wedge_foh` jako záložní monitoring (`setupConstants.ts:266`) | **Potvrzeno** | `packages/desktop/src/app/pages/shared/setupConstants.ts:266` (`const monitoring = { monitorRef: "wedge_foh" };`). | Výchozí monitor nového muzikanta (R8). |
| T12 | Formátovače PDF přijmou `male`/`female` i `m`/`f` (`vocals.ts:9-12`); gender jde do popisků (`vocals.ts:24-25`) | **Potvrzeno** | `src/domain/formatters/vocals.ts:9-13`, `:24-25`. | Ruling 12. |
| T13 | Štítek napájení (`buildPdfStageplan.ts:114`, `resolvePowerForStageplan.ts`) | **Potvrzeno** | `buildPdfStageplan.ts:105-118` (`powerBadgeText: \`${power.sockets}x ${power.voltage} V\``); `src/domain/stageplan/resolvePowerForStageplan.ts:9-21` bere `lineup[role][0]`. | Integrační aserce v Tasku 4. |
| T14 | Typ `Musician` `types.ts:250-263`; odchylky dat (`gender: "male"/"female"`, `ownerKey`/`ownerLabel`, `contactRef`) | **Potvrzeno** | `src/domain/model/types.ts:250-263`; čtení všech 16 souborů v `%APPDATA%/StagePilot/catalog/musicians/`: `gender` jen `"male"`/`"female"` u 4 zpěváků, `ownerKey`+`ownerLabel` u všech vokálních položek, `contactRef` u 2 basistů, žádný alias, žádný `talkback` muzikant, složka `talkback/` prázdná. | Kruhové testy (Task 3) používají tyto tvary. |
| T15 | „Odpovídá všem šestnácti dnešním souborům" (id = slug „příjmení jméno") | **Potvrzeno** | 16 souborů, každé `id` = `toIdSlug(lastName + " " + firstName)` (např. `Plašil`+`Pavel` → `plasil_pavel`, `Krečmerová`+`Eliška` → `krecmerova_eliska`). | — |
| T16 | C: „u bubeníka se uložené kanály při sestavení projektu nepoužijí (sada se bere ze slotu nebo z `drum_setup`)" | **Potvrzeno** (nad rámec požadavku) | `resolveEffectiveProjectSetup.ts:48-58`: `state.drumDefinitionByMusicianId` → jinak `drum_setup` muzikanta → jinak `createDefaultDrumDefinition()`. | Zamítnutí přístupu C stojí. |

---

## Pořadí tasků a proč

| Krok | Tasky | Co | Proč tady |
|---|---|---|---|
| **A — doména** | 1–4 | id + katalog; koncept, validace a zápis nového; čtení a úprava (R10); integrační a charakterizační testy | Čistá doména bez UI a bez Rustu, pod vitestem. Každý task jen přidává soubory/exporty, takže mezistav drží baseline. Task 4 ověří, že soubor z Tasku 2 přečte skutečný loader a pipeline. |
| **B — Rust** | 5 | `write_musician` | Nezávislý na TS; musí existovat dřív, než ho volá služba. |
| **C — desktop** | 6–9 | `musiciansApi`; seznam + trasy + záložky; formulář; odkaz z editoru kapely | Zdola nahoru: služba → seznam → formulář → jediný zásah do editoru kapely (R12) až nakonec, kdy cíl odkazu existuje. |

**Mezistav každého commitu drží baseline** (testy, oba tsc, cargo): žádný task nemění signaturu, jejíž konzument zůstane neupravený do dalšího commitu, a žádný test nečeká na kód z pozdějšího tasku. Mezi Taskem 7 a 8 vede tlačítko „New musician" na trasu, kterou ještě nikdo nerenderuje (`ShellRouter` vrátí `null` — prázdná plocha); to je funkčně neúplný, ale konzistentní stav bez pádu.

## Seznam tasků

| # | Název | Jednou větou |
|---|---|---|
| 1 | `deriveMusicianId` + pohled na katalog presetů | R3 id; třídění presetů na nástroje/vokály/monitory, aliasy, popisky voleb a skupiny Instruments (Rulings 5–7, 9, 26). |
| 2 | Koncept, validace a zápis nového muzikanta | `MusicianDraft`, `toggleInstrumentRef`, `buildMusicianDraftContext`, `buildMusicianFile` pro založení: R3–R9 (Rulings 2, 4, 8, 11–13, 16, 17). |
| 3 | Čtení souboru a úprava bez ztráty dat | `readMusicianFile` (R10 odmítnutí), větev úpravy v `buildMusicianFile` (R10 zachování), kruhové testy na tvarech dnešních souborů (Rulings 10–14, 24, 25). |
| 4 | Integrace s loaderem a pipeline + známé omezení | Soubor z domény → `loadCatalogRepository` → `buildDocument`; charakterizace odchylky slotu po změně vybavení nad `resolveEffectiveProjectSetup`. |
| 5 | Rust `write_musician` | Bezpečné id, shoda id, sekce, `MUSICIAN_EXISTS` napříč složkami, `MUSICIAN_NOT_FOUND`, atomický zápis (Ruling 15). |
| 6 | `musiciansApi.ts` | Načtení knihovny, `saveMusicianDraft` (doména → zápis → rozlišená unie). |
| 7 | Seznam Musicians, trasy a záložky Library | `buildMusicianListRows`, `LibraryTabs`, `LibraryMusiciansPage`, trasy, `ShellRouter` (R1, Rulings 20, 23). |
| 8 | Formulář muzikanta | `LibraryMusicianFormPage` + sekce formuláře, generický `FieldErrors`, export `groupLabel` (R2, R4–R9, R12, Rulings 1, 18, 19, 21, 22, 24). |
| 9 | Odkaz z prázdného stavu editoru kapely | „No musicians in your library yet" dostane akci na `/library/musicians/new` (R12). |

Po Tasku 9: **Ruční ověření** (poslední sekce plánu) — dělá člověk.

---

## Tasky

## KROK A — doména

### Task 1: `deriveMusicianId` + pohled na katalog presetů

Spec R3 (id), R7/R8 (zdroj voleb), Rulings 5–7, 9, 26. Jen nové soubory, nic existujícího se nemění.

**Files:**
- Create: `src/domain/musician/musicianId.ts`
- Create: `src/domain/musician/musicianId.test.ts`
- Create: `src/domain/musician/musicianPresetCatalog.ts`
- Create: `src/domain/musician/musicianPresetCatalog.test.ts`
- Create: `src/domain/musician/musicianTestPresets.ts` (testovací kopie katalogu, Ruling 26)

**Interfaces:**
- Consumes: `toIdSlug(value: string): string` (`src/domain/ids/slug.ts:28-36`); `LINEUP_ASSIGNMENT_ROLES`, `type LineupRole` (`src/domain/lineup/lineupAssignments.ts:1-9`, = `drums, bass, guitar, keys, vocs`); `GROUP_ORDER`, `type Group` (`src/domain/model/groups.ts:4-13`); `resolvePresetIdAlias(id)` (`src/domain/model/presetAliases.ts:12-14`); typy `Preset`, `Monitor`, `PresetEntity` (`src/domain/model/types.ts:301-311`, `:395-414`).
- Produces (používají Tasky 2–8):

```ts
// src/domain/musician/musicianId.ts
export function deriveMusicianId(firstName: string, lastName: string): string;

// src/domain/musician/musicianPresetCatalog.ts
export type MusicianSection = LineupRole;
export const MUSICIAN_SECTIONS: readonly MusicianSection[];        // = LINEUP_ASSIGNMENT_ROLES
export function isMusicianSection(value: unknown): value is MusicianSection;
export type MusicianPresetCatalog = {
  readonly instruments: readonly Preset[];
  readonly vocals: readonly Preset[];
  readonly monitors: readonly Monitor[];
  /** id -> popisek volby (Ruling 7). */
  readonly labels: Readonly<Record<string, string>>;
};
export function buildMusicianPresetCatalog(presets: readonly PresetEntity[]): MusicianPresetCatalog;
export function findInstrument(catalog: MusicianPresetCatalog, ref: string): Preset | undefined;
export function findVocal(catalog: MusicianPresetCatalog, ref: string): Preset | undefined;
export function findMonitor(catalog: MusicianPresetCatalog, ref: string): Monitor | undefined;
/** Popisek volby; neznámé id vrátí samo sebe. */
export function optionLabel(catalog: MusicianPresetCatalog, id: string): string;
export type InstrumentOption = { readonly id: string; readonly label: string };
export type InstrumentOptionGroup = { readonly group: Group; readonly options: readonly InstrumentOption[] };
export function instrumentOptionGroups(
  catalog: MusicianPresetCatalog,
  section: MusicianSection | null,
): readonly InstrumentOptionGroup[];

// src/domain/musician/musicianTestPresets.ts
export const MUSICIAN_TEST_PRESETS: readonly PresetEntity[];
```

- [ ] **Step 1: Testovací katalog**

Vytvoř `src/domain/musician/musicianTestPresets.ts` podle Ruling 26 s hlavičkovým komentářem: „Co? Ruční kopie části `data/assets/presets/` pro doménové testy muzikanta. Proč? Doménové testy nedělají I/O a root tsconfig neumí importovat JSON; rozjetí s katalogem zachytí `src/app/usecases/musicianFile.integration.test.ts`." Každou položku opiš ze skutečného souboru v `data/assets/presets/groups/**` resp. `data/assets/presets/monitors/` (pole `type`, `id`, `label`, `group`, `capabilities`, `setupGroup`, `presetRole`, `inputs` s `key`/`label`/`note`; u monitoru `kind`, `supplier`, `mode`, `wireless`; u `talkback` celý `input`). Typ `readonly PresetEntity[]`, bez `as`.

- [ ] **Step 2: Napiš padající testy id**

`src/domain/musician/musicianId.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { deriveMusicianId } from "./musicianId";

describe("deriveMusicianId", () => {
  it("derives the id from the last name, then the first name", () => {
    expect(deriveMusicianId("Magda", "Řehořová")).toBe("rehorova_magda");
    expect(deriveMusicianId("Pavel", "Plašil")).toBe("plasil_pavel");
  });

  it("trims both names before joining them", () => {
    expect(deriveMusicianId("  Magda ", " Řehořová ")).toBe("rehorova_magda");
  });

  it("returns an empty id when no name has a letter or digit", () => {
    expect(deriveMusicianId("—", "!!")).toBe("");
  });
});
```

- [ ] **Step 3: Napiš padající testy katalogu**

`src/domain/musician/musicianPresetCatalog.test.ts`, `const catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS)`, osm testů:

1. „classifies presets into instruments, vocals and monitors": `catalog.vocals.map((p) => p.id).sort()` = `["vocal_no_mic", "vocal_wired", "vocal_wireless"]`; id v `catalog.instruments` neobsahují žádné `vocal_*` ani `talkback`, obsahují `ac_guitar` a `el_bass_mic`; `catalog.monitors.map((m) => m.id).sort()` = `["iem_mono_wired_own", "iem_stereo_wired_own", "iem_stereo_wireless_own", "wedge_foh", "wedge_own"]`.
2. „recognises exactly the five musician sections": `isMusicianSection` je `true` pro `"drums"`, `"bass"`, `"guitar"`, `"keys"`, `"vocs"`; `false` pro `"talkback"`, `"Drums"`, `""`, `42`, `null`.
3. „finds presets through their aliases": `findInstrument(catalog, "el_bass_xlr")?.id` = `"el_bass_xlr_amp"`, `findInstrument(catalog, "keys_jack")?.id` = `"keys_stereo_jack"`, `findMonitor(catalog, "wedge")?.id` = `"wedge_foh"`.
4. „does not find a preset of another kind": `findInstrument(catalog, "vocal_wired")`, `findVocal(catalog, "ac_guitar")`, `findMonitor(catalog, "talkback")`, `findInstrument(catalog, "talkback")` jsou `undefined`.
5. „labels options with the catalog label": `optionLabel(catalog, "ac_guitar")` = `"Acoustic guitar"`, `optionLabel(catalog, "wedge_foh")` = `"Wedge monitor (provided by FOH)"`, `optionLabel(catalog, "nope")` = `"nope"`.
6. „tells identical labels apart by the first input note": `optionLabel(catalog, "el_bass_xlr_amp")` = `"Electric bass guitar (XLR out from amp)"`, `optionLabel(catalog, "el_bass_xlr_pedalboard")` = `"Electric bass guitar (XLR out from pedalboard)"`.
7. „falls back to the id when identical labels share no distinct note": katalog ze dvou presetů `{ type: "preset", id: "x_a", label: "Same", group: "keys", inputs: [{ key: "x_a", label: "A" }] }` a `x_b` obdobně → `"Same (x_a)"`, `"Same (x_b)"`.
8. „puts the musician's own section first and sorts options by label": `instrumentOptionGroups(catalog, "guitar").map((g) => g.group)` = `["guitar", "bass", "keys"]`; popisky ve skupině `guitar` = `["Acoustic guitar", "Electric guitar (mic)", "Electric guitar (XLR mono)"]`; `instrumentOptionGroups(catalog, "vocs")` i `instrumentOptionGroups(catalog, null)` dají skupiny `["bass", "guitar", "keys"]`.

- [ ] **Step 4: Spusť — musí selhat**

Run: `npx vitest run src/domain/musician`
Expected: FAIL — `Failed to resolve import "./musicianId"` a `"./musicianPresetCatalog"`.

- [ ] **Step 5: Implementuj `deriveMusicianId` v `src/domain/musician/musicianId.ts`**

``toIdSlug(`${lastName.trim()} ${firstName.trim()}`)``, import `from "../ids/slug.js"`. Komentář ve stylu `src/domain/band/bandId.ts:3-7`: id vzniká jednou a nemění se ani při přejmenování (sestavy kapel, projekty a kontakty na něj odkazují).

- [ ] **Step 6: Implementuj `src/domain/musician/musicianPresetCatalog.ts`**

- Třídění podle Ruling 6; pořadí v polích = pořadí vstupu.
- `find*`: `resolvePresetIdAlias(ref)` a hledání podle `id` v příslušném poli.
- `labels`: pro každý druh zvlášť (nástroje, vokály, monitory) seskup podle `label`; jeden člen → `label`; víc členů → když mají všichni neprázdné a navzájem různé `inputs[0]?.note` (monitory poznámku nemají, takže vždy id), pak `label (note)`, jinak `label (id)` (Ruling 7).
- `instrumentOptionGroups`: nejdřív skupina `section` (je-li neprázdná a má nástroje), pak `GROUP_ORDER` bez `talkback` a bez už použité; prázdné vynech; volby `{ id, label: labels[id] }` seřazené `localeCompare(…, "en")` podle popisku, při shodě podle id (Ruling 9).
- `MUSICIAN_SECTIONS = LINEUP_ASSIGNMENT_ROLES`; `isMusicianSection` přes `typeof value === "string"` a `includes`.

Importy s příponou `.js`. Žádné `as`, žádné `Array.prototype.at`.

- [ ] **Step 7: Testy projdou**

Run: `npx vitest run src/domain/musician`
Expected: PASS, 2 soubory, 11 testů.

- [ ] **Step 8: Plná sada, typy, lint**

Run: `npm test` → 193 souborů, 1558 zelených, 3 baseline padající (stejná jména jako v Global Constraints).
Run: `npx tsc --noEmit` → 0 chyb.
Run: `cd packages/desktop && npx tsc --noEmit` → přesně 14 baseline chyb.
Run: `npx biome check --write <každý nový soubor>`, pak `npx biome check src/domain/musician` → bez chyb.

- [ ] **Step 9: Commit**

```bash
git add src/domain/musician/musicianId.ts src/domain/musician/musicianId.test.ts src/domain/musician/musicianPresetCatalog.ts src/domain/musician/musicianPresetCatalog.test.ts src/domain/musician/musicianTestPresets.ts
git commit -m "feat(musician): derive musician ids and classify the preset catalog for the editor"
```

---

### Task 2: Koncept, validace a zápis nového muzikanta

Spec R3–R9 (R2 bez UI), Rulings 2, 4, 8, 11–13, 16, 17. Tento task zná jen **založení**; větev úpravy (R10) přidá Task 3 bez změny signatur.

**Files:**
- Create: `src/domain/musician/musicianDraft.ts`
- Create: `src/domain/musician/musicianDraft.test.ts`
- Create: `src/domain/musician/buildMusicianFile.ts`
- Create: `src/domain/musician/buildMusicianFile.test.ts`

**Interfaces:**
- Consumes: Task 1 (`MusicianSection`, `MusicianPresetCatalog`, `buildMusicianPresetCatalog`, `find*`, `optionLabel`, `isMusicianSection`, `deriveMusicianId`, `MUSICIAN_TEST_PRESETS`); `createDefaultDrumDefinition`, `parsePersistedDrumDefinition`, `normalizeDrumDefinition`, `type DrumDefinition` (`src/domain/drums/drumDefinition.ts:15-26`, `:62-92`, `:180-182`); `validateDrumDefinition` (`src/domain/drums/validateDrumDefinition.ts:17`).
- Produces:

```ts
// src/domain/musician/musicianDraft.ts
export type MusicianGenderChoice = "m" | "f" | "unspecified";
export type MusicianDraft = { /* přesně Ruling 4 */ };
export const DEFAULT_MONITOR_REF = "wedge_foh";
export function createEmptyMusicianDraft(catalog: MusicianPresetCatalog): MusicianDraft;
export function toggleInstrumentRef(
  draft: MusicianDraft,
  ref: string,
  catalog: MusicianPresetCatalog,
): MusicianDraft;

// src/domain/musician/buildMusicianFile.ts
export type MusicianDraftField =
  | "name" | "firstName" | "lastName" | "section" | "kit"
  | "instruments" | "vocal" | "monitor" | "powerSockets";
export type MusicianDraftErrorCode =
  | "FIRST_NAME_REQUIRED" | "LAST_NAME_REQUIRED" | "ID_EMPTY" | "ID_RESERVED"
  | "MUSICIAN_EXISTS" | "SECTION_REQUIRED" | "KIT_INVALID" | "PRESET_UNKNOWN"
  | "INSTRUMENT_DUPLICATE" | "SETUP_GROUP_CONFLICT" | "INPUT_KEY_CONFLICT"
  | "ADDITION_WITHOUT_PRIMARY" | "OWN_INSTRUMENT_REQUIRED" | "VOCAL_REQUIRED"
  | "MONITOR_REQUIRED" | "POWER_SOCKETS_INVALID";
export type MusicianDraftError = {
  readonly code: MusicianDraftErrorCode;
  readonly field: MusicianDraftField;
  readonly message: string;
};
export type MusicianDraftContext = {
  readonly catalog: MusicianPresetCatalog;
  /** Id všech muzikantů knihovny malými písmeny (Ruling 16). */
  readonly existingIds: ReadonlySet<string>;
  readonly reservedIds: ReadonlySet<string>;
};
export function buildMusicianDraftContext(args: {
  readonly musicians: readonly unknown[];   // syrové hodnoty z list_catalog_musicians
  readonly presets: readonly PresetEntity[];
  readonly reservedIds?: readonly string[];
}): MusicianDraftContext;
export type MusicianFile = Readonly<Record<string, unknown>>;
export type BuildMusicianFileResult =
  | { readonly ok: true; readonly id: string; readonly section: MusicianSection; readonly file: MusicianFile }
  | { readonly ok: false; readonly errors: readonly MusicianDraftError[] };
export function buildMusicianFile(draft: MusicianDraft, context: MusicianDraftContext): BuildMusicianFileResult;
/** Pravidla výběru R7 nad nástroji a vokálem; sdílí je čtení souboru (Task 3). */
export function collectSelectionErrors(
  selection: { readonly instrumentRefs: readonly string[]; readonly vocalRef: string | null },
  catalog: MusicianPresetCatalog,
): MusicianDraftError[];
/** Ruling 11: kanonický tvar sady pro zápis (bez null, pořadí klíčů jako createDefaultDrumDefinition). */
export function toPersistedDrumSetup(kit: DrumDefinition): Record<string, unknown>;
```

**Závazné texty chyb** (`{label}` = `optionLabel(catalog, ref)`, `{group}` = `preset.group`, `{section}` = sekce malými písmeny, např. `bass`):

| code | field | message |
|---|---|---|
| `FIRST_NAME_REQUIRED` | `firstName` | `First name is required.` |
| `LAST_NAME_REQUIRED` | `lastName` | `Last name is required.` |
| `ID_EMPTY` | `name` | `The name must contain at least one letter or digit (a–z, 0–9).` |
| `ID_RESERVED` | `name` | `This name cannot be used because it produces a reserved id.` |
| `MUSICIAN_EXISTS` | `name` | `A musician with this name already exists.` (doslovně spec R3) |
| `SECTION_REQUIRED` | `section` | `Choose a section.` |
| `KIT_INVALID` | `kit` | zpráva z `validateDrumDefinition` beze změny (jedna chyba na každou) |
| `PRESET_UNKNOWN` | `instruments` / `vocal` / `monitor` | `Preset '{ref}' is not in the preset catalog.` |
| `INSTRUMENT_DUPLICATE` | `instruments` | `'{label}' is selected more than once.` |
| `SETUP_GROUP_CONFLICT` | `instruments` | `'{label A}' and '{label B}' are alternatives. Choose one.` |
| `INPUT_KEY_CONFLICT` | `instruments` | `'{label A}' and '{label B}' use the same input. Choose one.` |
| `ADDITION_WITHOUT_PRIMARY` | `instruments` | `'{label}' can only be added together with another {group} instrument.` |
| `OWN_INSTRUMENT_REQUIRED` | `instruments` | `A {section} musician needs at least one {section} instrument.` |
| `VOCAL_REQUIRED` | `vocal` | `A lead vocalist needs a vocal mic (no mic, wired or wireless).` |
| `MONITOR_REQUIRED` | `monitor` | `Choose a monitor.` |
| `POWER_SOCKETS_INVALID` | `powerSockets` | `Power sockets must be a whole number from 1 to 12, or empty.` |

Pravidlo R9 „aspoň jeden zdroj vstupů" nemá vlastní kód: u `drums` ho plní Kit, u `vocs` `VOCAL_REQUIRED`, u `bass/guitar/keys` `OWN_INSTRUMENT_REQUIRED`, bez sekce `SECTION_REQUIRED`. Drží ho test 22.

- [ ] **Step 1: Napiš padající testy konceptu**

`src/domain/musician/musicianDraft.test.ts` (`catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS)`), šest testů:

1. „starts a new musician on wedge_foh with the default kit": `createEmptyMusicianDraft(catalog)` `toEqual` `{ firstName: "", lastName: "", section: null, gender: "unspecified", kit: createDefaultDrumDefinition(), instrumentRefs: [], vocalRef: null, monitorRef: "wedge_foh", powerSockets: "" }`.
2. „leaves the monitor empty when the catalog has no wedge_foh": katalog z `MUSICIAN_TEST_PRESETS.filter((p) => p.id !== "wedge_foh")` → `monitorRef: null`.
3. „adds an instrument at the end": `["ac_guitar"]` + `"el_guitar_mic"` → `["ac_guitar", "el_guitar_mic"]`.
4. „removes a selected instrument": `["ac_guitar", "el_guitar_mic"]` − `"ac_guitar"` → `["el_guitar_mic"]`.
5. „replaces an alternative with the same setupGroup": `["el_bass_xlr_amp", "el_bass_mic"]` + `"el_bass_xlr_pedalboard"` → `["el_bass_mic", "el_bass_xlr_pedalboard"]`.
6. „keeps presets that only share an input key": `["keys_mono_jack"]` + `"keys_mono_xlr"` → `["keys_mono_jack", "keys_mono_xlr"]`.

- [ ] **Step 2: Napiš padající testy zápisu nového muzikanta**

`src/domain/musician/buildMusicianFile.test.ts`. Společné:

```ts
const PLASIL_RAW = { id: "plasil_pavel", firstName: "Pavel", lastName: "Plašil", group: "drums", presets: [] };
const context = buildMusicianDraftContext({
  musicians: [PLASIL_RAW, { firstName: "No id" }],
  presets: MUSICIAN_TEST_PRESETS,
  reservedIds: ["new"],
});
function magda(overrides: Partial<MusicianDraft> = {}): MusicianDraft {
  return {
    firstName: "Magda", lastName: "Řehořová", section: "vocs", gender: "f",
    kit: createDefaultDrumDefinition(), instrumentRefs: [], vocalRef: "vocal_wired",
    monitorRef: "iem_stereo_wireless_own", powerSockets: "3", ...overrides,
  };
}
function codes(result: BuildMusicianFileResult): string[] {
  return result.ok ? [] : result.errors.map((error) => error.code);
}
```

Testy (23):

1. „builds the file of a new lead singer" — `buildMusicianFile(magda(), context)` je `ok`, `id` `"rehorova_magda"`, `section` `"vocs"`, `file` `toEqual` `{ id: "rehorova_magda", firstName: "Magda", lastName: "Řehořová", gender: "f", group: "vocs", presets: [{ kind: "preset", ref: "vocal_wired" }, { kind: "monitor", ref: "iem_stereo_wireless_own" }], requirements: { power: { voltage: 230, sockets: 3 } } }` a `Object.keys(file)` = `["id", "firstName", "lastName", "gender", "group", "presets", "requirements"]`.
2. „writes the kit first for a drummer, without nulls, in a shape the loader parses" — `magda({ firstName: "Petr", lastName: "Novák", section: "drums", gender: "unspecified", vocalRef: "vocal_no_mic", kit: { ...createDefaultDrumDefinition(), kickCount: 2, kicks: [{ in: true, out: true }, { in: true, out: false }], tomCount: 3 } })`; `presets.map((p) => p.kind)` = `["drum_setup", "preset", "monitor"]`; `JSON.stringify(file)` neobsahuje `null`; `parsePersistedDrumDefinition(setup)` `toEqual` `normalizeDrumDefinition(kit)`; pro `createDefaultDrumDefinition()` (jeden kopák) má zapsané `setup.kicks` délku 1.
3. „never writes drum_setup outside the drums section" (Review Focus 3) — `magda({ section: "bass", kit: { ...createDefaultDrumDefinition(), tomCount: 4 }, instrumentRefs: ["el_bass_xlr_amp"] })` → žádná položka `drum_setup`.
4. „writes instruments in selection order before the vocal and the monitor" — `magda({ instrumentRefs: ["ac_guitar", "keys_stereo_jack"], vocalRef: "vocal_no_mic", monitorRef: "wedge_foh" })` → `presets` = `[{kind:"preset",ref:"ac_guitar"}, {kind:"preset",ref:"keys_stereo_jack"}, {kind:"preset",ref:"vocal_no_mic"}, {kind:"monitor",ref:"wedge_foh"}]` (sekce `vocs` smí mít nástroje jiných sekcí, R7).
5. „writes no vocal item for None outside vocs" — `magda({ section: "bass", instrumentRefs: ["el_bass_xlr_amp"], vocalRef: null })` → `presets` = `[{kind:"preset",ref:"el_bass_xlr_amp"}, {kind:"monitor",ref:"iem_stereo_wireless_own"}]`.
6. „omits gender for not specified and requirements for empty power" — `magda({ gender: "unspecified", powerSockets: "  " })` → `"gender" in file` i `"requirements" in file` jsou `false`.
7. „writes the trimmed names" — `magda({ firstName: " Magda ", lastName: " Řehořová " })` → `"Magda"`, `"Řehořová"`.
8. „requires both names" — `magda({ firstName: "  ", lastName: "" })` → kódy obsahují `FIRST_NAME_REQUIRED` a `LAST_NAME_REQUIRED`, **neobsahují** `ID_EMPTY`.
9. „rejects a name that produces an empty id" (Review Focus 2) — `magda({ firstName: "—", lastName: "!!" })` → kódy přesně `["ID_EMPTY"]`, chyba má `field: "name"`.
10. „rejects a name that produces the reserved id new" — `magda({ firstName: "!!", lastName: "New" })` → kódy obsahují `ID_RESERVED`.
11. „rejects a name taken by a musician in another section" — `magda({ firstName: "Pavel", lastName: "Plašil" })` → chyba `{ code: "MUSICIAN_EXISTS", field: "name", message: "A musician with this name already exists." }`.
12. „ignores library values without a string id" — `context.existingIds` `toEqual` `new Set(["plasil_pavel"])`.
13. „requires a section" — `magda({ section: null })` → kódy obsahují `SECTION_REQUIRED`.
14. „reports kit errors from validateDrumDefinition" — sekce `drums`, kit s `tomCount` 9 (vytvoř přes `const kit: DrumDefinition = JSON.parse(JSON.stringify({ ...createDefaultDrumDefinition(), tomCount: 9 }))` — `JSON.parse` vrací `any`, takže bez `as`) → chyba `{ code: "KIT_INVALID", field: "kit", message: "Tom count must be between 0 and 4." }`.
15. „rejects presets that are not in the catalog" — `magda({ instrumentRefs: ["nope"], vocalRef: "ac_guitar", monitorRef: "vocal_wired" })` → tři chyby `PRESET_UNKNOWN` s poli `instruments`, `vocal`, `monitor`.
16. „rejects the same instrument twice" — `["ac_guitar", "ac_guitar"]` → `INSTRUMENT_DUPLICATE`, zpráva `'Acoustic guitar' is selected more than once.`
17. „rejects two alternatives with the same setupGroup" — sekce `bass`, `["el_bass_xlr_amp", "el_bass_xlr_pedalboard"]` → `SETUP_GROUP_CONFLICT`, zpráva `'Electric bass guitar (XLR out from amp)' and 'Electric bass guitar (XLR out from pedalboard)' are alternatives. Choose one.`
18. „rejects presets that share an input key" — sekce `keys`, `["keys_mono_jack", "keys_mono_xlr"]` → `INPUT_KEY_CONFLICT`.
19. „accepts an addition only next to a non-addition of its group" — sekce `bass`, `["el_bass_mic"]` → kódy obsahují `ADDITION_WITHOUT_PRIMARY` (zpráva `'Electric bass cabinet mic' can only be added together with another bass instrument.`); `["bass_synth", "el_bass_mic"]` → `ok`.
20. „requires an own-section instrument for bass, guitar and keys" — bass jen s vokálem → `OWN_INSTRUMENT_REQUIRED`, zpráva `A bass musician needs at least one bass instrument.`; guitar s `["bass_synth"]` → `OWN_INSTRUMENT_REQUIRED`; `vocs` ani `drums` bez nástroje tuto chybu nemají.
21. „requires a vocal for the vocs section and a monitor for everyone" — `magda({ vocalRef: null, monitorRef: null })` → kódy obsahují `VOCAL_REQUIRED` a `MONITOR_REQUIRED`.
22. „needs an input source in every section" — pro `drums, bass, guitar, keys, vocs` koncept bez nástrojů a bez vokálu (jinak platný): `drums` → `ok`, ostatní → `ok: false`.
23. „validates power sockets" — `"0"`, `"13"`, `"2.5"`, `"abc"`, `"-1"` → `POWER_SOCKETS_INVALID`; `"12"` → `requirements.power.sockets` `12`; `" 1 "` → `1`.

- [ ] **Step 3: Spusť — musí selhat**

Run: `npx vitest run src/domain/musician`
Expected: FAIL na nerozřešených importech `./musicianDraft` a `./buildMusicianFile`; testy Tasku 1 dál zelené.

- [ ] **Step 4: Implementuj `src/domain/musician/musicianDraft.ts`**

Typy podle Ruling 4. `createEmptyMusicianDraft`: `monitorRef` = `DEFAULT_MONITOR_REF`, když ho `findMonitor` najde, jinak `null`. `toggleInstrumentRef`: vybraný → odebrat; jinak odebrat vybrané se stejným **neprázdným** `setupGroup` (přes `findInstrument`) a přidat `ref` na konec (Ruling 8). Neznámý `ref` jen přidá nebo odebere.

- [ ] **Step 5: Implementuj `src/domain/musician/buildMusicianFile.ts`**

Struktura (každá funkce do ~40 řádků):
- `buildMusicianDraftContext`: `catalog = buildMusicianPresetCatalog(presets)`; `existingIds` z hodnot, které jsou objekt s neprázdným řetězcovým `id`, převedené `trim().toLowerCase()`; `reservedIds` malými písmeny.
- `buildMusicianFile`: posbírej chyby `collectNameErrors`, `collectIdErrors` (jen když jsou obě jména po oříznutí neprázdná: prázdné id → `ID_EMPTY`, rezervované → `ID_RESERVED`, existující → `MUSICIAN_EXISTS`), `collectSectionErrors`, `collectKitErrors` (jen `drums`, `validateDrumDefinition(normalizeDrumDefinition(kit))`), `collectPresetRefErrors` (`PRESET_UNKNOWN`), `collectSelectionErrors`, `collectOwnInstrumentErrors`, `collectVocalErrors`, `collectMonitorErrors`, `collectPowerErrors`. Jakákoli chyba → `{ ok: false, errors }` se **všemi** chybami (R9). Jinak `composeNewFile`.
- `collectSelectionErrors` (R7) jen nad presety, které katalog zná: duplicitní ref; dvojice se stejným neprázdným `setupGroup` (jednou na dvojici, v pořadí výběru); dvojice sdílející libovolný `inputs[].key` mezi **všemi** vybranými včetně vokálu; `presetRole: "addition"` bez jiného vybraného nástroje téže `group`, který `addition` není.
- `collectOwnInstrumentErrors`: jen `bass`, `guitar`, `keys` — aspoň jeden vybraný nástroj s `group === section` a `presetRole !== "addition"`.
- `composeNewFile` — klíče v pořadí `id`, `firstName`, `lastName`, `gender` (jen `m`/`f`), `group`, `presets`, `requirements` (jen při vyplněných sockets: `{ power: { voltage: 230, sockets } }`). `presets`: u `drums` nejdřív `{ kind: "drum_setup", setup: toPersistedDrumSetup(kit) }`; pak `{ kind: "preset", ref }` pro nástroje v pořadí konceptu; pak vokál; pak `{ kind: "monitor", ref }`. Ref se zapisuje tak, jak je v konceptu.
- `toPersistedDrumSetup` podle Ruling 11.

Importy s příponou `.js`. Žádné `as`; zúžení `unknown` přes typový guard `isRecord(value: unknown): value is Record<string, unknown>` (exportuj ho, Task 3 ho použije).

- [ ] **Step 6: Testy projdou**

Run: `npx vitest run src/domain/musician`
Expected: PASS, 4 soubory, 40 testů (11 + 6 + 23).

- [ ] **Step 7: Plná sada, typy, lint**

Run: `npm test` → 195 souborů, 1587 zelených, 3 baseline padající.
Run: `npx tsc --noEmit` → 0 chyb. `cd packages/desktop && npx tsc --noEmit` → 14 baseline chyb.
Run: `npx biome check --write` na nové soubory, pak `npx biome check src/domain/musician` → bez chyb.

- [ ] **Step 8: Commit**

```bash
git add src/domain/musician/musicianDraft.ts src/domain/musician/musicianDraft.test.ts src/domain/musician/buildMusicianFile.ts src/domain/musician/buildMusicianFile.test.ts
git commit -m "feat(musician): validate a musician draft and build the file of a new musician"
```

---

### Task 3: Čtení souboru a úprava bez ztráty dat

Spec R10 (celé), R4 (sekce zamčená), R5 (gender při úpravě), R3 (id se při přejmenování nemění); Rulings 5, 6, 10–14, 24, 25. Rozšiřuje `buildMusicianFile` o větev úpravy; signatury z Tasku 2 se jen **rozšíří** o volitelný `source`, takže testy Tasku 2 zůstanou beze změny zelené.

**Files:**
- Create: `src/domain/musician/readMusicianFile.ts`
- Create: `src/domain/musician/readMusicianFile.test.ts`
- Modify: `src/domain/musician/buildMusicianFile.ts` (typ kontextu, `buildMusicianDraftContext`, kód `SECTION_LOCKED`, větev úpravy)

**Interfaces:**
- Consumes: Task 1, Task 2 (`MusicianDraft`, `MusicianDraftContext`, `buildMusicianDraftContext`, `buildMusicianFile`, `collectSelectionErrors`, `toPersistedDrumSetup`, `isRecord`); `parsePersistedDrumDefinition` (`drumDefinition.ts:180-182`).
- Produces:

```ts
// src/domain/musician/readMusicianFile.ts
export type MusicianRawItems = {
  readonly kit: unknown | null;                                // syrová položka drum_setup
  readonly instruments: Readonly<Record<string, unknown>>;     // kanonické id -> syrová položka
  readonly vocal: unknown | null;
  readonly monitor: unknown | null;
  readonly unknown: readonly unknown[];                        // nepoznané položky v původním pořadí (Ruling 25)
};
export type MusicianSource = {
  readonly id: string;
  readonly section: MusicianSection;
  readonly raw: Readonly<Record<string, unknown>>;
  readonly rawItems: MusicianRawItems;
  /** Koncept, jak ho formulář po načtení ukáže; porovnává se s ním „změněno". */
  readonly original: MusicianDraft;
};
export type ReadMusicianFileResult =
  | { readonly ok: true; readonly source: MusicianSource }
  | { readonly ok: false; readonly id: string | null; readonly reasons: readonly string[] };
export function readMusicianFile(raw: unknown, catalog: MusicianPresetCatalog): ReadMusicianFileResult;
export type FindMusicianResult =
  | { readonly kind: "found"; readonly raw: unknown }
  | { readonly kind: "notFound" }
  | { readonly kind: "duplicate" };
export function findMusicianById(musicians: readonly unknown[], id: string): FindMusicianResult;

// src/domain/musician/buildMusicianFile.ts — rozšíření
export type MusicianDraftErrorCode = /* Task 2 */ | "SECTION_LOCKED";
export type MusicianDraftContext = { /* Task 2 */ readonly source?: MusicianSource };
export function buildMusicianDraftContext(args: { /* Task 2 */ readonly source?: MusicianSource }): MusicianDraftContext;
```

`SECTION_LOCKED`: field `section`, message `The section of an existing musician cannot be changed.`

**Důvody odmítnutí** (`reasons`, anglicky, ukáže je chybový stav formuláře; jeden soubor může mít víc důvodů):

| Situace | Text |
|---|---|
| hodnota není objekt | `The file is not a JSON object.` |
| chybí neprázdné řetězcové `id` | `The file has no id.` (`id: null` ve výsledku) |
| `group` mimo pět sekcí | `Section '{group}' cannot be edited here. Only drums, bass, guitar, keys and vocs can.` |
| `firstName` / `lastName` existuje a není řetězec | `First name and last name must be text.` |
| `gender` mimo `m, f, x, male, female` (a není chybějící) | `Gender '{value}' is not supported.` |
| `presets` není pole | `The presets entry must be a list.` |
| položka není objekt / nemá řetězcový `kind` / `preset` či `monitor` bez řetězcového `ref` | `Preset item {index} is not valid.` |
| neznámý `ref` (Ruling 6) | `Preset '{ref}' is not in the preset catalog.` |
| víc než jedna `drum_setup` / `monitor` / vokální preset | `More than one drum setup.` / `More than one monitor.` / `More than one vocal preset.` |
| `drum_setup` mimo `drums` | `A drum setup is only allowed in the drums section.` |
| `drum_setup` neprojde `parsePersistedDrumDefinition` | `The drum setup is not valid ({message výjimky}).` |
| porušení R7 | `message` každé chyby z `collectSelectionErrors` (duplicita, `setupGroup`, sdílený klíč, doplněk bez nedoplňku) |
| `requirements` existuje a není objekt, nebo `requirements.power` existuje a `sockets` není celé číslo nebo `voltage` není číslo | `The power requirement is not valid.` |

Chybějící monitor, chybějící nástroj vlastní sekce a `sockets` mimo 1–12 **nejsou** důvod k odmítnutí (R10, Ruling 13).

**Mapování syrového souboru na koncept** (`original`): `firstName`/`lastName` = syrová hodnota (chybějící → `""`); `section` = `group`; `gender` podle Ruling 12; `kit` = `parsePersistedDrumDefinition(setup)` nebo `createDefaultDrumDefinition()`, když položka chybí; `instrumentRefs` = kanonická id (`findInstrument(...).id`) nevokálních `kind: "preset"` v pořadí souboru; `vocalRef` = kanonické id vokálního presetu nebo `null`; `monitorRef` = kanonické id monitoru nebo `null`; `powerSockets` = `String(requirements.power.sockets)` nebo `""`.

**Sestavení úpravy** (`context.source` je nastaven) — přesně takto:
- id = `source.id`; žádné chyby id (R3: id se nemění, kolize se nehlídá); `draft.section !== source.section` → `SECTION_LOCKED`. Ostatní validace jako u založení.
- Výstup začíná `{ ...source.raw }` (pořadí klíčů zachováno, Ruling 10) a přepisuje jen: `firstName`/`lastName` (Ruling 14), `gender` (Ruling 12: nezměněná volba → syrový stav včetně chybějícího klíče; jinak `"m"`/`"f"` nebo `delete`), `presets`, `requirements` (Ruling 13). `group`, `id`, `contactRef` a cokoli dalšího zůstává.
- `presets` v pořadí: sada (jen `drums`: nezměněná podle Ruling 11 → `rawItems.kit`, jinak `{ kind: "drum_setup", setup: toPersistedDrumSetup(kit) }`); nástroje (`rawItems.instruments[ref] ?? { kind: "preset", ref }`); vokál (`draft.vocalRef === original.vocalRef` a `rawItems.vocal` → syrová, `null` → nic, jinak `{ kind: "preset", ref }`); monitor (obdobně); `rawItems.unknown`.

- [ ] **Step 1: Napiš padající testy**

`src/domain/musician/readMusicianFile.test.ts`. Fixtury jsou tvary souborů z `%APPDATA%/StagePilot/catalog/musicians/` k 24. 11. 2026 (test na aktuálním obsahu APPDATA nezávisí):

```ts
const DRUM_SETUP = {
  kickCount: 1, kicks: [{ in: true, out: true }], snareCount: 1, snares: [{ top: true, bottom: true }],
  hasHiHat: true, tomCount: 2, floorCount: 1, hasOverheads: true,
  pad: { enabled: true, mode: "sfx", channels: "mono" }, tracks: { enabled: false },
};
const PLASIL = {
  id: "plasil_pavel", firstName: "Pavel", lastName: "Plašil", group: "drums",
  presets: [
    { kind: "drum_setup", setup: DRUM_SETUP },
    { kind: "preset", ref: "vocal_no_mic", ownerKey: "drums", ownerLabel: "drums" },
    { kind: "monitor", ref: "iem_stereo_wired_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};
const KRECMER = {
  id: "krecmer_matej", firstName: "Matěj", lastName: "Krečmer", group: "bass", contactRef: "krecmer_matej",
  presets: [
    { kind: "preset", ref: "el_bass_xlr_pedalboard" },
    { kind: "preset", ref: "vocal_no_mic", ownerKey: "bass", ownerLabel: "bass" },
    { kind: "monitor", ref: "iem_stereo_wireless_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 5 } },
};
const HOLOUBEK = {
  id: "holoubek_lukas", firstName: "Lukáš", lastName: "Holoubek", gender: "male", group: "vocs",
  presets: [
    { kind: "preset", ref: "ac_guitar" },
    { kind: "preset", ref: "vocal_no_mic", ownerKey: "vocs", ownerLabel: "vocs" },
    { kind: "monitor", ref: "wedge_foh" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};
const KRECMEROVA = {
  id: "krecmerova_eliska", firstName: "Eliška", lastName: "Krečmerová", gender: "female", group: "vocs",
  presets: [
    { kind: "preset", ref: "vocal_wireless", ownerKey: "vocs", ownerLabel: "vocs" },
    { kind: "monitor", ref: "iem_stereo_wireless_own" },
  ],
  requirements: { power: { voltage: 230, sockets: 3 } },
};
```

Pomocník `edit(raw, change = (d) => d)`: `readMusicianFile(raw, catalog)` musí být `ok`, pak `buildMusicianFile(change(source.original), buildMusicianDraftContext({ musicians: [raw], presets: MUSICIAN_TEST_PRESETS, reservedIds: ["new"], source }))`, výsledek musí být `ok` a vrací `file` (pro testy chyb vrať celý výsledek zvláštní funkcí `editResult`).

Testy (27):

1. „round-trips the drummer with a kit and an owner-tagged vocal" — `JSON.stringify(edit(PLASIL))` = `JSON.stringify(PLASIL)`; `source.original` má `section: "drums"`, `vocalRef: "vocal_no_mic"`, `monitorRef: "iem_stereo_wired_own"`, `powerSockets: "3"`, `gender: "unspecified"`.
2. „round-trips the bassist with a contact" — `KRECMER` beze změny (řetězcově); `original.instrumentRefs` = `["el_bass_xlr_pedalboard"]`.
3. „round-trips the singer with a guitar and gender male" — `HOLOUBEK` beze změny; `original.gender` = `"m"`, `original.instrumentRefs` = `["ac_guitar"]`.
4. „round-trips the singer with gender female" — `KRECMEROVA` beze změny; `original.gender` = `"f"`.
5. „changing the monitor keeps the vocal's ownerKey and the contact" (ruční bod 4) — `KRECMER`, `monitorRef: "wedge_foh"` → `presets[1]` `toEqual` `KRECMER.presets[1]`, `presets[2]` `toEqual` `{ kind: "monitor", ref: "wedge_foh" }`, `contactRef` `"krecmer_matej"`.
6. „writes a changed vocal choice without owner fields" — `PLASIL`, `vocalRef: "vocal_wired"` → `presets[1]` `toEqual` `{ kind: "preset", ref: "vocal_wired" }`.
7. „writes a changed gender canonically and removes it for not specified" — `KRECMEROVA` s `gender: "m"` → `file.gender` `"m"`; s `"unspecified"` → `"gender" in file` je `false`.
8. „keeps gender x while the choice is unchanged" — `{ ...KRECMEROVA, gender: "x" }` → `original.gender` `"unspecified"`, `edit(...)` má `gender: "x"`.
9. „keeps unknown fields and unknown preset items at the end" — `{ ...HOLOUBEK, notes: "keep me", presets: [HOLOUBEK.presets[0], { kind: "talkback", ref: "talkback", ownerKey: "vocs" }, HOLOUBEK.presets[1], HOLOUBEK.presets[2]] }` → `file.notes` `"keep me"`; `presets.map((p) => p.kind)` = `["preset", "preset", "monitor", "talkback"]`.
10. „opens a file that uses a preset alias and writes the alias back unchanged" (Review Focus 1) — `{ ...KRECMER, presets: [{ kind: "preset", ref: "el_bass_xlr" }, KRECMER.presets[1], { kind: "monitor", ref: "wedge" }] }` → `original.instrumentRefs` = `["el_bass_xlr_amp"]`, `original.monitorRef` = `"wedge_foh"`; `JSON.stringify(edit(...))` = `JSON.stringify(vstup)`.
11. „clearing power keeps other requirements" (Review Focus 4) — `{ ...KRECMER, requirements: { power: { voltage: 230, sockets: 5 }, riser: true } }`, `powerSockets: ""` → `requirements` `toEqual` `{ riser: true }`.
12. „clearing the only power requirement removes requirements" — `KRECMER`, `powerSockets: ""` → `"requirements" in file` je `false`.
13. „changing the sockets keeps the stored voltage" — `{ ...KRECMER, requirements: { power: { voltage: 110, sockets: 5 } } }`, `powerSockets: "4"` → `requirements.power` `toEqual` `{ voltage: 110, sockets: 4 }`.
14. „writes a changed kit canonically and an unchanged kit as stored" — `PLASIL` s `kit: { ...original.kit, tomCount: 3 }` → `presets[0]` `toEqual` `{ kind: "drum_setup", setup: toPersistedDrumSetup({ ...original.kit, tomCount: 3 }) }`; beze změny (test 1) se zapsala syrová položka.
15. „keeps the id and refuses a section change on edit" — `PLASIL` s `firstName: "Pavlík"` → `ok`, `id` `"plasil_pavel"`, `file.firstName` `"Pavlík"`; s `section: "bass"` → kód `SECTION_LOCKED`.
16. „opens a file without a monitor or an own instrument and reports them on save" — `{ ...KRECMER, presets: [KRECMER.presets[1]] }` → `readMusicianFile` `ok`; `editResult` → kódy obsahují `MONITOR_REQUIRED` a `OWN_INSTRUMENT_REQUIRED`.
17. „finds a musician by id and spots duplicates" — `findMusicianById([PLASIL, KRECMER], "krecmer_matej")` → `{ kind: "found", raw: KRECMER }`; `"nope"` → `notFound`; `[PLASIL, { ...PLASIL }]` → `duplicate`.
18–27. `it.each` „refuses a file it cannot show faithfully: %s" — deset případů, u každého `ok: false` a `reasons` obsahuje uvedený text:
    - `"unknown preset"`: `{ ...KRECMEROVA, presets: [{ kind: "preset", ref: "theremin" }, KRECMEROVA.presets[1]] }` → `Preset 'theremin' is not in the preset catalog.`
    - `"two monitors"`: KRECMEROVA s druhým `{ kind: "monitor", ref: "wedge_foh" }` → `More than one monitor.`
    - `"two vocal presets"`: KRECMEROVA s druhým `{ kind: "preset", ref: "vocal_wired" }` → `More than one vocal preset.`
    - `"drum setup outside drums"`: `{ ...KRECMER, presets: [{ kind: "drum_setup", setup: DRUM_SETUP }, ...KRECMER.presets] }` → `A drum setup is only allowed in the drums section.`
    - `"talkback section"`: `{ ...KRECMEROVA, group: "talkback" }` → `Section 'talkback' cannot be edited here. Only drums, bass, guitar, keys and vocs can.`
    - `"setupGroup alternatives"`: KRECMER s `el_bass_xlr_amp` i `el_bass_xlr_pedalboard` → zpráva `SETUP_GROUP_CONFLICT` z Tasku 2.
    - `"shared input key"`: `{ id: "k", firstName: "K", lastName: "K", group: "keys", presets: [{ kind: "preset", ref: "keys_mono_jack" }, { kind: "preset", ref: "keys_mono_xlr" }] }` → zpráva `INPUT_KEY_CONFLICT`.
    - `"addition without primary"`: `{ ...KRECMER, presets: [{ kind: "preset", ref: "el_bass_mic" }] }` → `'Electric bass cabinet mic' can only be added together with another bass instrument.`
    - `"unsupported gender"`: `{ ...KRECMEROVA, gender: "F" }` → `Gender 'F' is not supported.`
    - `"presets not a list"`: `{ ...KRECMEROVA, presets: {} }` → `The presets entry must be a list.`

- [ ] **Step 2: Spusť — musí selhat**

Run: `npx vitest run src/domain/musician/readMusicianFile.test.ts`
Expected: FAIL — `Failed to resolve import "./readMusicianFile"`.

- [ ] **Step 3: Implementuj `src/domain/musician/readMusicianFile.ts`**

Podle tabulek výše. Rozděl na `readIdentity`, `readGender`, `readPresetItems` (třídí položky do `MusicianRawItems` a sbírá důvody), `readPower`, `toOriginalDraft`. Sběr důvodů pokračuje i po prvním (uživatel vidí všechny). Pro R7 zavolej `collectSelectionErrors({ instrumentRefs, vocalRef }, catalog)` a jejich `message` přidej mezi důvody. Výjimku z `parsePersistedDrumDefinition` chytni a převeď na důvod (nepolykej ji tiše). `findMusicianById` porovnává `id` přesně (`===`).

- [ ] **Step 4: Rozšiř `src/domain/musician/buildMusicianFile.ts` o úpravu**

Kontext a `buildMusicianDraftContext` dostanou volitelný `source`. `buildMusicianFile` při `context.source` přeskočí `collectIdErrors`, přidá `SECTION_LOCKED` a místo `composeNewFile` zavolá nové `composeEditedFile(draft, source, catalog)` podle odstavce „Sestavení úpravy". Import typu `MusicianSource` z `./readMusicianFile.js` (`import type`, aby nevznikl cyklus za běhu — `readMusicianFile.ts` importuje z `buildMusicianFile.ts` hodnoty).

- [ ] **Step 5: Testy projdou**

Run: `npx vitest run src/domain/musician`
Expected: PASS, 5 souborů, 67 testů (40 + 27).

- [ ] **Step 6: Plná sada, typy, lint**

Run: `npm test` → 196 souborů, 1614 zelených, 3 baseline padající.
Run: `npx tsc --noEmit` → 0 chyb. `cd packages/desktop && npx tsc --noEmit` → 14 baseline chyb.
Run: `npx biome check --write` na nový soubor; `buildMusicianFile.ts` je nový od Tasku 2, takže i u něj stačí `npx biome check src/domain/musician` → bez chyb.

- [ ] **Step 7: Commit**

```bash
git add src/domain/musician/readMusicianFile.ts src/domain/musician/readMusicianFile.test.ts src/domain/musician/buildMusicianFile.ts
git commit -m "feat(musician): read musician files for editing and keep fields the form does not manage"
```

---

### Task 4: Integrace s loaderem a pipeline + známé omezení

Spec „Ověření": „zapsaný soubor nového muzikanta načte `catalogRepository` a `buildDocument` z něj postaví řádky"; „Známá omezení": chování odchylky slotu po změně vybavení „ověřit testem nad `resolveEffectiveProjectSetup`, ne měnit". **Žádný produkční kód se nemění.**

**Files:**
- Create: `src/app/usecases/musicianFile.integration.test.ts`
- Modify: `src/domain/setup/resolveEffectiveProjectSetup.test.ts` (jeden nový test na konec `describe`)

**Interfaces:**
- Consumes: Tasky 1–2 (`buildMusicianDraftContext`, `buildMusicianFile`, `MUSICIAN_TEST_PRESETS`, `createEmptyMusicianDraft`); `loadCatalogRepository({ userDataRoot, dataRoot? })` (`src/infra/storage/catalogRepository.ts:20-56`, `dataRoot` výchozí `DATA_ROOT` = `<cwd>/data`, `src/infra/fs/dataRoot.ts`); `catalogPathsForRoot(root)` (`src/infra/storage/catalogPaths.ts`, klíče `musicians`, `bands`, `templatesNotes` — ř. 28 a 34); `normalizeProject` (`src/app/usecases/normalizeProject.ts:283`); `buildDocument(project, repo)` (`src/domain/pipeline/buildDocument.ts:538-541`); `resolveDrumDefinitionInputs` (`src/domain/drums/resolveDrumDefinitionInputs.ts`); `parsePersistedDrumDefinition`.
- Produces: nic.

- [ ] **Step 1: Napiš integrační test**

`src/app/usecases/musicianFile.integration.test.ts`. Temp kořen a `writeJson` převezmi ze vzoru `src/infra/storage/catalogRepository.test.ts:10-28` (včetně úklidu v `afterEach`). Sdílený `setup()`:
- kontext `buildMusicianDraftContext({ musicians: [], presets: MUSICIAN_TEST_PRESETS, reservedIds: ["new"] })`;
- Magda: `{ ...createEmptyMusicianDraft(context.catalog), firstName: "Magda", lastName: "Řehořová", section: "vocs", gender: "f", vocalRef: "vocal_wired", monitorRef: "iem_stereo_wireless_own", powerSockets: "3" }`;
- bubeník: `{ ...createEmptyMusicianDraft(context.catalog), firstName: "Petr", lastName: "Novák", section: "drums", kit: { ...createDefaultDrumDefinition(), kickCount: 2, kicks: [{ in: true, out: true }, { in: true, out: false }], tomCount: 3 }, monitorRef: "wedge_foh", powerSockets: "2" }`;
- oba projdou `buildMusicianFile` (`ok`) a zapíšou se jako `` `${JSON.stringify(file, null, 2)}\n` `` do `path.join(paths.musicians, section, `${id}.json`)` — přesně tvar, který zapíše `musiciansApi` (Task 6);
- kapela `paths.bands/zaskok_band.json`: `{ id: "zaskok_band", name: "Zaskok", bandLeader: "rehorova_magda", defaultLineup: { drums: ["novak_petr"], vocs: ["rehorova_magda"] }, defaultOverlays: { leadVocals: ["rehorova_magda"], backVocals: [] } }`;
- šablona poznámek `paths.templatesNotes/notes_default_cs.json`: `{ id: "notes_default_cs", lang: "cs", inputs: [], monitors: [] }` (`buildDocument.ts:852-854` ji čte podle `band.notesTemplateRef ?? "notes_default_cs"`);
- `repo = await loadCatalogRepository({ userDataRoot })` (skutečné `data/assets`);
- `project = normalizeProject({ id: "p-zaskok", bandRef: "zaskok_band", purpose: "generic", documentDate: "2026-11-24", overlays: { leadVocals: ["rehorova_magda"], backVocals: [] } })` — vokály pipeline bere **jen z projektu** (`resolveEffectiveProjectState.ts:141-152`), proto `overlays`.

Testy (2):
1. „a new singer written by the editor gets an input, a monitor and a power badge in the document" — `repo.getMusician("rehorova_magda").group` = `"vocs"`; `vm = buildDocument(project, repo)`; `vm.inputs.some((i) => i.ownerMusicianId === "rehorova_magda" && i.group === "vocs")` je `true`; `vm.monitors.map((m) => m.id)` obsahuje `"iem_stereo_wireless_own"`; `vm.stageplan.powerByRole.vocs` `toEqual` `{ hasPowerBadge: true, powerBadgeText: "3x 230 V" }` (`buildPdfStageplan.ts:105-118`).
2. „a new drummer's kit is read by the loader and builds the drum rows" — počet `vm.inputs` s `ownerMusicianId === "novak_petr"` a `group === "drums"` = `resolveDrumDefinitionInputs(parsePersistedDrumDefinition(<zapsaný setup>)).length`; `vm.stageplan.powerByRole.drums?.powerBadgeText` = `"2x 230 V"`.

Řádky vokálů z overlays nesou `ownerMusicianId: musician.id` (`buildDocument.ts`, blok vokálů kolem ř. 160 a 175, ověřeno grepem). **Neověřeno při psaní plánu** (test se nedal spustit bez implementace): zda bubeník nedostane vstupy navíc proti `resolveDrumDefinitionInputs` (pad/tracks jsou v kitu vypnuté). Když test 1 nebo 2 padne **jen** na jedné z těchto asercí, přečti `buildDocument.ts` (vokály ř. 100-180, bicí ř. 343-412) a uprav aserci tak, aby testovala totéž tvrzení specu (řádek vstupu Magdy existuje; řádky bicích odpovídají sadě), ne produkční kód; rozdíl uveď v reportu tasku.

- [ ] **Step 2: Napiš charakterizační test známého omezení**

Do `src/domain/setup/resolveEffectiveProjectSetup.test.ts` na konec `describe("resolveEffectiveProjectSetup", …)` přidej test „keeps a slot override that targets an input the musician no longer has (known limitation)": kapela `{ id: "band", name: "Band", bandLeader: "gtr-1", defaultLineup: { guitar: ["gtr-1"] }, defaultOverlays: { leadVocals: [], backVocals: [] } }`; muzikant `gtr-1` (group `guitar`) s `presets: [{ kind: "preset", ref: "el_guitar_mic" }]` (= stav **po** úpravě v editoru; dřív měl `el_guitar_xlr_mono` s klíčem vstupu `el_guitar_xlr`); projekt s `lineup: { guitar: { musicianId: "gtr-1", presetOverride: { inputs: { update: [{ key: "el_guitar_xlr", note: "Line 6 HX" }], remove: ["el_guitar_xlr"] } } } }` (tvar slotu jako v testu „keeps project setup override…" v témže souboru, ř. ~79-91); preset `el_guitar_mic` inline podle `data/assets/presets/groups/guitar/el_guitar_mic.json` (`key: "el_guitar_mic"`, `label: "Electric guitar"`, `group: "guitar"`). Aserce: `resolved.byMusicianId.get("gtr-1")?.inputs.map((i) => i.key)` = `["el_guitar_mic"]` a žádný vstup nemá `note: "Line 6 HX"` — odchylka na chybějící klíč je dnes no-op (`applyPresetOverride`, `src/domain/rules/presetOverride.ts:151-167`), nic nepadá a nic se neztratí ze souboru projektu. Komentář nad testem: „Charakterizace (spec 2026-11-24, Známá omezení): chování se jen pojmenovává, nemění."

- [ ] **Step 3: Spusť nové testy**

Run: `npx vitest run src/app/usecases/musicianFile.integration.test.ts src/domain/setup/resolveEffectiveProjectSetup.test.ts`
Expected: PASS (2 + původní testy souboru + 1). Testy chrání chování, které už existuje; mají projít hned. Když charakterizační test **neprojde**, kód se chová jinak, než plán z `presetOverride.ts` vyčetl: produkční kód neměň, aserci uprav na skutečné chování a v reportu tasku ho popiš — to je informace pro uživatele, ne chyba tasku.

- [ ] **Step 4: Plná sada, typy, lint**

Run: `npm test` → 197 souborů, 1617 zelených, 3 baseline padající.
Run: `npx tsc --noEmit` → 0 chyb.
Run: `npx biome check --write src/app/usecases/musicianFile.integration.test.ts` a `npx biome check` na něj → bez chyb; `resolveEffectiveProjectSetup.test.ts` přes LF recept z Global Constraints → žádná nová chyba proti BASE.

- [ ] **Step 5: Commit**

```bash
git add src/app/usecases/musicianFile.integration.test.ts src/domain/setup/resolveEffectiveProjectSetup.test.ts
git commit -m "test(musician): load editor-written musician files through the catalog and the document pipeline"
```

---

## KROK B — Rust

### Task 5: Rust `write_musician`

Spec R11 (Rust jako souborový systém), „Ověření" (Rust: zápis, nebezpečné id, nesouhlas id, neplatná sekce, `MUSICIAN_EXISTS` i v jiné sekci), Ruling 15, Review Focus 5. Muzikant se čte jako `serde_json::Value`, žádné serde typy entit.

**Files:**
- Modify: `packages/desktop/src-tauri/src/lib.rs`
  - za `write_contact_at` (ř. 408-413): konstanty `MUSICIAN_SECTIONS`, `MUSICIAN_ROLE_DIRS` a funkce `write_musician_at`
  - za příkaz `write_contact` (ř. 1319-1322): příkaz `write_musician`
  - `tauri::generate_handler![…]` (ř. 2062-2090): `write_musician,` hned za `write_contact,`
  - modul `tests` (od ř. 2095): import `write_musician_at` do `use super::{…}` (ř. 2097-2102) a 8 testů na konec modulu

**Interfaces:**
- Consumes: `ensure_safe_entity_id` (`lib.rs:358-363`), `api_error` (`:278-285`), `write_catalog_json` (`:388-393`), `catalog_entity_dir` (`:727-729`), `ApiError` (`:20-27`), `Value`.
- Produces: Tauri příkaz `write_musician(musicianId: string, json: string, expectNew: boolean)` (Tauri převádí `musician_id` → `musicianId`, `expect_new` → `expectNew`, jako u `write_band`); chyba `ApiError { code, message }` s `code ∈ { "MUSICIAN_WRITE_FAILED", "MUSICIAN_EXISTS", "MUSICIAN_NOT_FOUND" }`. Tenhle tvar čte Task 6.

- [ ] **Step 1: Napiš padající testy**

V modulu `tests` přidej `write_musician_at` do `use super::{ … }` (abecedně za `write_contact_at`) a na konec modulu:

```rust
    fn musician_json(id: &str, group: &str) -> String {
        format!(
            "{{\n  \"id\": \"{}\",\n  \"firstName\": \"Magda\",\n  \"lastName\": \"Řehořová\",\n  \"group\": \"{}\",\n  \"presets\": []\n}}\n",
            id, group
        )
    }

    #[test]
    fn write_musician_creates_the_file_in_its_section_folder() {
        let dir = temp_test_dir("musician-create");
        let json = musician_json("rehorova_magda", "vocs");
        write_musician_at(&dir, "rehorova_magda", &json, true).expect("create");
        let written = fs::read_to_string(dir.join("vocs/rehorova_magda.json")).expect("read back");
        assert_eq!(written, json);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_rejects_ids_that_are_not_safe_file_names() {
        let dir = temp_test_dir("musician-unsafe");
        for id in ["Řehořová", "../evil", "", ".hidden"] {
            let err = write_musician_at(&dir, id, &musician_json(id, "vocs"), true).expect_err(id);
            assert_eq!(err.code, "MUSICIAN_WRITE_FAILED", "{}", id);
        }
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_rejects_json_whose_id_does_not_match() {
        let dir = temp_test_dir("musician-id-mismatch");
        let err = write_musician_at(&dir, "rehorova_magda", &musician_json("someone_else", "vocs"), true)
            .expect_err("mismatch");
        assert_eq!(err.code, "MUSICIAN_WRITE_FAILED");
        assert!(!dir.join("vocs").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_rejects_a_section_outside_the_five() {
        let dir = temp_test_dir("musician-bad-section");
        for group in ["talkback", "Vocs", "lead"] {
            let err = write_musician_at(&dir, "rehorova_magda", &musician_json("rehorova_magda", group), true)
                .expect_err(group);
            assert_eq!(err.code, "MUSICIAN_WRITE_FAILED", "{}", group);
        }
        let no_group = "{\"id\":\"rehorova_magda\",\"presets\":[]}";
        let err = write_musician_at(&dir, "rehorova_magda", no_group, true).expect_err("no group");
        assert_eq!(err.code, "MUSICIAN_WRITE_FAILED");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_refuses_a_new_musician_whose_id_exists_in_any_section() {
        let dir = temp_test_dir("musician-exists");
        fs::create_dir_all(dir.join("drums")).expect("drums dir");
        fs::write(dir.join("drums/rehorova_magda.json"), "{}").expect("seed drums");
        let err = write_musician_at(&dir, "rehorova_magda", &musician_json("rehorova_magda", "vocs"), true)
            .expect_err("exists in drums");
        assert_eq!(err.code, "MUSICIAN_EXISTS");
        assert!(!dir.join("vocs/rehorova_magda.json").exists());
        fs::create_dir_all(dir.join("talkback")).expect("talkback dir");
        fs::write(dir.join("talkback/tb_only.json"), "{}").expect("seed talkback");
        let err = write_musician_at(&dir, "tb_only", &musician_json("tb_only", "vocs"), true)
            .expect_err("exists in talkback");
        assert_eq!(err.code, "MUSICIAN_EXISTS");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_update_overwrites_the_existing_file() {
        let dir = temp_test_dir("musician-update");
        fs::create_dir_all(dir.join("vocs")).expect("vocs dir");
        fs::write(dir.join("vocs/rehorova_magda.json"), "{}").expect("seed");
        let json = musician_json("rehorova_magda", "vocs");
        write_musician_at(&dir, "rehorova_magda", &json, false).expect("update");
        assert_eq!(fs::read_to_string(dir.join("vocs/rehorova_magda.json")).expect("read"), json);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_update_refuses_a_missing_file() {
        let dir = temp_test_dir("musician-update-missing");
        let err = write_musician_at(&dir, "rehorova_magda", &musician_json("rehorova_magda", "vocs"), false)
            .expect_err("missing");
        assert_eq!(err.code, "MUSICIAN_NOT_FOUND");
        assert!(!dir.join("vocs/rehorova_magda.json").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_musician_update_never_creates_a_file_in_another_section() {
        let dir = temp_test_dir("musician-update-other-section");
        fs::create_dir_all(dir.join("drums")).expect("drums dir");
        fs::write(dir.join("drums/rehorova_magda.json"), "{}").expect("seed drums");
        let err = write_musician_at(&dir, "rehorova_magda", &musician_json("rehorova_magda", "vocs"), false)
            .expect_err("folder does not match group");
        assert_eq!(err.code, "MUSICIAN_NOT_FOUND");
        assert!(!dir.join("vocs/rehorova_magda.json").exists());
        assert_eq!(fs::read_to_string(dir.join("drums/rehorova_magda.json")).expect("read"), "{}");
        let _ = fs::remove_dir_all(&dir);
    }
```

- [ ] **Step 2: Spusť — musí selhat překlad**

Run (v `packages/desktop/src-tauri`): `cargo test write_musician`
Expected: chyba překladu `unresolved import super::write_musician_at` (nebo `cannot find function`).

- [ ] **Step 3: Implementuj `write_musician_at`**

Za `write_contact_at` vlož:

```rust
/// Sections a musician file may be written to (musician editor spec R4, R11).
const MUSICIAN_SECTIONS: [&str; 5] = ["drums", "bass", "guitar", "keys", "vocs"];
/// Every role folder the catalog loader reads; an id in any of them is taken.
const MUSICIAN_ROLE_DIRS: [&str; 6] = ["drums", "bass", "guitar", "keys", "vocs", "talkback"];

/// Writes `catalog/musicians/<group>/<id>.json` (musician editor spec R11).
/// The domain has already validated the musician; this only guards the file
/// system: a safe id, JSON naming that id, one of the five sections, no second
/// file for an id on create and no new file on update. The original text is
/// written so the key order chosen by the domain survives.
fn write_musician_at(
    musicians_dir: &Path,
    musician_id: &str,
    json: &str,
    expect_new: bool,
) -> Result<(), ApiError> {
    // 1. ensure_safe_entity_id(musician_id, "MUSICIAN_WRITE_FAILED")?
    // 2. ensure_json_matches_id(musician_id, json, "MUSICIAN_WRITE_FAILED")?
    // 3. group = parsed Value "group" as &str; not in MUSICIAN_SECTIONS ->
    //    api_error("MUSICIAN_WRITE_FAILED", "Section '<group>' is not one of drums, bass, guitar, keys, vocs.")
    // 4. expect_new: any MUSICIAN_ROLE_DIRS/<id>.json exists ->
    //    api_error("MUSICIAN_EXISTS", "A musician already exists at <path>.")
    // 5. !expect_new && !<group>/<id>.json exists ->
    //    api_error("MUSICIAN_NOT_FOUND", "Musician file <path> was not found.")
    // 6. write_catalog_json(&section_dir, &path, json, "MUSICIAN_WRITE_FAILED")
}
```

Tělo napiš podle očíslovaných kroků (komentáře v tomto bloku jsou zadání, ne výsledný kód — výsledná funkce má jen doc komentář). JSON se pro `group` parsuje podruhé až po `ensure_json_matches_id`, takže je jisté, že je platný; chybějící nebo neřetězcový `group` je chyba z kroku 3 se zprávou `Section '' is not …`.

- [ ] **Step 4: Testy projdou**

Run (v `packages/desktop/src-tauri`): `cargo test write_musician`
Expected: `8 passed`.

- [ ] **Step 5: Příkaz a registrace**

Za příkaz `write_contact` vlož:

```rust
#[tauri::command]
fn write_musician(
    app: tauri::AppHandle,
    musician_id: String,
    json: String,
    expect_new: bool,
) -> Result<(), ApiError> {
    write_musician_at(&catalog_entity_dir(&app, "musicians")?, &musician_id, &json, expect_new)
}
```

V `tauri::generate_handler![…]` přidej `write_musician,` na samostatný řádek hned za `write_contact,`.

- [ ] **Step 6: Celá Rust sada bez nových warningů**

Run (v `packages/desktop/src-tauri`): `cargo test 2>&1 | grep -E "^warning|test result"`
Expected: `test result: ok. 59 passed; 0 failed` (51 + 8) a žádný řádek `warning` (BASE je bez warningů).

- [ ] **Step 7: Plná TS sada (beze změny)**

Run: `npm test` → 197 souborů, 1617 zelených, 3 baseline padající.

- [ ] **Step 8: Commit**

```bash
git add packages/desktop/src-tauri/src/lib.rs
git commit -m "feat(tauri): add write_musician that writes a musician file into its section folder"
```

---

## KROK C — desktop

### Task 6: `musiciansApi.ts`

Spec R11 (jediná cesta k zápisu, vzor `saveBandDraft`: doména nejdřív, pak zápis, výsledek jako rozlišené sjednocení), R12 (rozbitý soubor shodí načtení se zprávou z backendu). Rulings 15, 16.

**Files:**
- Create: `packages/desktop/src/app/services/musiciansApi.ts`
- Create: `packages/desktop/src/app/services/musiciansApi.test.ts`
- Modify: `packages/desktop/src/app/services/tauriCommands.ts` (klíč `WRITE_MUSICIAN: "write_musician"` za `WRITE_CONTACT`, ř. 15)
- Modify: `packages/desktop/src/app/services/bandsApi.ts` (jen `export` u `toJsonFile`, ř. 212)

**Interfaces:**
- Consumes: Tasky 1–3 (`buildMusicianFile`, `MusicianDraft`, `MusicianDraftContext`, `MusicianDraftError`); Task 5 (`write_musician`); `describeApiError` a `toJsonFile` z `bandsApi.ts:49-64`, `:212-214`; `TAURI_COMMANDS.LIST_CATALOG_MUSICIANS`, `LIST_PRESETS` (`tauriCommands.ts:10-11`).
- Produces (používají Tasky 7–8):

```ts
export type MusicianLibrary = {
  readonly musicians: readonly unknown[];        // syrové hodnoty (R10 pracuje se syrovým souborem)
  readonly presets: readonly PresetEntity[];
};
/** Rejectne, když selže list_catalog_musicians nebo list_presets (R12). */
export function loadMusicianLibrary(): Promise<MusicianLibrary>;
export type SaveMusicianDraftResult =
  | { readonly ok: true; readonly musicianId: string }
  | { readonly ok: false; readonly kind: "invalid"; readonly errors: readonly MusicianDraftError[] }
  | { readonly ok: false; readonly kind: "musicianExists"; readonly errors: readonly MusicianDraftError[] }
  | { readonly ok: false; readonly kind: "writeFailed"; readonly message: string };
/** Nikdy nerejectuje; chyby zápisu vrací jako výsledek. */
export function saveMusicianDraft(
  draft: MusicianDraft,
  context: MusicianDraftContext,
): Promise<SaveMusicianDraftResult>;
```

- [ ] **Step 1: Napiš padající testy**

`packages/desktop/src/app/services/musiciansApi.test.ts` — mock a pomocníci `commandsCalled()` / `argsOf(i)` jako `bandsApi.test.ts:1-55`. Kontext `buildMusicianDraftContext({ musicians: [], presets: MUSICIAN_TEST_PRESETS, reservedIds: ["new"] })`, koncept Magdy jako v Tasku 2. Testy (7):

1. „loads the raw musicians and the preset catalog" — `invokeMock` vrátí `[{ id: "plasil_pavel" }]` a `MUSICIAN_TEST_PRESETS`; `loadMusicianLibrary()` resolve `{ musicians: [{ id: "plasil_pavel" }], presets: MUSICIAN_TEST_PRESETS }`; volané příkazy `["list_catalog_musicians", "list_presets"]` (v libovolném pořadí — porovnej seřazené).
2. „fails to load when one musician file is broken" — první volání rejectne `{ code: "MUSICIAN_LIST_FAILED", message: "Invalid JSON in C:/x/keys/zidek_jakub.json" }`; `loadMusicianLibrary()` rejectne a `describeApiError` z chyby dá tu zprávu.
3. „does not call the backend for an invalid draft" — koncept s prázdným `firstName` → `{ ok: false, kind: "invalid" }`, chyby obsahují `FIRST_NAME_REQUIRED`, `invokeMock` nebyl volán.
4. „writes a new musician with expectNew and the domain JSON" — `invokeMock.mockResolvedValueOnce(undefined)` → `{ ok: true, musicianId: "rehorova_magda" }`; volaný příkaz `"write_musician"`; argumenty `musicianId: "rehorova_magda"`, `expectNew: true`; `json` končí `"\n"` a `JSON.parse(json)` `toEqual` `buildMusicianFile(koncept, kontext)` → `file`.
5. „writes an edited musician without expectNew" — `source` z `readMusicianFile(KRECMER, context.catalog)` (fixtura z Tasku 3 přepsaná do testu), kontext s `source`, koncept `{ ...source.original, monitorRef: "wedge_foh" }` → `expectNew: false`, `musicianId: "krecmer_matej"`, zapsané `contactRef` `"krecmer_matej"`.
6. „maps MUSICIAN_EXISTS to an error at the name" — reject `{ code: "MUSICIAN_EXISTS", message: "A musician already exists at …" }` → `{ ok: false, kind: "musicianExists", errors: [{ code: "MUSICIAN_EXISTS", field: "name", message: "A musician with this name already exists." }] }`.
7. „maps a backend failure to writeFailed" (Review Focus 5) — reject `{ code: "MUSICIAN_NOT_FOUND", message: "Musician file C:/x/vocs/rehorova_magda.json was not found." }` → `{ ok: false, kind: "writeFailed", message: "Musician file C:/x/vocs/rehorova_magda.json was not found." }`.

- [ ] **Step 2: Spusť — musí selhat**

Run: `npx vitest run packages/desktop/src/app/services/musiciansApi.test.ts`
Expected: FAIL — `Failed to resolve import "./musiciansApi"`.

- [ ] **Step 3: Implementuj**

- `tauriCommands.ts`: `WRITE_MUSICIAN: "write_musician",` za `WRITE_CONTACT`.
- `bandsApi.ts`: `export function toJsonFile` (jediná změna souboru).
- `musiciansApi.ts`: hlavičkový komentář ve stylu `bandsApi.ts:20-22` („Jediná cesta desktopu k zápisu muzikanta (spec R11). Zápis jde vždy přes doménu, takže na disk se nedostane muzikant, kterého `buildMusicianFile` odmítl."). `loadMusicianLibrary` = `Promise.all` nad `invoke<unknown[]>(LIST_CATALOG_MUSICIANS)` a `invoke<PresetEntity[]>(LIST_PRESETS)`. `saveMusicianDraft`: `buildMusicianFile` → při chybě `invalid`; jinak `invoke<void>(WRITE_MUSICIAN, { musicianId: built.id, json: toJsonFile(built.file), expectNew: !context.source })`; `catch` → `describeApiError`; `MUSICIAN_EXISTS` → `musicianExists` s chybou u `name` (text `A musician with this name already exists.`), jinak `writeFailed`.

- [ ] **Step 4: Testy projdou**

Run: `npx vitest run packages/desktop/src/app/services`
Expected: PASS — `musiciansApi.test.ts` 7 testů, `bandsApi.test.ts` beze změny zelený.

- [ ] **Step 5: Plná sada, typy, lint**

Run: `npm test` → 198 souborů, 1624 zelených, 3 baseline padající.
Run: `cd packages/desktop && npx tsc --noEmit` → přesně 14 baseline chyb (desktop teď poprvé typově kontroluje `src/domain/musician/**` — **žádná** nová chyba tam nesmí být; nejčastější příčina by bylo `Array.prototype.at` nebo nepoužitý import).
Run: `npx tsc --noEmit` → 0 chyb.
Run: `npx biome check --write` + `npx biome check` na `musiciansApi.ts` a `musiciansApi.test.ts`; LF recept z Global Constraints na `tauriCommands.ts` a `bandsApi.ts` → žádná nová chyba proti BASE.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src/app/services/musiciansApi.ts packages/desktop/src/app/services/musiciansApi.test.ts packages/desktop/src/app/services/tauriCommands.ts packages/desktop/src/app/services/bandsApi.ts
git commit -m "feat(musician): add musiciansApi that saves a musician draft through the domain"
```

---

### Task 7: Seznam Musicians, trasy a záložky Library

Spec R1 (stránka, trasy, řádek „Příjmení Jméno" + sekce, řazení, prázdný stav s „New musician"), R12 (chybový stav při selhání `list_catalog_musicians`), „Ponecháno na builderovi" (podoba seznamu, umístění odkazu). Rulings 19, 20, 23.

**Files:**
- Create: `packages/desktop/src/app/domain/musician/musicianList.ts`
- Create: `packages/desktop/src/app/domain/musician/musicianList.test.ts`
- Create: `packages/desktop/src/app/components/library/LibraryTabs.tsx`
- Create: `packages/desktop/src/app/components/library/LibraryTabs.test.tsx`
- Create: `packages/desktop/src/app/pages/LibraryMusiciansPage.tsx`
- Create: `packages/desktop/src/app/pages/LibraryMusiciansPage.test.tsx`
- Modify: `packages/desktop/src/app/shell/routes.ts` (dvě položky `SHELL_ROUTES` za `library-band-detail`, ř. 43-46; `matchLibraryMusicianDetailPath` a `NEW_MUSICIAN_ROUTE_SEGMENT` za `NEW_BAND_ROUTE_SEGMENT`, ř. 78-79)
- Modify: `packages/desktop/src/app/shell/ShellRouter.tsx` (import stránky ř. 1-13; větev `/library/musicians` za větví `/library` na ř. 168-170)
- Modify: `packages/desktop/src/app/pages/index.ts` (`export * from "./LibraryMusiciansPage";` za ř. 11)
- Modify: `packages/desktop/src/app/pages/LibraryBandsPage.tsx` (`<LibraryTabs active="bands" navigate={navigate} />` jako první potomek `<section className="panel">`, ř. 60; komentář ř. 17-20 přepiš na „`/library` je seznam kapel; záložky vedou na seznam muzikantů (plán editoru muzikanta, Ruling 20).")
- Modify: `packages/desktop/src/app/components/band/BandLineupSection.tsx` (jen `export` u `groupLabel`, ř. 30 — Ruling 19)
- Modify: `packages/desktop/src/styles/features/library.css` (třídy `.library-tabs`, `.library-tabs__tab--active` za blok `.library-table > .status`, ř. 30-32)

**Interfaces:**
- Consumes: Task 6 (`loadMusicianLibrary`, `describeApiError` z `bandsApi`); `resolveMusicianDisplayName` (`packages/desktop/src/app/domain/ui/musicianDisplayName.ts:15-23`); `GROUP_ORDER`, `isGroup` (`src/domain/model/groups.ts:4-20`); `isMusicianSection` (Task 1); `getRoleDisplayName` (`packages/desktop/src/projectRules.ts:419-430`); `EmptyState`, `Inbox`, `useToast`.
- Produces:

```ts
// packages/desktop/src/app/domain/musician/musicianList.ts
export type MusicianListRow =
  | { readonly kind: "ok"; readonly id: string; readonly name: string; readonly group: Group }
  | { readonly kind: "error"; readonly key: string; readonly name: string; readonly message: string };
export function buildMusicianListRows(musicians: readonly unknown[]): readonly MusicianListRow[];

// packages/desktop/src/app/components/library/LibraryTabs.tsx
export function LibraryTabs(props: { active: "bands" | "musicians"; navigate: (path: string) => void }): JSX.Element;

// packages/desktop/src/app/shell/routes.ts
export function matchLibraryMusicianDetailPath(pathname: string): string | null;  // /^\/library\/musicians\/([^/]+)$/
export const NEW_MUSICIAN_ROUTE_SEGMENT = "new";

// packages/desktop/src/app/pages/LibraryMusiciansPage.tsx
export function LibraryMusiciansPage(props: LibraryPageProps): JSX.Element;
export type MusicianListState =
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly rows: readonly MusicianListRow[] }
  | { readonly kind: "error"; readonly message: string };
/** Exportované kvůli testu (bez jsdom se stránka s efektem nedá vykreslit naplněná). */
export function MusicianListBody(props: {
  state: MusicianListState;
  navigate: (path: string) => void;
  onNewMusician: () => void;
}): JSX.Element;

// packages/desktop/src/app/components/band/BandLineupSection.tsx
export function groupLabel(role: LineupRole): string;   // beze změny těla
```

- [ ] **Step 1: Napiš padající testy**

`packages/desktop/src/app/domain/musician/musicianList.test.ts` (4):
1. „orders rows by section, then by name" — vstup `[{ id: "krecmerova_eliska", firstName: "Eliška", lastName: "Krečmerová", group: "vocs" }, { id: "plasil_pavel", firstName: "Pavel", lastName: "Plašil", group: "drums" }, { id: "holoubek_lukas", firstName: "Lukáš", lastName: "Holoubek", group: "vocs" }]` → id v pořadí `["plasil_pavel", "holoubek_lukas", "krecmerova_eliska"]`.
2. „labels a row Last name First name" — řádek Plašila má `name` `"Plašil Pavel"`.
3. „falls back to the id when the names are missing" — `{ id: "novak_petr", group: "drums" }` → `name` = `resolveMusicianDisplayName({ musicianId: "novak_petr" })`.
4. „marks values without an id or with an unknown section as unreadable" — `{ firstName: "X", group: "vocs" }` a `{ id: "y", group: "singer" }` → oba `kind: "error"`, `message` `"Unreadable musician file"`; `{ id: "tb", firstName: "T", lastName: "B", group: "talkback" }` → `kind: "ok"` s `group: "talkback"`; chybové řádky jsou na konci.

`packages/desktop/src/app/components/library/LibraryTabs.test.tsx` (2):
1. „renders Bands and Musicians tabs and marks the active one" — `renderToStaticMarkup(<LibraryTabs active="musicians" navigate={() => {}} />)` obsahuje `aria-label="Library"`, `>Bands<`, `>Musicians<`; `aria-current="page"` je u Musicians a v markupu právě jednou.
2. „marks Bands active on the band list" — `active="bands"` → `aria-current="page"` stojí v tlačítku s textem `Bands`.

`packages/desktop/src/app/pages/LibraryMusiciansPage.test.tsx` (3), přes `renderToStaticMarkup(<MusicianListBody … />)`:
1. „shows an empty state with a New musician button" — `{ kind: "ready", rows: [] }` → obsahuje `No musicians yet` a tlačítko `New musician`.
2. „lists musicians with their section and an Edit button" — dva řádky `ok` (`drums` a `vocs`) → obsahuje `Plašil Pavel`, `DRUMS`, `LEAD VOCS`, dvakrát `>Edit<`; chybový řádek → `Unreadable musician file` a žádné další `Edit`.
3. „shows the backend message when the list cannot be loaded" — `{ kind: "error", message: "Invalid JSON in C:/x/keys/zidek_jakub.json" }` → obsahuje zprávu a `role="alert"`.

- [ ] **Step 2: Spusť — musí selhat**

Run: `npx vitest run packages/desktop/src/app/domain/musician packages/desktop/src/app/components/library packages/desktop/src/app/pages/LibraryMusiciansPage.test.tsx`
Expected: FAIL na nerozřešených importech.

- [ ] **Step 3: Implementuj**

- `musicianList.ts`: čistá funkce podle Ruling 23; `name` = ``resolveMusicianDisplayName({ musicianId: id, preferredName: `${lastName} ${firstName}` })`` s prázdnými řetězci za chybějící jména (stejné jako `musicianLabel`, `bandFormModel.ts:133-138`); řazení `GROUP_ORDER.indexOf(group)`, pak `name.localeCompare(…, "en")`, pak id; chybové řádky (`key` = index hodnoty jako řetězec, `name` = `firstName lastName`, když jsou, jinak `"—"`) na konec v pořadí vstupu.
- `LibraryTabs.tsx`: `<nav className="library-tabs" aria-label="Library">` se dvěma `<button type="button" className="button-ghost …">`; aktivní má navíc `library-tabs__tab--active` a `aria-current="page"`; Bands → `navigate("/library")`, Musicians → `navigate("/library/musicians")`.
- `LibraryMusiciansPage.tsx` podle vzoru `LibraryBandsPage.tsx` (efekt: `registerNavigationGuard(null)`, `loadMusicianLibrary()` → `buildMusicianListRows(library.musicians)`; chyba → stav `error` + toast `Musicians could not be loaded: <message>`; úklid efektu jako `LibraryBandsPage.tsx:51-54`). Hlavička panelu: `<LibraryTabs active="musicians" … />`, `<h2>Musicians</h2>`, tlačítko `New musician` → `navigate("/library/musicians/new")`. `MusicianListBody`: `loading` → `<p className="status">Loading musicians…</p>`; `error` → `<p className="status status--error" role="alert">`; prázdný → `EmptyState` (`icon={<Inbox size={22} />}`, title `No musicians yet`, description `A musician carries their instruments, vocal mic, monitor and power needs. Bands and projects pick musicians from this list.`, action tlačítko `New musician`); jinak `<div className="library-table">` s řádky `library-row`: jméno, sekce (`isMusicianSection(group) ? groupLabel(group) : getRoleDisplayName(group)`), tři prázdné `<span />` nebo badge, tlačítko `Edit` → ``navigate(`/library/musicians/${encodeURIComponent(id)}`)``. Chybový řádek jako `LibraryBandsPage.tsx:111-123` (text `Unreadable musician file`, badge `Unreadable`, bez Edit). Mřížka `.library-row` má 5 sloupců (`library.css:10-18`) — drž pět potomků v každém řádku.
- `routes.ts`: `{ key: "library-musicians", test: (p) => p === "/library/musicians" }`, `{ key: "library-musician-detail", test: (p) => Boolean(matchLibraryMusicianDetailPath(p)) }`; funkce a konstanta s komentářem jako `routes.ts:78`.
- `ShellRouter.tsx`: `if (pathname === "/library/musicians") return <LibraryMusiciansPage navigate={navigate} registerNavigationGuard={registerNavigationGuard} />;` hned za větví `/library`. Detail (`/library/musicians/<id>`) přidá Task 8; do té doby vrací router pro tu cestu `null` (viz *Pořadí tasků*).
- `library.css`: `.library-tabs { display: flex; gap: var(--sp-2); }`, `.library-tabs__tab--active { … }` — zvýraznění aktivní záložky jen existujícími proměnnými: `font-weight: 600; border-bottom: 2px solid var(--color-primary);` (`--color-primary` existuje ve `styles/`, ověřeno grepem; `--color-accent` **neexistuje**, nepoužívat).

- [ ] **Step 4: Testy projdou**

Run: příkaz ze Step 2 → PASS, 3 soubory, 9 testů. `npx vitest run packages/desktop/src/app/components/band` → beze změny zelené (export `groupLabel` nic nemění).

- [ ] **Step 5: Plná sada, typy, build, lint**

Run: `npm test` → 201 souborů, 1633 zelených, 3 baseline padající.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 baseline chyb. `npx vite build` (v `packages/desktop`) → `✓ built`.
Run: Biome na nové soubory přímo; LF recept na `routes.ts`, `ShellRouter.tsx`, `pages/index.ts`, `LibraryBandsPage.tsx`, `BandLineupSection.tsx`, `library.css` → žádná nová chyba proti BASE.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src/app/domain/musician/musicianList.ts packages/desktop/src/app/domain/musician/musicianList.test.ts packages/desktop/src/app/components/library/LibraryTabs.tsx packages/desktop/src/app/components/library/LibraryTabs.test.tsx packages/desktop/src/app/pages/LibraryMusiciansPage.tsx packages/desktop/src/app/pages/LibraryMusiciansPage.test.tsx packages/desktop/src/app/shell/routes.ts packages/desktop/src/app/shell/ShellRouter.tsx packages/desktop/src/app/pages/index.ts packages/desktop/src/app/pages/LibraryBandsPage.tsx packages/desktop/src/app/components/band/BandLineupSection.tsx packages/desktop/src/styles/features/library.css
git commit -m "feat(library): add the Musicians list page with Library tabs"
```

---

### Task 8: Formulář muzikanta

Spec R1 (jeden formulář pro založení i úpravu), R2 (pole), R4 (sekce zamčená), R5–R9 (pole a chyby u polí), R10 (chybový stav nezobrazitelného souboru), R12 (toast, návrat, poznámka při úpravě, guard, chybový stav při selhání seznamu). Rulings 1, 4, 8, 12, 13, 18, 21, 22, 24. **Q1 a Q2 má uživatel potvrdit před tímto taskem.**

**Files:**
- Create: `packages/desktop/src/app/domain/musician/musicianFormModel.ts`
- Create: `packages/desktop/src/app/domain/musician/musicianFormModel.test.ts`
- Create: `packages/desktop/src/app/components/musician/MusicianIdentitySection.tsx`
- Create: `packages/desktop/src/app/components/musician/MusicianEquipmentSection.tsx`
- Create: `packages/desktop/src/app/components/musician/MusicianEquipmentSection.test.tsx`
- Create: `packages/desktop/src/app/pages/LibraryMusicianFormPage.tsx`
- Modify: `packages/desktop/src/app/components/band/FieldErrors.tsx` (generické typy, Ruling 18; tělo beze změny)
- Modify: `packages/desktop/src/app/shell/ShellRouter.tsx` (větev detailu muzikanta za větví `/library/musicians` z Tasku 7)
- Modify: `packages/desktop/src/app/pages/index.ts` (`export * from "./LibraryMusicianFormPage";`)
- Modify: `packages/desktop/src/styles/features/library.css` (`.musician-form`, `.musician-form__instruments`, `.musician-form__instrument-group`)

**Interfaces:**
- Consumes: Tasky 1–3 (doména), Task 6 (`loadMusicianLibrary`, `saveMusicianDraft`, `SaveMusicianDraftResult`), Task 7 (`LibraryTabs` se zde **nepoužívá**; `groupLabel`, `NEW_MUSICIAN_ROUTE_SEGMENT`, `matchLibraryMusicianDetailPath`); `DrumsPartsEditor` (`packages/desktop/src/components/setup/DrumsPartsEditor.tsx:16-19`, `:121`); `useToast`; `describeApiError`.
- Produces:

```ts
// packages/desktop/src/app/domain/musician/musicianFormModel.ts
export function serializeMusicianDraft(draft: MusicianDraft): string;          // JSON.stringify
export function isMusicianFormDirty(baseline: string | null, draft: MusicianDraft): boolean; // null -> false
export type MusicianFormLoad =
  | { readonly kind: "ready"; readonly context: MusicianDraftContext; readonly draft: MusicianDraft }
  | { readonly kind: "notFound" }
  | { readonly kind: "unreadable"; readonly id: string; readonly reasons: readonly string[] };
export function resolveMusicianFormLoad(args: {
  readonly musicians: readonly unknown[];
  readonly presets: readonly PresetEntity[];
  readonly musicianId: string | null;      // null = nový
  readonly reservedIds: readonly string[];
}): MusicianFormLoad;

// packages/desktop/src/app/components/band/FieldErrors.tsx
export function hasFieldError<F extends string>(
  errors: readonly { readonly field: F; readonly message: string }[], field: F): boolean;
export function FieldErrors<F extends string>(props: {
  errors: readonly { readonly field: F; readonly message: string }[]; field: F }): JSX.Element | null;

// packages/desktop/src/app/components/musician/*
export type MusicianDraftUpdate = (update: (draft: MusicianDraft) => MusicianDraft) => void;
export function MusicianIdentitySection(props: {
  draft: MusicianDraft; locked: boolean; errors: readonly MusicianDraftError[]; onChange: MusicianDraftUpdate;
}): JSX.Element;
export function MusicianEquipmentSection(props: {
  draft: MusicianDraft; catalog: MusicianPresetCatalog; errors: readonly MusicianDraftError[]; onChange: MusicianDraftUpdate;
}): JSX.Element;

// packages/desktop/src/app/pages/LibraryMusicianFormPage.tsx
export type LibraryMusicianFormPageProps = LibraryPageProps & {
  /** `null` = zakládá se nový muzikant (`/library/musicians/new`). */
  readonly musicianId: string | null;
};
export function LibraryMusicianFormPage(props: LibraryMusicianFormPageProps): JSX.Element;
```

- [ ] **Step 1: Napiš padající testy modelu**

`packages/desktop/src/app/domain/musician/musicianFormModel.test.ts` (4), knihovna `{ musicians: [PLASIL, KRECMER], presets: MUSICIAN_TEST_PRESETS }` (fixtury opiš z Tasku 3):
1. „is dirty only after the draft changes" — `isMusicianFormDirty(null, draft)` je `false`; `isMusicianFormDirty(serializeMusicianDraft(d), d)` `false`; po změně `firstName` `true`.
2. „prepares an empty draft for a new musician" — `musicianId: null` → `kind: "ready"`, `draft` `toEqual` `createEmptyMusicianDraft(context.catalog)`, `context.source` je `undefined`, `context.existingIds` obsahuje `plasil_pavel`.
3. „opens an existing musician with its stored values" — `musicianId: "krecmer_matej"` → `ready`, `draft` `toEqual` `context.source?.original`, `draft.section` `"bass"`.
4. „reports a missing, duplicated or unreadable musician" — `"nope"` → `{ kind: "notFound" }`; knihovna `[PLASIL, PLASIL]` a `"plasil_pavel"` → `{ kind: "unreadable", id: "plasil_pavel", reasons: ["More than one file uses this id."] }`; `{ ...KRECMER, group: "talkback" }` → `unreadable` s důvodem o sekci z Tasku 3.

- [ ] **Step 2: Napiš padající testy sekce vybavení**

`packages/desktop/src/app/components/musician/MusicianEquipmentSection.test.tsx` (3), `renderToStaticMarkup`, `catalog = buildMusicianPresetCatalog(MUSICIAN_TEST_PRESETS)`, `onChange = () => {}`:
1. „shows the kit editor only for the drums section" — sekce `drums` → markup obsahuje `Kicks` (text z `DrumsPartsEditor`, viz `DrumsPartsEditor.test.tsx:28`); sekce `bass` → neobsahuje `Kicks`.
2. „lists the own section's instruments first and checks the selected ones" — sekce `guitar`, `instrumentRefs: ["ac_guitar"]` → index `Acoustic guitar` < index `Bass synth`; checkbox s `value="ac_guitar"` má `checked=""`, s `value="el_guitar_mic"` ne; popisky `Electric bass guitar (XLR out from amp)` a `… (XLR out from pedalboard)` jsou oba v markupu.
3. „offers None for the vocal mic and shows field errors" — markup obsahuje `<option value="">None</option>`, nápovědu z Ruling 22 (`Projects will not suggest them for vocals.`) a pro `errors: [{ code: "MONITOR_REQUIRED", field: "monitor", message: "Choose a monitor." }]` text `Choose a monitor.` s `role="alert"`.

- [ ] **Step 3: Spusť — musí selhat**

Run: `npx vitest run packages/desktop/src/app/domain/musician/musicianFormModel.test.ts packages/desktop/src/app/components/musician`
Expected: FAIL na nerozřešených importech.

- [ ] **Step 4: Implementuj model a zobecni `FieldErrors`**

- `musicianFormModel.ts`: `resolveMusicianFormLoad` — `musicianId === null` → kontext bez `source` a `createEmptyMusicianDraft`; jinak `findMusicianById` → `notFound` / `duplicate` (důvod `More than one file uses this id.`, Ruling 24) / `readMusicianFile` (neúspěch → `unreadable` s `id` = `musicianId` a jeho `reasons`) → kontext se `source`, `draft = source.original`. Žádné pravidlo R3–R10 se tu neopakuje; jen se skládají doménové funkce.
- `FieldErrors.tsx`: jen signatury podle *Interfaces* (Ruling 18), import typů z `buildMusicianFile` ani `buildBandFromDraft` se nepotřebuje. Volání v kapele se nemění.

- [ ] **Step 5: Implementuj sekce formuláře**

`MusicianIdentitySection.tsx` — blok `lineup-card` „Identity", `form-grid`:
- `First name *`, `Last name *` (`<input type="text">`, `aria-invalid` přes `hasFieldError`), pod nimi `FieldErrors` pro `firstName`, `lastName` a `name`.
- `Section *`: nový → `<select>` s prázdnou volbou `Choose a section…` a pěti sekcemi (`MUSICIAN_SECTIONS`, popisek `groupLabel`); `locked` → text sekce (`groupLabel`) a `<span className="subtle">` s textem z Ruling 22. `FieldErrors` `section`.
- `Gender`: `<select>` s volbami `male` (`m`), `female` (`f`), `not specified` (`unspecified`).

`MusicianEquipmentSection.tsx` — blok `lineup-card` „Equipment" (podkomponenty v souboru, každá do ~40 řádků):
- `KitField`: jen `draft.section === "drums"`; `<DrumsPartsEditor setup={draft.kit} onChange={(kit) => onChange((d) => ({ ...d, kit }))} />`; `FieldErrors` `kit`.
- `InstrumentsField`: `<fieldset className="musician-form__instruments">` s legendou `Instruments`; pro každou skupinu z `instrumentOptionGroups(catalog, draft.section)` `<div className="musician-form__instrument-group">` s nadpisem `getRoleDisplayName(group)` a zaškrtávátky `<label><input type="checkbox" value={id} checked={…} onChange={() => onChange((d) => toggleInstrumentRef(d, id, catalog))} />{label}</label>`; `FieldErrors` `instruments`.
- `VocalField`: `<select>` `Vocal mic` s `<option value="">None</option>` a `catalog.vocals` (popisek `optionLabel`); prázdná hodnota → `vocalRef: null`; nápověda z Ruling 22; `FieldErrors` `vocal`.
- `MonitorField`: `<select>` `Monitor *` s prázdnou volbou `Choose a monitor…` a `catalog.monitors`; `FieldErrors` `monitor`.
- `PowerField`: `<input type="text" inputMode="numeric">` `Power sockets`, za ním `<span className="subtle">230 V</span>`; hodnota je `draft.powerSockets` beze změny (validace je v doméně); `FieldErrors` `powerSockets`.

Žádná pravidla v komponentách: žádné filtrování alternativ, žádná kontrola čísel — to dělá doména a `toggleInstrumentRef`.

- [ ] **Step 6: Implementuj stránku `LibraryMusicianFormPage.tsx`**

Vzor `LibraryBandFormPage.tsx` (stav `LoadState` ř. 43-47, načtení ř. 198-231, perzistence ř. 250-286, guard ř. 84-93, stavová obrazovka ř. 327-362):
- `LoadState`: `loading` | `error` (`message`) | `notFound` | `unreadable` (`id`, `reasons`) | `ready` (`context`, `draft`). Načtení: `loadMusicianLibrary()` → `resolveMusicianFormLoad({ …, musicianId, reservedIds: [NEW_MUSICIAN_ROUTE_SEGMENT] })`; reject → `error` + toast `The musicians could not be loaded: <message>` (R12).
- Stavová obrazovka (`MusicianFormStatus`): `loading` → `Loading musician…`; `notFound` → `Musician '<id>' was not found in your library.`; `error` → zpráva; `unreadable` → `<p className="status status--error" role="alert">Musician '<id>' cannot be opened in the editor. Nothing was changed.</p>` a `<ul>` s `reasons`; tlačítko `Back to musicians` → `navigate("/library/musicians")`.
- `ready`: `<section className="panel musician-form">`, nadpis `New musician` / `Edit musician: <Příjmení Jméno>`; při úpravě `<p className="subtle">` s poznámkou z Ruling 22 (R12); `MusicianIdentitySection` (`locked={musicianId !== null}`), `MusicianEquipmentSection`; lišta `setup-action-bar setup-action-bar--equal` s `Back to musicians` a `Save musician` (`Saving…` při ukládání, `disabled`).
- Perzistence: `persist()` → `saveMusicianDraft(draftRef.current, context)`; chyby pro pole z `invalid` i `musicianExists`, jinak `[]`; `writeFailed` → toast `The musician could not be saved: <message>`; `ok` → `baselineRef.current = serializeMusicianDraft(submitted)` a toast `Musician saved.`.
- `handleSave` → `persist()`, při `ok` `navigate("/library/musicians")` (Ruling 1; Q1).
- Guard: `registerNavigationGuard({ isDirty: () => isMusicianFormDirty(baselineRef.current, draftRef.current), save: async () => { const r = await persist(); if (!r?.ok) throw new Error("The musician was not saved."); } })`, úklid `registerNavigationGuard(null)`. Baseline se nastaví po načtení na `serializeMusicianDraft(draft)`.
- `ShellRouter.tsx`: `const libraryMusicianDetailId = matchLibraryMusicianDetailPath(pathname);` a větev `<LibraryMusicianFormPage key={libraryMusicianDetailId} musicianId={libraryMusicianDetailId === NEW_MUSICIAN_ROUTE_SEGMENT ? null : libraryMusicianDetailId} navigate={navigate} registerNavigationGuard={registerNavigationGuard} />` (vzor `ShellRouter.tsx:171-182`). Id z trasy dekóduj `decodeURIComponent` stejně, jak to dělá kapela — **ověř** v `ShellRouter.tsx`, zda kapela dekóduje (při psaní plánu nedekóduje: `libraryBandDetailId` jde do stránky přímo); drž se stejného chování.
- `library.css`: `.musician-form { display: grid; gap: var(--sp-7); }` (stejně jako `.band-form`, `library.css:37-40`), `.musician-form__instruments { display: grid; gap: var(--sp-4); margin: 0; padding: 0; border: 0; }`, `.musician-form__instrument-group { display: grid; gap: var(--sp-2); }`, `.musician-form__instrument-group label { display: flex; align-items: center; gap: var(--sp-3); }` (globální `label` je mřížka, `base.css:90-93`, a radio/checkbox by jinak skočil nad text — stejná příčina jako u přepínače kontaktu kapely). (`--sp-2`, `--sp-3`, `--sp-4`, `--sp-7` existují, ověřeno v `base.css:58`, `components.css:19`, `:191`, `library.css:39`.)

- [ ] **Step 7: Testy projdou**

Run: příkaz ze Step 3 → PASS, 2 soubory, 7 testů. `npx vitest run packages/desktop/src/app/components/band` → beze změny zelené (generický `FieldErrors`).

- [ ] **Step 8: Plná sada, typy, build, lint**

Run: `npm test` → 203 souborů, 1640 zelených, 3 baseline padající.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 baseline chyb. `npx tsc --noEmit` (root) → 0. `npx vite build` → `✓ built`.
Run: Biome na nové soubory přímo; LF recept na `FieldErrors.tsx`, `ShellRouter.tsx`, `pages/index.ts`, `library.css` → žádná nová chyba proti BASE.

- [ ] **Step 9: Commit**

```bash
git add packages/desktop/src/app/domain/musician/musicianFormModel.ts packages/desktop/src/app/domain/musician/musicianFormModel.test.ts packages/desktop/src/app/components/musician/MusicianIdentitySection.tsx packages/desktop/src/app/components/musician/MusicianEquipmentSection.tsx packages/desktop/src/app/components/musician/MusicianEquipmentSection.test.tsx packages/desktop/src/app/pages/LibraryMusicianFormPage.tsx packages/desktop/src/app/components/band/FieldErrors.tsx packages/desktop/src/app/shell/ShellRouter.tsx packages/desktop/src/app/pages/index.ts packages/desktop/src/styles/features/library.css
git commit -m "feat(library): add the musician form for creating and editing musicians"
```

---

### Task 9: Odkaz z prázdného stavu editoru kapely

Spec R12: „Prázdný stav ‚No musicians in your library yet' v editoru kapely (`BandLineupSection.tsx`) dostane akci vedoucí na `/library/musicians/new`. Je to jediný zásah do editoru kapely." (Export `groupLabel` v Tasku 7 a generický `FieldErrors` v Tasku 8 chování editoru kapely nemění.)

**Files:**
- Modify: `packages/desktop/src/app/components/band/BandLineupSection.tsx` (props ř. 60-72, `EmptyState` ř. 82-87)
- Modify: `packages/desktop/src/app/pages/LibraryBandFormPage.tsx` (`<BandLineupSection …>`, ř. 145-151)
- Modify: `packages/desktop/src/app/components/band/BandLineupSection.test.tsx` (dva testy na konec `describe("BandLineupSection", …)`)

**Interfaces:**
- Consumes: `EmptyState` `action?: ReactNode` (`EmptyState.tsx:11-21`).
- Produces: `BandLineupSection` přijímá volitelný `onAddMusician?: () => void`.

- [ ] **Step 1: Napiš padající testy**

V `BandLineupSection.test.tsx` (form z `createEmptyBandForm()`, `musicians: []`, `errors: []`, `canSing`, `onChange: () => {}` — viz existující testy v souboru):
1. „offers New musician in the empty library state" — s `onAddMusician={() => {}}` markup obsahuje `No musicians in your library yet` a tlačítko `>New musician<`.
2. „keeps the empty state without an action when no callback is given" — bez `onAddMusician` markup `New musician` neobsahuje.

- [ ] **Step 2: Spusť — test 1 musí selhat**

Run: `npx vitest run packages/desktop/src/app/components/band/BandLineupSection.test.tsx`
Expected: FAIL v testu 1 (tlačítko chybí); test 2 projde.

- [ ] **Step 3: Implementuj**

`BandLineupSection`: nový volitelný prop `onAddMusician?: () => void`; `EmptyState` dostane `action={onAddMusician ? <button type="button" className="button-primary" onClick={onAddMusician}>New musician</button> : undefined}`. Popis prázdného stavu zůstává. `LibraryBandFormPage`: `onAddMusician={() => navigate("/library/musicians/new")}`. Neuložené změny kapely ošetří stávající guard (dialog neuložených změn) — nic dalšího.

- [ ] **Step 4: Testy projdou**

Run: příkaz ze Step 2 → PASS (všechny testy souboru).

- [ ] **Step 5: Plná sada, typy, build, lint**

Run: `npm test` → 203 souborů, 1642 zelených, 3 baseline padající.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 baseline chyb. `npx vite build` → `✓ built`.
Run: LF recept na všechny tři soubory → žádná nová chyba proti BASE.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src/app/components/band/BandLineupSection.tsx packages/desktop/src/app/components/band/BandLineupSection.test.tsx packages/desktop/src/app/pages/LibraryBandFormPage.tsx
git commit -m "feat(band): link the empty lineup state to creating a musician"
```

---

## Ruční ověření (dělá člověk)

Podle specu, sekce „Ověření → Ruční průchod". Spouští se `npm run dev`. **Zápisy do `%APPDATA%/StagePilot/` dělá jen člověk.** Před bodem 1 si zazálohuj složku `%APPDATA%/StagePilot/catalog/musicians/` mimo scratchpad (např. kopie vedle) — bod 4 přepíše existující soubor (Ruling 10: změní se jeho odsazení a konce řádků).

1. **Založení zpěvačky.** Library → záložka Musicians → New musician: First name `Magda`, Last name `Řehořová`, Section `LEAD VOCS`, Gender `female`, Vocal mic `Vocal (wired)`, Monitor `IEM STEREO wireless (own)`, Power sockets `3` → Save musician. Očekávání: toast „Musician saved.", návrat na seznam (Ruling 1 / Q1), řádek „Řehořová Magda — LEAD VOCS"; vznikl `catalog/musicians/vocs/rehorova_magda.json` s `gender: "f"`, `presets` = vokál + monitor, `requirements.power` `{ voltage: 230, sockets: 3 }`.
2. **Záskok v projektu.** V projektu kapely, jejíž členkou Magda není, ji na `01 LINEUP` přidej mezi lead vokály. Náhled PDF: řádek jejího vstupu (Lead vocal, drátový mikrofon), řádek monitoru a na stageplanu štítek „3x 230 V" (je-li první v LEAD VOCS).
3. **Bubeník se změněnou sadou.** New musician, Section `DRUMS`, v Kit změň např. počet tomů na 3 a zapni pad; ulož. V projektu ho dej do bicích a otevři `02 INPUTS` → Edit kit: hodnoty sedí s uloženými. Soubor má `drum_setup` jako první položku a v `kicks`/`snares` žádné `null`.
4. **Úprava existujícího muzikanta.** Otevři např. „Krečmer Matěj" (`bass/krecmer_matej.json`), změň Monitor, ulož. V souboru: vokální položka má dál `ownerKey` a `ownerLabel`, `contactRef` zůstal, `group`, `id` i ostatní pole beze změny (změnilo se jen odsazení na 2 mezery a konce řádků). Sekce je při úpravě jen pro čtení a formulář ukazuje poznámku o projektech.
5. **Duplicitní jméno.** New musician se jménem existujícího (např. `Pavel` `Plašil`, jakákoli sekce) → Save: chyba u jména „A musician with this name already exists.", žádný soubor nevznikl a `drums/plasil_pavel.json` je nedotčený.
6. *(navíc k specu)* **Prázdná knihovna v editoru kapely** — jen pokud máš testovací profil bez muzikantů: New band → blok Lineup ukazuje „No musicians in your library yet" s tlačítkem „New musician", které vede na formulář muzikanta.
7. *(navíc k specu)* **Nezobrazitelný soubor.** Do kopie souboru muzikanta (v testovacím profilu) dej `"group": "talkback"` nebo neexistující `ref` → otevření z Musicians ukáže „cannot be opened in the editor" s důvodem a soubor zůstane beze změny.

---

## Mimo rozsah (pro úplnost; neimplementovat)

Podle specu: mazání a duplikace muzikanta, počet přídavných wedgů, rychlé založení muzikanta z formuláře kapely nebo projektu, sekce `talkback` a položky `kind: "talkback"` (jen se zachovávají), změna sekce existujícího muzikanta, úprava katalogu presetů, úklid `update_musician_defaults` a klíče `id:role`, ukázková data pro čistou instalaci. Kontakt nese kopii jména a po přejmenování muzikanta zůstane staré jméno, dokud se znovu neuloží kapela (spec „Známá omezení").

## Self-review (provedeno při psaní plánu, 2026-11-24)

- **Pokrytí specu:** R1 → Task 7 (+8 trasa detailu); R2 → Task 8; R3 → Tasky 1, 2, 3 (id při úpravě); R4 → Tasky 1, 3, 8; R5 → Tasky 2, 3; R6 → Tasky 2, 8; R7 → Tasky 1, 2, 3, 8; R8 → Tasky 2, 8; R9 → Tasky 2, 8; R10 → Tasky 3, 8; R11 → Tasky 1–6; R12 → Tasky 8, 9 (+ Q1); „Ověření" automatické → Tasky 2–5; „Známá omezení" → Task 4; „Ruční průchod" → sekce výše.
- **Konzistence typů:** `MusicianDraft`, `MusicianDraftContext` (`source` od Tasku 3), `MusicianDraftError` (`code`, `field`, `message`), `MusicianSource`, `MusicianPresetCatalog`, `SaveMusicianDraftResult`, `MusicianListRow`, `MusicianFormLoad` — názvy sedí napříč *Interfaces* bloky.
- **Počty testů:** Task 1 +11, Task 2 +29, Task 3 +27, Task 4 +3, Task 6 +7, Task 7 +9, Task 8 +7, Task 9 +2 = +95 TS testů (1547 → 1642 zelených), +12 testových souborů (191 → 203); Rust +8 (51 → 59).
- **Neověřeno při psaní** (označeno v taskech): aserce počtu řádků bicích v integračním testu (Task 4), chování charakterizačního testu (Task 4, vyčteno z kódu, nespuštěno), dekódování id z trasy (Task 8).
