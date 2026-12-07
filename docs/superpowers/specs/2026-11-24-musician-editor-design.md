---
type: Design
title: "Editor muzikanta v Library — založení a úprava muzikanta"
description: "Návrh druhého kroku uživatelského katalogu: stránka Musicians v Library se seznamem a jedním formulářem pro založení i úpravu muzikanta (jméno, sekce, gender, sada bicích, nástroje a vokál z katalogu presetů, monitor, napájení), který zapisuje přímo soubor muzikanta ve stávajícím tvaru."
tags: [library, musicians, user-catalog, appdata]
generated:
  by: claude/fable-5-2
  at: 2026-11-24T00:00:00+01:00
status: draft
audience: [developers, agents]
---
# Editor muzikanta v Library — založení a úprava muzikanta

**Fáze:** Uživatelský katalog, krok 2 (muzikanti)
**Datum:** 2026-11-24
**Předchůdci:** editor kapely (`/superpowers/specs/2026-10-06-band-editor-design.md`, R1 a sekce „Mimo rozsah" odkládají editor muzikanta sem) a jeho dodatek (`/superpowers/specs/2026-10-06-band-editor-amendments-design.md`)
**Následníci:** mazání muzikanta (vlastní spec), úklid `update_musician_defaults` (vlastní spec)
**Stav:** návrh ke schválení

Závazná pravidla vrstev a kvality jsou v `/project-guidelines/ARCHITECTURE.md` a
`CLAUDE.md`; tento dokument je neopakuje a žádné z nich nepřebíjí.

## Kontext

Muzikanta dnes v aplikaci založit nejde. Vzniká jen ručně vloženým souborem
`%APPDATA%/StagePilot/catalog/musicians/<sekce>/<id>.json`. Ověřeno 24. 11. 2026:

- `packages/desktop/src/app/services/tauriCommands.ts` zná pro muzikanty jen
  `list_catalog_musicians` a `update_musician_defaults`; v
  `packages/desktop/src-tauri/src/lib.rs` není funkce, která by soubor muzikanta zapsala.
- Editor kapely vybírá sestavu jen z existujících muzikantů a prázdná knihovna končí
  hláškou „No musicians in your library yet" bez akce (`BandLineupSection.tsx`).
- Sestava projektu nabízí muzikanty **celého katalogu** podle sekce, ne jen členy
  kapely: `get_band_setup_data` zužuje nabídku jen tehdy, když soubor kapely nese pole
  `members` (`lib.rs:1124-1163`), a žádná kapela zapsaná editorem ho nemá. Uživatel to
  potvrdil na běžící aplikaci. Muzikant založený v Library jde tedy přiřadit do projektu
  libovolné kapely (záskok) bez zásahu do sestavy projektu.
- PDF dohledává muzikanta z katalogu podle id (`resolveDocumentContext.ts:45-46`).

Slovník: **sekce** je `Musician.group` (`drums | bass | guitar | keys | vocs`), ne kapela.
Příslušnost ke kapele muzikant nenese; kapela na něj odkazuje přes id v `defaultLineup`.

### Jak dnešní soubor muzikanta vypadá

Reálný soubor (`drums/plasil_pavel.json`):

```json
{
  "id": "plasil_pavel",
  "firstName": "Pavel",
  "lastName": "Plašil",
  "group": "drums",
  "presets": [
    { "kind": "drum_setup", "setup": { "kickCount": 1, "...": "..." } },
    { "kind": "preset", "ref": "vocal_no_mic", "ownerKey": "drums", "ownerLabel": "drums" },
    { "kind": "monitor", "ref": "iem_stereo_wired_own" }
  ],
  "requirements": { "power": { "voltage": 230, "sockets": 3 } }
}
```

Odchylky reálných souborů od typu `Musician` (`src/domain/model/types.ts:250-263`), se
kterými formulář musí počítat:

- `gender` je v souborech `"male"` / `"female"`, typ říká `"m" | "f" | "x"`. Formátovače
  PDF přijmou obojí (`src/domain/formatters/vocals.ts:9-12`).
- Položky `kind: "preset"` u vokálů nesou navíc `ownerKey` a `ownerLabel`. Typ je u
  tohoto druhu nezná a v `src/` je pro něj nic nečte (grep 24. 11. 2026: `ownerKey` se
  čte jen u talkbacku).
- Někteří muzikanti mají `contactRef`.

### Co se nemění

- Tvar souboru muzikanta a jeho umístění `catalog/musicians/<sekce>/<id>.json`.
- `data/assets/` (katalog presetů je jen pro čtení).
- Sestava projektu, editor kapely (kromě jednoho odkazu v prázdném stavu, R12),
  `get_band_setup_data`, `update_musician_defaults` a „Save as musician default".
- Uložené projekty a kapely.

## Cíl

Uživatel v Library založí muzikanta, aniž by sáhl do JSON, a hned ho může přidat do
sestavy kapely nebo přiřadit do projektu, kde dá v PDF úplný řádek vstupů, monitor a
štítek napájení. Stejným formulářem muzikanta později upraví.

Příklad, na kterém se návrh ověřoval: lead zpěvačka Magda Řehořová, vlastní drátový
mikrofon (`vocal_wired`) a vlastní bezdrátový IEM (`iem_stereo_wireless_own`), není
členkou žádné kapely a jezdí jako záskok.

### Mimo rozsah

- Mazání a duplikace muzikanta.
- Počet přídavných wedgů (viz R8).
- Rychlé založení muzikanta z formuláře kapely nebo projektu.
- Sekce `talkback` a položky `kind: "talkback"`.
- Změna sekce existujícího muzikanta (R4).
- Úprava katalogu presetů za běhu.
- Úklid `update_musician_defaults` a klíče `id:role`, který spec editoru kapely
  přiřadil editoru muzikanta. Odkládá se do vlastního specu, aby tahle práce nesahala
  na obrazovku `02 INPUTS`.
- Ukázková data pro čistou instalaci (nález revize 2026-11-12).

### Čemu se vyhnout

- Druhý zdroj pravdy o vybavení muzikanta. Formulář nesmí ukládat přes
  `musician_defaults`.
- Tichá ztráta dat při úpravě ručně psaného souboru (R10).
- Muzikant, který v PDF vytvoří prázdný řádek (R9).

## Přístupy

**A. Formulář zapisuje přímo soubor muzikanta (zvoleno uživatelem 24. 11. 2026).**
Výběry se plní z katalogu presetů (`listPresets()`, `bandsApi.ts:28`, nepotřebuje kapelu
ani projekt) a výsledkem je `presets: PresetItem[]` ve tvaru, jaký soubory mají dnes.
Nové jsou zápis v Rustu a validace v doméně, vzorem editoru kapely. Cena: formulář
nevypadá stejně jako „Edit inputs" v projektu.

**B. Použít editory z projektu i pro basu, kytaru a klávesy.** Vypadalo by to jako
v projektu, ale ty editory (`SchemaRenderer`, `buildBassFields` a spol.) pracují
s výsledným seznamem kanálů a patchem slotu (`MusicianSetupPreset`,
`PresetOverridePatch`), ne s odkazy na presety. Převod zpět na `PresetItem[]` v aplikaci
neexistuje a byl by nejrizikovějším kusem práce. Zamítnuto.

**C. Ukládat přes „Save as musician default".** Zápis existuje, ale vznikly by dva
zdroje pravdy a u bubeníka se uložené kanály při sestavení projektu nepoužijí (sada se
bere ze slotu nebo z `drum_setup`; tvrzení z průzkumu, neověřeno v hlavní session).
Zamítnuto.

## Rozhodnutí

Původ každého rozhodnutí je uveden: **uživatel** (řekl nebo schválil), **návrh**
(navrženo v brainstormingu, uživatel nenamítal), **builder** (ponecháno na plánu).

### R1 — Stránka Musicians v Library *(uživatel)*

Library dostane vedle Bands stránku Musicians: seznam, tlačítko „New musician" a
formulář pro založení i úpravu. Vzor je Bands (`LibraryBandsPage.tsx`,
`LibraryBandFormPage.tsx`, trasy v `packages/desktop/src/app/shell/routes.ts`).

Trasy *(návrh)*: `/library/musicians`, `/library/musicians/new`,
`/library/musicians/<id>`.

Seznam *(návrh)*: řádek nese „Příjmení Jméno" (stejné pořadí jako `musicianLabel`
v `bandFormModel.ts`) a sekci; řazení podle pevného pořadí sekcí, uvnitř abecedně.
Prázdný seznam má prázdný stav s tlačítkem „New musician".

### R2 — Pole formuláře *(uživatel)*

```
First name     [Magda        ]   Last name [Řehořová    ]
Section        [Lead vocs ▾ ]   Gender    [female ▾]
Kit            jen u bicích: editor sady jako „Edit kit"
Instruments    presety z katalogu, vlastní sekce nahoře
Vocal mic      [none / no mic / wired / wireless]
Monitor        [IEM stereo wireless (own) ▾]
Power sockets  [3]   (230 V)
                                     [Cancel] [Save]
```

Texty rozhraní jsou anglicky, jako ve zbytku aplikace. Formulář nemá pole pro kapelu.

### R3 — id je slug „příjmení jméno", vzniká jednou *(návrh)*

`id = toIdSlug(lastName + " " + firstName)` (`src/domain/ids/slug.ts`), tedy
`Řehořová` + `Magda` → `rehorova_magda`. Odpovídá všem šestnácti dnešním souborům.
Obal `deriveMusicianId` patří do `src/domain/musician/`, vzorem `deriveBandId`.

Id se po založení nemění ani při přejmenování, protože na něj odkazují sestavy kapel,
projekty a kontakty. Kolize s existujícím muzikantem **v kterékoli sekci** je chyba
u jména („A musician with this name already exists."), bez automatických přípon a bez
přepsání souboru. Prázdný slug (jméno jen ze znaků mimo `a-z0-9`) je chyba.

### R4 — Sekce: pět hodnot, po založení zamčená *(návrh)*

Nabídka: `drums, bass, guitar, keys, vocs`. Popisky dává stejná funkce jako v editoru
kapely (`groupLabel` v `BandLineupSection.tsx:31`: `vocs` je „LEAD VOCS", ostatní
`getRoleDisplayName`), aby se texty nerozešly; skica v R2 je jen ilustrace.
`talkback` se nenabízí. Při úpravě je sekce jen pro čtení:
změna by znamenala přesun souboru mezi složkami a rozbila by `defaultLineup` kapel,
které muzikanta vedou pod původní sekcí.

### R5 — Gender *(uživatel chce pole; hodnoty návrh)*

Volby „male", „female", „not specified". Zapisuje se kanonicky podle typu: `"m"`,
`"f"`; „not specified" pole `gender` do souboru nezapíše. Při načtení se `"male"` čte
jako `"m"` a `"female"` jako `"f"`; `"x"` se čte jako „not specified", ale dokud
uživatel volbu nezmění, zůstává v souboru (R10).

Důvod pole: gender jde do popisků zpěvů v PDF (`vocals.ts:24-25`).

### R6 — Kit: sada bicích jen u sekce drums *(uživatel)*

Bubeník musí dostat vše, co dnes nabízí „Edit kit" u existujícího bubeníka. Formulář
proto vloží tutéž komponentu `DrumsPartsEditor`
(`packages/desktop/src/components/setup/DrumsPartsEditor.tsx`, props
`{ setup: DrumDefinition; onChange }`), bez kopie a bez úprav. Nový bubeník začíná na
`createDefaultDrumDefinition()`. Ukládá se jako první položka
`{ kind: "drum_setup", setup }`. Platnost hlídá stávající `validateDrumDefinition`;
zapsaný tvar musí projít `parsePersistedDrumDefinition`, kterým ho loader čte.

U ostatních sekcí se Kit nezobrazuje a `drum_setup` se nezapisuje.

### R7 — Instruments a Vocal mic z katalogu presetů *(uživatel: presety z katalogu; pravidla návrh)*

Zdroj je `listPresets()`; záznamy `type: "preset"`.

- **Vocal mic:** jedna volba z presetů se schopností `vocal` (dnes `vocal_no_mic`,
  `vocal_wired`, `vocal_wireless`) nebo „none". U sekce `vocs` je povinný. Volba „none"
  znamená, že muzikant nezpívá: projekt ho mezi vokály **nenavrhne**, ale když je
  v sestavě projektu, zůstává ručně vybratelný v části „Other lineup members"
  (`resolveLineupVocalCandidates.ts:77-88`; opraveno 24. 11. 2026 po ověření v plánu).
- **Instruments:** nula až N presetů bez schopnosti `vocal` a mimo skupinu `talkback`.
  Nabídka je seskupená podle `preset.group`, vlastní sekce muzikanta první; presety
  jiných sekcí jsou povolené (zpěvák s akustickou kytarou: `vocs` + `ac_guitar`).
  Popisek volby je `preset.label`; kde se popisky shodují (oba primární basové presety
  jsou „Electric bass guitar"), builder je odliší.
- **Pravidla výběru:** žádný preset dvakrát; z presetů se stejným `setupGroup` nejvýš
  jeden (`el_bass_xlr_amp` a `el_bass_xlr_pedalboard` jsou alternativy); žádné dva
  vybrané presety (včetně vokálu) nesmí sdílet klíč vstupu (`inputs[].key`), protože
  klíče vstupů musí být v projektu unikátní.
- **Doplňkové presety:** preset s `presetRole: "addition"` (dnes jen `el_bass_mic`,
  mikrofon na basový box) jde vybrat jen spolu s aspoň jedním nedoplňkovým presetem
  stejné `preset.group`. Samotný nedává smysl.
- **Nástroj vlastní sekce:** muzikant sekce `bass`, `guitar` nebo `keys` musí mít aspoň
  jeden nedoplňkový nástroj své sekce. Basista jen s vokálem by v projektu obsadil
  basový slot bez basového vstupu. Sekce `vocs` nástroj mít nemusí, sekce `drums` má
  sadu.

Zápis: `{ kind: "preset", ref }` pro každý nástroj v pořadí výběru, pak vokál. Nové
položky nenesou `ownerKey` ani `ownerLabel`; platí to i pro položku, jejíž volbu
uživatel změnil (nahradí se holým `{ kind, ref }`).

### R8 — Monitor: jeden preset, bez přídavných wedgů *(uživatel)*

Jedna povinná volba z monitorových presetů katalogu (`type: "monitor"`, dnes deset: IEM
mono/stereo × wired/wireless × own/FOH, wedge own/FOH), s popiskem z katalogu. Zapisuje
se jako `{ kind: "monitor", ref }` na konec `presets`.

Výchozí hodnota u nového muzikanta *(návrh)*: `wedge_foh`, protože tu aplikace používá
jako záložní monitoring (`setupConstants.ts:266`, potvrzeno kontrolou specu).

Počet přídavných wedgů ve formuláři není. Do souboru muzikanta se bez změny tvaru
nevejde (položka monitoru je jen odkaz) a nastavuje se dál v projektu.

### R9 — Povinná pole a hranice *(návrh)*

- First name a Last name neprázdné po oříznutí.
- Section vybraná.
- Aspoň jeden zdroj vstupů: Kit, aspoň jeden nástroj, nebo vokál. U `drums` to plní
  Kit, u `vocs` povinný vokál.
- Monitor vybraný.
- Power sockets: nepovinné celé číslo 1–12. Prázdné pole `requirements.power`
  nezapíše; vyplněné zapíše `{ voltage: 230, sockets }`. Napětí se ve formuláři
  needituje.

Důvod pole Power sockets: štítek napájení na stageplanu
(`buildPdfStageplan.ts:114`, `resolvePowerForStageplan.ts`).

Chyby se zobrazují u polí po pokusu o uložení, stejným způsobem jako ve formuláři
kapely (`FieldErrors.tsx`). Doména vrací všechny chyby najednou ve tvaru
`code, message, path`.

### R10 — Úprava nepřepisuje, co formulář nezná *(návrh)*

Úprava vychází ze syrového JSON souboru, ne z objektu přetypovaného na `Musician`:

- Pole na nejvyšší úrovni, která formulář nespravuje (`contactRef`, cokoli dalšího),
  zůstávají beze změny.
- Položka `presets`, jejíž volbu uživatel nezměnil, se zapíše zpět tak, jak byla,
  včetně `ownerKey` a `ownerLabel`.
- Položky `presets` neznámého druhu nebo `kind: "talkback"` zůstávají na konci seznamu
  beze změny.
- `requirements` mimo `power` zůstává; `power.voltage` existujícího souboru zůstává.
- `gender` se přepíše jen tehdy, když uživatel volbu změnil.

Soubor, který formulář neumí věrně zobrazit, se pro úpravu neotevře: stránka ukáže
chybový stav s id muzikanta a důvodem a nic neopravuje ani tiše nenormalizuje. Platí
to pro:

- odkaz na preset, který v katalogu není;
- víc než jednu položku `drum_setup`, `monitor` nebo vokálního presetu;
- `drum_setup` u jiné sekce než `drums`;
- sekci mimo pět hodnot;
- výběr, který porušuje pravidla R7 (dva presety stejného `setupGroup`, sdílený klíč
  vstupu, doplňkový preset bez nedoplňkového).

Chybějící monitor nebo chybějící nástroj vlastní sekce (R7, R9) důvodem k odmítnutí
nejsou: soubor se otevře a uživatel je doplní, uložení bez nich neprojde.

Pořadí zapsaných položek je vždy: sada, nástroje, vokál, monitor, nepoznané položky.
Odpovídá dnešním souborům.

### R11 — Doména v TypeScriptu, Rust jen jako souborový systém *(návrh, vzor R3 editoru kapely)*

Pravidla R3–R10 žijí v čisté doméně `src/domain/musician/` pod vitestem: odvození id,
převod syrového souboru na koncept formuláře a zpět, validace. UI neobsahuje žádné
z těchto pravidel.

Rust dostane jeden tenký příkaz pro zápis muzikanta, který pracuje se
`serde_json::Value`:

- ověří, že id je bezpečné jméno souboru, že JSON je parsovatelný, že `id` v JSON
  odpovídá a že `group` je jedna z pěti sekcí;
- při založení (`expect_new`) odmítne zápis kódem `MUSICIAN_EXISTS`, když soubor
  s tímto id existuje **v kterékoli složce sekce** (loader jinak spadne na duplicitním
  id);
- při úpravě (bez `expect_new`) odmítne zápis, když soubor
  `catalog/musicians/<group>/<id>.json` neexistuje. Úprava tak nikdy nezaloží druhý
  soubor téhož id v jiné složce (soubor, jehož složka nesedí s `group`, nejde uložit
  a uživatel dostane chybu z backendu);
- zapisuje atomicky (`atomic_write_bytes`) do `catalog/musicians/<group>/<id>.json`.

Čtení pro úpravu použije stávající `list_catalog_musicians`, který vrací syrové
hodnoty bez cesty k souboru. Cestu formulář nepotřebuje: chybové stavy pracují s id
(R10) a cílovou cestu skládá Rust z `group` a `id`.

Desktop dostane `musiciansApi.ts` jako jedinou cestu k zápisu muzikanta, vzorem
`bandsApi.ts` (`saveBandDraft`: doména nejdřív, pak zápis, výsledek jako rozlišené
sjednocení). Název příkazu, tvar argumentů a rozdělení do souborů jsou na builderovi.

### R12 — Návaznosti v rozhraní *(návrh)*

- Po uložení: toast a návrat na seznam, jako u kapely.
- Prázdný stav „No musicians in your library yet" v editoru kapely
  (`BandLineupSection.tsx`) dostane akci vedoucí na `/library/musicians/new`. Je to
  jediný zásah do editoru kapely.
- Formulář při úpravě nese krátkou poznámku, že změna se projeví ve všech projektech,
  které muzikanta používají. Je to záměr (jeden zdroj pravdy); odchylky uložené na
  slotu projektu mají dál přednost.
- Rozdělaný formulář při odchodu: stejné chování jako formulář kapely.
- Když `list_catalog_musicians` selže (jeden rozbitý soubor shodí celý seznam), stránka
  ukáže chybový stav se zprávou z backendu, jako formulář kapely.

## Známá omezení

- **Přejmenování a kontakt.** `contacts/<id>.json` nese kopii jména muzikanta. Po
  přejmenování muzikanta zůstane v kontaktu (a tím v hlavičce PDF) staré jméno, dokud
  uživatel znovu neuloží kapelu, která kontakt používá. Tento spec to neřeší.
- **Změna vybavení a uložené projekty.** Projekt, který má na slotu odchylku odkazující
  na vstup odebraného presetu, se může po úpravě muzikanta chovat jinak. Chování je
  stejné jako dnes po ruční úpravě souboru; plán ho má ověřit testem nad
  `resolveEffectiveProjectSetup`, ne měnit.

## Ověření

Automatické (rozsah určí plán):

- doména `src/domain/musician/`: odvození id, každé pravidlo R7 a R9, zachování
  neznámých polí a položek (R10), odmítnutí nezobrazitelného souboru, kanonický zápis
  gender;
- kruhový test: každý tvar dnešních souborů (bubeník se sadou a vokálem, basista
  s `contactRef`, zpěvák s kytarou, soubor s `gender: "female"`) projde načtením do
  konceptu a zápisem zpět beze změny obsahu;
- zapsaný soubor nového muzikanta načte `catalogRepository` a `buildDocument` z něj
  postaví řádky;
- Rust: zápis, odmítnutí nebezpečného id, nesouhlas id, neplatná sekce,
  `MUSICIAN_EXISTS` i pro shodu v jiné sekci.

Ruční průchod:

1. Založit Magdu Řehořovou (`vocs`, female, `vocal_wired`, `iem_stereo_wireless_own`,
   3 zásuvky). Vznikne `vocs/rehorova_magda.json`.
2. V projektu kapely, jejíž členkou není, ji přidat mezi lead vokály; PDF má její
   řádek vstupu, monitor a štítek napájení.
3. Založit bubeníka se změněnou sadou; v projektu sedí „Edit kit" na uložené hodnoty.
4. Upravit existujícího muzikanta (změna monitoru); `ownerKey` u jeho vokálu a
   `contactRef` v souboru zůstaly.
5. Založit muzikanta se jménem existujícího: chyba, soubor nedotčen.

Baseline: `npm test`, `npm run lint` a `npx tsc --noEmit` mají známé předexistující
chyby. Plán je změří před první změnou a měří rozdíl. Poznámka z 24. 11. 2026:
dokumentovaná baseline jsou 2 padající testy, jiný agent ten den naměřil 3 (navíc
`pdf.test.ts > embeds the brand fonts, not a fallback`); neověřeno v hlavní session.

## Ponecháno na builderovi

- Názvy a rozdělení souborů v doméně, API a komponentách; název a argumenty Rust příkazu.
- Tvar konceptu formuláře (`MusicianDraft`) a kódy chyb.
- Ovládací prvek pro Instruments (seskupený multiselect, zaškrtávací seznam) a způsob,
  jak se alternativy se stejným `setupGroup` vylučují.
- Odlišení presetů se shodným popiskem.
- Podoba seznamu Musicians nad rámec R1 a umístění odkazu na Musicians na úvodní
  stránce Library.

## Tvrzení k ověření v plánu

Následující pochází z průzkumu subagentů a v hlavní session nebylo čteno:

- `LibraryBandFormPage.tsx` a `saveBandDraft` jako vzor (struktura, toasty, chování při
  odchodu).
- Že `ownerKey` a `ownerLabel` u položek `kind: "preset"` nečte ani Rust
  (`get_band_setup_data`); v `src/` to grep z 24. 11. 2026 potvrdil.
- `validateDrumDefinition` a `createDefaultDrumDefinition` v `src/domain/drums/`.
- Schopnost zpívat se v projektu odvozuje z presetu se schopností `vocal`
  (`resolveMusicianCapabilityDefaultInputs`, `supportsCapabilitySection`).
- Pořadí položek v `presets` nemá vliv na pořadí řádků v PDF.
