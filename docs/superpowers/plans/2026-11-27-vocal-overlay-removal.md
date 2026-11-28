# Odebrání z vokálních overlays na 01 LINEUP — implementační plán

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na `01 LINEUP` jde z BACK VOCS odebrat kohokoli a odebrání přežije uložení i otevření; kdo při uložení LEAD nebo BACK VOCS vypadne z lead i back a sedí na slotu `vocs`, opustí sestavu na `01` i `02` (R1, R9); když tím sestavu opustí kapelník nebo vlastník talkbacku, oba se přepočítají a talkback spadne na kapelníka (R7); nový zpívající člen sestavy se do BACK VOCS dostane sám. Tvar uloženého JSON projektu se nemění.

**Architecture:** Varianta B ze specu. Uložené `overlays.backVocals` je zdroj pravdy. Čistá doménová funkce `deriveVocalOverlaysFromLineup` (`src/domain/project/`) dostane volitelný předchozí stav (`previous`: sestava a lead před změnou) a připojuje do back jen nováčky sestavy a vyřazené lead, kteří v sestavě zůstali (R4, R2). Render a otevření projektu ji volají se `previous` rovným současnému stavu, takže jen protnou uložený výběr se sestavou a odečtou lead (R5). Nová čistá funkce `removeDroppedVocalistsFromLineup` v `packages/desktop/src/app/domain/roles/` odebírá ze slotů `vocs` toho, kdo byl v lead nebo back a v novém výběru není (R1 a R9 jedním pravidlem, Ruling 11). Volá ji uložení LEAD i BACK na `01` a `applyVocalOverlaySelection` na `02` (R8). Render ani otevření projektu sloty `vocs` nečistí. Hned za ní obě obrazovky volají druhou čistou funkci `reassignLeaderAndTalkbackAfterVocalRemoval` (tamtéž, Rulings 13–17): když tímto uložením opustil sestavu kapelník, nahradí ho `resolveBandLeaderId` (kapelní kapelník, kontakt, první člen), a výslovně přiřazený talkback, jehož vlastník sestavu opustil, spadne na kapelníka (R7). `02` proto nově nese `bandLeaderId` ve snapshotu a zapisuje ho do payloadu.

**Tech Stack:** TypeScript (ESM, strict), React + Vite, Vitest (`environment: "node"`, bez jsdom), Biome, Tauri (Rust se nemění).

**Spec:** `docs/superpowers/specs/2026-11-27-vocal-overlay-removal-design.md` je **závazný**: sekce „Rozhodnutí uživatele" včetně „Dodatku po přečtení plánu" (rozhodnutí 4–7), pravidla R1–R9 (včetně těch označených *(návrh)*), „Mimo rozsah" a „Čemu se vyhnout". Plán z něj argumentuje. Co spec nerozhoduje, rozhoduje sekce *Rulings*. Kde čtení kódu nebo dat spec zpochybnilo, je to v sekci *Rozpory se specem* a **pravidlo specu se tím nemění**.

---

## Rozhodnutí k plánu (rozhodnuto 27. 11. 2026)

Všechny otázky z první verze plánu uživatel rozhodl. Závazné znění je ve specu, sekce „Dodatek po přečtení plánu (27. 11. 2026)".

1. **Task 1 Step 2 (přesun necommitnuté změny na větev opravy): potvrzeno** (spec, rozhodnutí 4). Provede se při exekuci, ne dřív; ukázání příkazů ve Step 2 zůstává jako poslední kontrola před zápisem.
2. **Spec a plán se commitnou na větev opravy** samostatným commitem po posledním tasku, bez `docs/superpowers/specs/index.md` (spec, rozhodnutí 5; Ruling 9, Task 6).
3. **Odebrání z BACK VOCS vyřadí vokalistku i ze slotu `vocs`** (spec, rozhodnutí 6, pravidlo R9; Ruling 11, Tasky 4 a 5).
4. **Změna chování u lead na nástrojovém slotu, který odejde ze sestavy, je schválená** (spec, rozhodnutí 7; *Rozpory*, bod 1).
5. **Kapelník a talkback odebrané vokalistky se přepočítají na `01` i `02` jednou sdílenou funkcí; talkback spadne na kapelníka i při výslovném výběru** (spec, rozhodnutí 8, přepsané R7; Rulings 13–17, Task 4 Steps 8–13, Task 5 Steps 4–5). Odebrání slotu v editoru přiřazení na `01` se nemění (*Mimo rozsah*).

Otevřená otázka nezůstává. *Rozpory*, bod 5 je informativní (projekt bez klíče `overlays.talkback`, Ruling 16): plán ho řeší Rulingem a nic na něm nečeká.

---

## Global Constraints

Platí pro **každý** task. Neopakují se v tělech tasků, ale jejich požadavky je implicitně obsahují.

### Větev a pracovní strom

- Oprava se dělá na větvi **`fix/vocal-overlay-removal`** založené z **`main` @ `2d7488a`** (Task 1). Na `feat/musician-editor` se **nic** necommituje.
- Všechny cesty, symboly a čísla řádků v plánu jsou ověřené proti `main` @ `2d7488a`. Soubory, kterých se plán dotýká, se mezi `main` a `feat/musician-editor` neliší (`git diff --name-only main...HEAD` je neobsahuje), s výjimkou necommitnuté změny popsané v Tasku 1. Čísla řádků v `deriveVocalOverlaysFromLineup.ts` a v jeho testu odpovídají stavu **po** přenesení necommitnuté změny (Task 1 Step 2).
- V pracovním stromu jsou nesouvisející necommitnuté soubory, které se **nikdy nestageují ani needitují**: `docs/superpowers/specs/index.md`, `docs/superpowers/specs/2026-11-24-musician-editor-design.md`, `docs/superpowers/plans/2026-11-24-musician-editor.md`. `docs/superpowers/specs/2026-11-27-vocal-overlay-removal-design.md` a tento plán se nestageují v Tascích 1–5; commitují se až v Tasku 6 (Ruling 9).
- Každý commit přidává **jen soubory vyjmenované v kroku Commit** (`git add <soubory>`). Nikdy `git add -A`, `git add .` ani `git commit -a`.

### Vrstvy (z `CLAUDE.md`, nesmí se překročit)

- `src/domain/` — čistá logika, žádné I/O, žádné vedlejší efekty. Sem patří pravidlo R4/R2 (`deriveVocalOverlaysFromLineup`).
- `packages/desktop/src/app/domain/**` — čisté funkce desktopu nad desktopovými typy (`LineupMap` z `packages/desktop/src/projectRules.ts`), bez Reactu a bez `services/`. Sem patří R1 a R9 (`removeDroppedVocalistsFromLineup`, sourozenec `ensureMusiciansInLineup`, Rulings 2 a 11) a R7 (`reassignLeaderAndTalkbackAfterVocalRemoval`, Ruling 13). Odtud se neimportuje nic z `app/pages/**` (proto `CANONICAL_LINEUP_ROLE_ORDER`, ne `ROLE_ORDER` stránky).
- `packages/desktop/src/app/pages/**` — jen napojení stavu stránky na čisté funkce. Žádné nové pravidlo nevzniká v komponentě.
- Rust (`packages/desktop/src-tauri/`), PDF pipeline, CLI, editor kapely (`packages/desktop/src/app/domain/band/**`) a tvar souboru projektu se **nemění** (spec „Mimo rozsah").
- Žádný zápis `presetOverride` na vokální slot (spec „Čemu se vyhnout", `inputsOverlayEditor.ts:169-175`). Žádný druhý seznam vedle `backVocals`.

### Importy

- V `src/domain/**` produkční kód importuje s příponou `.js` (vzor `src/domain/project/resolveMusicianHasVocalCapability.ts:1-2`), test smí s `.js` (vzor `src/domain/project/deriveVocalOverlaysFromLineup.test.ts:2`).
- Desktop importuje doménu **bez přípony**. Z `packages/desktop/src/app/domain/roles/` je to `../../../../../../src/domain/...` (6×, vzor `applyDerivedVocalOverlays.ts:1-6`), z `packages/desktop/src/app/pages/` je to `../../../../../src/domain/...` (5×, vzor `ProjectSetupPage.tsx:3-17`).
- `LineupMap`, `LineupSlotValue`, `normalizeLineupSlots` z `../../../projectRules` (z `app/domain/roles/`, vzor `ensureMusiciansInLineup.ts:2-6`).
- `packages/desktop/tsconfig.json` má `lib: ["ES2020", …]`, `noUnusedLocals`, `noUnusedParameters`. Nepoužívej `Array.prototype.at`, `Object.hasOwn`, `String.prototype.replaceAll`, `Array.prototype.findLast`.
- Bez `as` v produkčním kódu. V testech jen tam, kde to existující helper v souboru už dělá (`as never` v `resolveDerivedBackVocalsForLineupMap.test.ts:50-51`).

### Testy

- Vitest, jeden `vitest.config.ts` v kořeni (`environment: "node"`), pouští i testy v `packages/desktop/`. jsdom se nezavádí. `ProjectSetupPage.tsx` nemá unit testy; jeho napojení ověřuje desktop `tsc`, plná sada a sekce *Ruční ověření*.
- Testovací data: muzikanti a zpěváci podle existujících fixtur v dotčených souborech (`SINGERS` v `deriveVocalOverlaysFromLineup.test.ts:5-16`, `SINGER_IDS`/`NON_SINGER_IDS` v `applyDerivedVocalOverlays.test.ts:32-39`, `MUSICIAN_PRESETS`/`USER_LINEUP` v `resolveDerivedBackVocalsForLineupMap.test.ts:24-42`, `voc-1..3`/`bass-1` v `inputsOverlayEditor.test.ts:34-58`). Nové id nevymýšlej.
- Testy se píší **před** změnou logiky a musí nejdřív selhat (každý task to má jako krok).
- **Každý task končí plným `npm test`**, ne jedním souborem.

### Baseline — měř deltu, nikdy úspěch podle absolutní nuly

Baseline se **měří v Tasku 1 Step 4** na nové větvi (`main` @ `2d7488a` + přenesená necommitnutá změna) a zapíše se do reportu Tasku 1. Úspěch každého dalšího tasku je **rozdíl proti ní**.

Očekávané hodnoty (tentýž stav změřil plán editoru muzikanta 2026-11-24, `docs/superpowers/plans/2026-11-24-musician-editor.md:78-105`; pokud Task 1 naměří jiné, platí naměřené a rozdíl patří do reportu):

| Kontrola | Očekávaná baseline |
|---|---|
| `npm test` | 191 souborů, 1550 testů: **1547 zelených, 3 padající** |
| `npx tsc --noEmit` (root) | **0 chyb** |
| `cd packages/desktop && npx tsc --noEmit` | **14 chyb v 7 souborech** |
| `npm run lint` | tisíce chyb, skoro všechny CRLF. **Agregát nepoužívat jako signál**, měřit po souborech (recept níže) |

Tři trvale padající testy (předexistující, **neopravovat**):

1. `src/infra/fs/assetsPaths.test.ts` > „resolves canonical drums setup blueprint path" (oddělovač cest na Windows).
2. `src/infra/fs/repoAssets.test.ts` > „loads notes template from AppData even when data root has no notes assets".
3. `src/infra/pdf/pdf.test.ts` > „embeds the brand fonts, not a fallback".

Desktop tsc baseline, dvě položky v souborech tohoto plánu (porovnávej **soubor + kód chyby**, ne řádek):

```
src/app/domain/roles/applyDerivedVocalOverlays.test.ts   2× TS2352 (řádky 9 a 18, konstanty VOCAL_PRESET a BASS_PRESET)
src/app/pages/ProjectSetupPage.tsx                       1× TS2322 (řádek 474, `presetCatalog: data.presetCatalog`)
```

Obě zůstávají. TS2322 se v Tasku 5 posune spolu s přesunutým voláním (Ruling 7). Nové kódy chyb v těchto souborech jsou regrese.

`packages/desktop/src/app/pages/ProjectInputsPage.tsx` a `ProjectInputsPage.test.tsx` (Task 4, R7) v baseline seznamu nejsou (seznam: `docs/superpowers/plans/2026-11-24-musician-editor.md:97-105`). **Každá desktop tsc chyba v nich je regrese**, typicky TS2741 (`Property 'bandLeaderId' is missing`) u literálu snapshotu, který Task 4 Step 9 nebo 12 vynechal.

**Očekávané počty po taskech** (kumulativně proti baseline; rozhoduje delta):

| Po tasku | Testové soubory | Zelené testy | Padající |
|---|---|---|---|
| 1 (BASE) | 191 | 1547 | 3 |
| 2 | 191 | +11 → 1558 | 3 |
| 3 | 191 | +5 → 1563 | 3 |
| 4 | 193 (+2) | +27 → 1590 | 3 |
| 5 | 193 | 1590 | 3 |
| 6 | 193 | 1590 | 3 |

**Lint po souborech** (`npm run lint` je pro deltu nepoužitelný: `core.autocrlf=true`, Biome čeká LF). Pro **upravený** soubor porovnej LF kopii HEAD proti `main`:

```bash
# $SCRATCH = scratchpad session. biome.json MUSÍ ležet v kořeni scratch stromu.
S="$SCRATCH/lintcheck"; F=<cesta k souboru>
mkdir -p "$S/head/$(dirname $F)" "$S/base/$(dirname $F)"
cp biome.json "$S/head/"; cp biome.json "$S/base/"
tr -d '\r' < "$F" > "$S/head/$F"
git show main:"$F" | tr -d '\r' > "$S/base/$F"
npx biome check "$S/head/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
npx biome check "$S/base/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
```

Delta = nálezy na HEAD, které na `main` nejsou. **Nový soubor**: `npx biome check --write <soubor>` (jen bezpečné opravy), pak `npx biome check <soubor>` bez chyb; hlásí-li CRLF/format, normalizuj `tr -d '\r'` a pusť `--write` znovu. Nikdy `npm run format` ani `biome format --write .` nad celým repem.

Nesouvisející předexistující selhání (testy, tsc, lint) se **neopravují**. Narazíš-li na ně, napiš je do reportu tasku a zeptej se, jestli je má člověk chtít opravit.

### Rozhraní a texty

- Plán nepřidává ani nemění žádný text v UI.
- Komentáře v kódu česky, ve stylu okolních (`Co?` / `Proč?`), bez převyprávění kódu.
- Funkce do ~40 řádků (CLAUDE.md).

### Commit

- **Jednořádková zpráva bez těla a patičky** (hook obojí odmítne). Formát `<typ>(<scope>): <co>`, anglicky, malé písmeno na začátku, bez tečky. Scope `vocals`.
- Commity se dělají, **jen když člověk spuštění plánu výslovně schválil**.

### Měř, nepředpokládej

Než se opřeš o číslo řádku, ověř ho; předchozí task mohl soubor posunout. Rozhoduje symbol, ne řádek. Nic pod `%APPDATA%/StagePilot/` tasky nemění; data se čtou skriptem uloženým do souboru v `$SCRATCH` a při procházení souborů se používá `continue`, ne `return`.

---

## Review Focus

Třináct vstupů, které spec implikuje, ale výslovně je nejmenuje. Body 1–6 jsou seřazené podle pravděpodobnosti, že kousnou uživatele, body 7–13 patří k přepsanému R7 (spec, rozhodnutí 8). Každý má test v tasku, který vlastní kód, kromě bodu 13, který hlídá kontrola `grep` v Tasku 5 Step 5.

1. **Vyřazená lead sedí na slotu `vocs` i na nástrojovém slotu zároveň** (kód to připouští, Tvrzení 2). Očekávání: zmizí jen ze `vocs`, nástrojový slot zůstane, a když zpívá, připojí se do back (R2). → Task 4, test „removes a demoted lead only from the vocs slots when she also plays"; Task 2, test „appends a demoted lead who stays in the lineup and sings".
2. **Přesun mezi lead a back v témže uložení** (na `02` oba modály posílají celý výběr, `InputsOverlayActions.tsx:97-100`, `:120-123`). Očekávání: slot `vocs` zůstane oběma směry, jinak by overlay ukazoval na někoho mimo sestavu. → Task 4, testy „keeps a demoted lead who moves into back vocals in the same save" a „keeps a back vocalist who moves into the lead in the same save".
3. **Uložený `backVocals` obsahuje id mimo sestavu, lead nebo duplicitu** (ruční editace, starý projekt). Očekávání: otevření ukáže průnik se sestavou bez lead a bez duplicit v uloženém pořadí a projekt není dirty (baseline se staví toutéž funkcí). → Task 2, testy „only intersects when the previous state equals the current one" a „dedupes blank and duplicated stored back vocal ids"; Task 3, test „drops stored ids outside the lineup and the lead when a project is reopened".
4. **Sloty `vocs` uložené jako jeden objekt místo pole** (`LineupMap` připouští obojí, `normalizeLineupSlots` `projectRules.ts:294-300`). Očekávání: odebrání funguje stejně, výsledek je pole. → Task 4, test „handles a vocs role stored as a single slot".
5. **Zbývající sloty `vocs` nesou `presetOverride`.** Očekávání: odebrání jedné vokalistky nesmaže override ostatním. → Task 4, test „keeps the presetOverride of the remaining vocs slots".
6. **Ve `vocs` sedí někdo, kdo už před uložením nebyl v lead ani back** (stav starých projektů, který R1 a R9 nově nedovolí vzniknout). Očekávání: uložení libovolného výběru ho nechá v sestavě; R9 odebírá jen toho, kdo právě vypadl, a render ani otevření sloty `vocs` nečistí (spec R9, první odrážka). → Task 4, test „leaves a vocs member who was in neither selection untouched".
7. **Kapelnice a vlastnice talkbacku je vokalistka, která zároveň hraje** (sloty `keys` i `vocs`, Tvrzení 2). Odebrání z vokálů ji vyřadí jen ze `vocs`, v sestavě zůstává. Očekávání: kapelník i talkback se nemění (spec R7, třetí odrážka). → Task 4, test „keeps a leader and talkback owner who still plays an instrument".
8. **Kapelník i talkback jsou táž odebraná osoba** (scénář ručního ověření 7). Očekávání: kapelník se přepočítá a talkback zůstane `assigned` na něj. → Task 4, test „moves an explicitly assigned talkback onto the new leader".
9. **Sestavu opustí jen vlastník talkbacku, kapelník zůstává.** Očekávání: talkback spadne na stávajícího kapelníka, kapelník se nemění (Ruling 14). → Task 4, test „moves the talkback onto the leader who stays when only the talkback owner left".
10. **Talkback `none` a projekt bez klíče `talkback`.** Očekávání: `none` zůstane `none` (táž reference), projekt bez klíče zůstane bez klíče (Ruling 16), kapelník se přesto přepočítá. → Task 4, testy „keeps an explicit talkback none" a „leaves a project without a talkback key without one".
11. **Kapelní kapelník v sestavě není, nebo sestava zůstane prázdná.** Očekávání: pořadí `resolveBandLeaderId` (kapelní, kontakt, první člen v pořadí rolí); prázdná sestava dá `bandLeaderId` `""` (na `02` se zapíše `undefined`, Ruling 15) a talkback `none`. → Task 4, testy „falls back to the contact when the band's leader is not in the lineup", „falls back to the first lineup member without band defaults" a „leaves no leader and no talkback when the lineup ends up empty".
12. **Zastaralý `bandLeaderId` na `02`** (ukazuje mimo sestavu, ale tímto uložením nikdo takový sestavu neopustil). Očekávání: kapelník se nemění (R7 spouští jen vyřazení kapelníka); talkback opuštěného vlastníka se na zastaralého kapelníka nepřesune a je `none` (Ruling 14). → Task 4, test „keeps a stale leader this save did not drop and gives the talkback to nobody".
13. **Odebrání slotu v editoru přiřazení na `01` (`setRoleSlots`)** se nesmí chovat jinak než dnes, ačkoli má stejnou vadu talkbacku (*Mimo rozsah*). Očekávání: `setRoleSlots` předává `commitLineupWithVocals` současného kapelníka a vlastníka talkbacku beze změny (Ruling 17) a R7 funkci nevolá. → Task 5 Step 5, kontrola `grep -n "reassignLeaderAndTalkbackAfterVocalRemoval("`.

---

## Rulings

**Ruling 1: `previous` je volitelný parametr `deriveVocalOverlaysFromLineup`.** Chybí-li, každý způsobilý člen sestavy se počítá jako nový, tedy plná derivace jako dnes. Proč: tři volání plnou derivaci potřebují (předvyplnění v editoru kapely `bandFormModel.ts:167-176`, projekt bez klíče `backVocals` podle R5, a stávající testy). Editor kapely je mimo rozsah a díky tomu se ho oprava nedotkne. Cena, když je to špatně: volající, který `previous` zapomene předat, dostane tichou plnou derivaci. Proto Task 5 předává `previous` na všech cestách výslovně a jediné vědomé vynechání (R5 bez klíče) má komentář.

**Ruling 2: R1 a R9 žijí v `packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.ts`, ne v `src/domain/`.** Pracuje nad `LineupMap` z `packages/desktop/src/projectRules.ts` stejně jako jeho protějšek `ensureMusiciansInLineup.ts`, a oba volající (`ProjectSetupPage`, `inputsOverlayEditor`) jsou v desktopu. Cena, když je to špatně: kdyby R1 nebo R9 jednou potřebovalo CLI, přesun je jeden soubor.

**Ruling 3: „vypadlý vokalista" = byl v předchozím lead **nebo** back, není v novém lead **ani** v novém back.** Pro lead to je R1, pro back R9 (spec R9: „rozhoduje výsledný stav: mimo lead i mimo back"). Spec R1 říká „do back se nepřidá". Když ji ale uživatel v témže uložení vybere do back (na `02` modál posílá lead i back), slot musí zůstat, jinak by `overlays.backVocals` ukazoval mimo sestavu a `ensureMusiciansInLineup` by ji stejně hned vrátil. Totéž opačným směrem z back do lead. Cena, když je to špatně: žádná, výsledek je týž jako „odebrat a hned vrátit".

**Ruling 4: kandidát na R2 (připojení vyřazeného lead do back) se určuje v derivaci, ne v R1 funkci.** `deriveVocalOverlaysFromLineup` považuje za „nového" i toho, kdo byl v `previous.leadVocalIds`, už lead není a v sestavě je. Tím se R2 a R4 vyhodnotí jedním průchodem a jedním pořadím (připojení v pořadí sestavy za ponechaný výběr). Cena, když je to špatně: R2 by se uplatnilo i při změně sestavy, kdy lead zmizí jinak než přes modál. To se stát nemůže, protože lead mimo sestavu z derivace vypadne.

**Ruling 5: na `02` se R2 neuplatní.** Vyřazená lead na nástrojovém slotu na `02` v sestavě zůstane, ale do back se sama nepřidá. Spec R8: „02 jinak derivaci nepotřebuje". Dnes to na `02` funguje stejně a varianta B na `01` uložený back respektuje, takže se to při otevření `01` nezmění. Cena, když je to špatně: uživatel ji na `02` musí do back přidat ručně.

**Ruling 6: „Reset to defaults" derivaci nevolá.** Spec R6: reset dá přesně výběr kapely. Handler (`ProjectSetupPage.tsx:1353-1363`) se nemění; přesnost zajistí to, že render back vokály už nepřepočítává (Task 5). Volat derivaci s `previous` = současná sestava by do back připojilo zpěváky, kteří jsou v sestavě kapely a nebyli v sestavě projektu, a to R6 zakazuje.

**Ruling 7: baseline chyba TS2322 v `ProjectSetupPage.tsx:474` se neopravuje.** Task 5 přesouvá volání, ve kterém leží (`presetCatalog: data.presetCatalog`), ale ponechá výraz beze změny (pravidlo „neopravovat předexistující"). Nová volání v Tasku 5 berou `presetCatalog` z konstanty stránky (`ProjectSetupPage.tsx:178`), která chybu nemá. Cena: chyba zůstane, posune se o pár řádků. Opravu nabídni v reportu.

**Ruling 8: R4 se na `01` volá ze všech cest, které mění sestavu, kromě resetu (Ruling 6).** Výčet viz Tvrzení 1: `setRoleSlots` (editor přiřazení a mrtvý `updateSlot`), uložení LEAD a uložení BACK. U uložení BACK je výsledek stejný jako bez derivace (`ensureMusiciansInLineup` přidává jen lidi, kteří už v back jsou), ale volá se kvůli jednotnému pravidlu R4. Lead se po derivaci zapisuje z `derived.leadVocalIds`, takže lead, který odešel ze sestavy, z lead vypadne. Viz *Rozpory*, bod 1.

**Ruling 9: spec a plán jdou samostatným commitem v Tasku 6, po commitu Tasku 5.** Spec, rozhodnutí 5. Do commitů Tasků 2–5 nepatří, aby každý kódový commit nesl jen kód a jeho testy. `docs/superpowers/specs/index.md` se nestageuje nikdy, protože nese i řádek editoru muzikanta. Task 6 jde před *Ručním ověřením*. Cena, když je to špatně: oprava plánu z ručního průchodu půjde dalším jednořádkovým commitem.

**Ruling 10: necommitnutá změna jde do commitu Tasku 2.** Uživatel rozhodl, že se samostatně necommituje (spec, Rozhodnutí 3). Task 2 je první, který mění tutéž funkci, a jeho commit obsahuje všechny tři soubory změny, včetně testu `resolveDerivedBackVocalsForLineupMap.test.ts` (test `keeps the stored back vocal order when the project is reopened` stojí na téže změně).

**Ruling 11: R9 se zapisuje do téže funkce jako R1, zobecněné a přejmenované na `removeDroppedVocalistsFromLineup`, ne do sourozence.** Spec chce pro R9 „stejnou sdílenou funkci" jako R1 a obě pravidla jsou táž množinová operace: (předchozí lead ∪ předchozí back) − (nový lead ∪ nový back), odebráno jen ze slotů `vocs`. Sourozenec by zopakoval celé tělo (čtení `vocs`, trim, zachování reference) a `applyVocalOverlaySelection` by musel volat obě funkce za sebou, protože na `02` neví, který modál ukládal (oba posílají lead i back, `InputsOverlayActions.tsx:97-100`, `:120-123`). Funkce dostane jen jeden nový vstup, `previousBackIds`; přejmenování nic nestojí, protože Task 4 ještě neproběhl. Funkce se volá na obou uloženích na `01` i na `02` se stejnými vstupy. Na uložení LEAD na `01` se back mění jen tehdy, když `enforceVocalSelectionInvariant` vyřadí id mimo kandidáty (`vocalSelectionInvariant.ts:20-22`), a kandidátem je každý člen sestavy (`resolveVocalOverlayEditorModel.ts:86-88` bere kandidáty z `resolveLineupVocalCandidates`, který vyřadí jen `!isInProjectLineup && musician.group !== "vocs" && !hasVocalCapability`, `resolveLineupVocalCandidates.ts:77-83`), takže ze `vocs` tím nikdo nevypadne. Cena, když je to špatně: kdyby uživatel chtěl R9 jinak než R1 (třeba jen na `01`), rozdělí se jedna funkce na dvě a přibude parametr volání; testy obou pravidel jsou v souboru oddělené názvy.

**Ruling 12: na `01` se při uložení výběru nejdřív doplní, pak odebere, a teprve pak derivuje.** `nextLineup = removeDroppedVocalistsFromLineup({ lineup: ensureMusiciansInLineup(lineup, …, [...nový lead, ...nový back]), … })` a teprve ten jde do `commitLineupWithVocals` (Ruling 8). Odebranou v témže uložení nic nevrátí: `ensureMusiciansInLineup` přidává jen id z předaného seznamu (`ensureMusiciansInLineup.ts:38-40`), tedy z nového výběru, kde odebraná není; derivace připojuje jen id ze `lineupIds` nové sestavy (Task 2, pravidlo nováčka), a tam odebraná ze `vocs` už není; hrající člen odebraný z back v sestavě zůstal, ale byl v ní i předtím a nebyl lead, takže nováčkem není (R3, test Tasku 2 „never brings back a singer the user removed…"). Serializace sestavy (`ProjectSetupPage.tsx:672-677`) i návrh kanonického projektu (`:786-791`) volají `ensureMusiciansInLineup` jen se `selectedLeadVocalIds`/`selectedBackVocalIds`, takže ji nevrátí ani uložení projektu. Předchozí back je `selectedBackVocalIds` (`:663`), tedy přesně to, co modál BACK ukazoval jako výchozí výběr (`initialSelectedIds={selectedBackVocalIds}`, `:1424`). Cena, když je to špatně: opačné pořadí (odebrat, pak doplnit) dává týž výsledek, takže chyba v pořadí by se neprojevila; chyba v předchozím back (třeba surový uložený `backVocalIds` místo `selectedBackVocalIds`) by mohla odebrat někoho, kdo v modálu vůbec nebyl vidět.

**Ruling 13: R7 žije v samostatné čisté funkci `packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.ts`, vedle `removeDroppedVocalistsFromLineup`, a obě obrazovky ji volají hned za ní.** Signatura (závazná, Task 4 Interfaces):

```ts
export type TalkbackOverlay = NonNullable<
  NonNullable<NewProjectPayload["overlays"]>["talkback"]
>;

export type LeaderAndTalkback = {
  readonly bandLeaderId: string;
  readonly talkback: TalkbackOverlay | undefined;
};

export function reassignLeaderAndTalkbackAfterVocalRemoval(args: {
  previousLineup: LineupMap;
  nextLineup: LineupMap;
  bandLeaderId: string;
  talkback: TalkbackOverlay | undefined;
  setupData: Pick<BandSetupData, "bandLeader" | "defaultContactId"> | null;
}): LeaderAndTalkback;
```

Proč zvlášť a ne uvnitř `removeDroppedVocalistsFromLineup`: ta vrací `LineupMap` a jejích 12 testů je o slotech; přidat jí kapelníka, talkback a kapelní výchozí hodnoty by změnilo návratový typ obou volajících i všech 12 testů. „Opustil sestavu" se počítá rozdílem `previousLineup` a `nextLineup` přes všechny role (`getUniqueSelectedMusicians`, `packages/desktop/src/projectRules.ts:448`, `export function getUniqueSelectedMusicians(`), což je doslova spec R7 „po odebrání už nesedí na žádném slotu". Kdo dál hraje, v rozdílu není (Review Focus 7). Pořadí kapelníků nekopíruje: volá `resolveBandLeaderId` (`projectRules.ts:464`, `export function resolveBandLeaderId(args: {`; poslední záchrana `:485`, `return selectedMusicianIds[0] ?? "";`) se stejnými kapelními poli jako `01` (`ProjectSetupPage.tsx:216-217`, `bandLeaderId: data.bandLeader,` / `defaultContactId: data.defaultContactId,`). Pořadí rolí bere z `CANONICAL_LINEUP_ROLE_ORDER` (`packages/desktop/src/app/shell/lineupSerialize.ts:9`, `export const CANONICAL_LINEUP_ROLE_ORDER = ["drums", "bass", "guitar", "keys", "vocs"] as const;`), které má týž obsah jako `ROLE_ORDER` stránky `01` (`packages/desktop/src/app/pages/shared/setupConstants.ts:30`, `export const ROLE_ORDER = ["drums", "bass", "guitar", "keys", "vocs"];`); `app/domain/**` z `pages/` neimportuje. `getUniqueSelectedMusicians` chce `string[]`, takže se předává `[...CANONICAL_LINEUP_ROLE_ORDER]`. Talkback je v tvaru overlay (`overlays.talkback`), protože ten čte PDF a ten nese snapshot `02`; `01` si ho ze svého stavu převede (Ruling 17). Cena, když je to špatně: kdyby R7 jednou mělo platit i pro editor přiřazení, je to jedno volání navíc v `setRoleSlots`, funkce sama na zdroji odebrání nezávisí.

**Ruling 14: talkback se přepočítá jen v režimu `assigned`, zůstane `assigned` a spadne na kapelníka po tomto uložení.** Pravidlo (závazné):
- `left` = id v `previousLineup`, která v `nextLineup` nejsou.
- Kapelník: když je `bandLeaderId` (po `trim`) neprázdný a je v `left`, výsledek je `resolveBandLeaderId({ selectedMusicianIds: nextIds, bandLeaderId: setupData?.bandLeader, defaultContactId: setupData?.defaultContactId })` (bez `storedBandLeaderId`). Jinak `args.bandLeaderId` beze změny, i když ukazuje mimo sestavu (zastaralý kapelník na `02`, Review Focus 12): R7 spouští jen vyřazení kapelníka tímto uložením.
- Talkback: když je `args.talkback` `{ mode: "assigned" }` a jeho `ownerId` (po `trim`) je v `left`, výsledek je `{ mode: "assigned", ownerId: <kapelník po tomto uložení> }`, pokud ten kapelník v `nextIds` je, jinak `{ mode: "none", ownerId: null }` (prázdná sestava, zastaralý kapelník). Ve všech ostatních případech (`none`, `undefined`, vlastník dál v sestavě) se vrací **tatáž reference** `args.talkback`; na tom stojí napojení `02` (Ruling 15).
- „Nově určený kapelník" ze specu je kapelník po tomto uložení, tedy i ten nezměněný, když sestavu opustil jen vlastník talkbacku (Review Focus 9).

Proč zůstává `assigned`: spec R7 to říká výslovně a doména by s klíčem odebraným nebo s `none` nepřešla na kapelníka. Výslovný klíč blokuje kapelní výchozí (`src/domain/pipeline/resolveEffectiveProjectState.ts:164`, `!talkback.hasExplicitTalkbackOverride &&`) a vlastník mimo sestavu dá žádný talkback (`src/domain/project/resolveProjectAudioAssignments.ts:124`, `if (!ownerId || !selected.has(ownerId)) {`). Cena, když je to špatně: kdo chtěl, aby talkback zmizel s vokalistkou, nastaví ho ručně na `none`, na `02` jedním klikem v modálu talkbacku.

**Ruling 15: `02` dostane kapelní kapelníka a kontakt ze stavu `setupData` a `bandLeaderId` nese jako povinné pole snapshotu.**
- Kapelní hodnoty: stránka už `setupData` drží (`packages/desktop/src/app/pages/ProjectInputsPage.tsx:372`, `const [setupData, setSetupData] = useState<BandSetupData | null>(null);`) a předá ho celý jako `setupData`; `applyVocalOverlays` (`:1288-1307`) ho přidá do závislostí `useCallback`. Když `setupData` ještě není, funkce spadne na prvního člena sestavy. Prakticky se to nestane: bez `setupData` model nemá žádné kandidáty (`packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts:132-141`, test „returns an empty model when the band setup has not loaded yet"), takže modál vokálů nemá co uložit.
- Snapshot: `InputsEditorSnapshot` (`:103-113`) dostane `bandLeaderId: string | undefined` ve stejném vzoru jako ostatní pole (`inputOrder: readonly string[] | undefined;`, `:104`), `snapshotFromProject` (`:151-158`) ho čte z `project.bandLeaderId`, `buildInputsSavePayload` (`:171-182`) ho zapisuje vedle `overlays: snapshot.overlays,` (`:180`). Prázdný kapelník se zapíše jako `undefined`, stejně jako na `01` (`packages/desktop/src/app/shell/canonicalProject.ts:142`, `bandLeaderId: args.bandLeaderId || undefined,`); doména pak vezme kapelníka kapely (`src/domain/pipeline/resolveDocumentContext.ts:29`, `: (band.bandLeaderId ?? band.bandLeader);`).
- Dirty stav a cesty snapshotu: `isInputsDirty` porovnává celý snapshot (`:135`, `return JSON.stringify(initial) !== JSON.stringify(current);`), takže změněný kapelník stránku označí jako neuloženou bez další úpravy; `discard` vrací celý počáteční snapshot (`:1382-1387`) a `saveSnapshot` posune baseline na uložený snapshot (`:1333`, `initialSnapshotRef.current = snapshot;`). Náhled dokumentu staví z `buildInputsSavePayload(snapshot, project)` (`:543`), takže nový kapelník se v tabulce projeví hned. Reset (`:1352-1369`) skládá snapshot literálem a dostane `bandLeaderId: reset.bandLeaderId`; `resetInputsScreen` kapelníka nese ve `...rest` (`packages/desktop/src/app/domain/inputs/resetInputsScreen.ts:52`, `const { inputOrder, notes, lineup: rawLineup, ...rest } = payload;`).
- Proč povinné, ne volitelné: s `bandLeaderId?` by literál v resetu kapelníka tiše vynechal a `buildInputsSavePayload` by ho při uložení z projektu smazal. Povinné pole nechá desktop `tsc` najít každý literál: `EMPTY_INPUTS_SNAPSHOT` (`:116-121`), reset (`:1360-1365`) a tři literály v `ProjectInputsPage.test.tsx` (`:34-39`, `:128-133`, `:148-153`). Jiné literály typu `InputsEditorSnapshot` v `packages/desktop/src` nejsou (`grep "inputOrder: (undefined|\["` je najde jen tam, v `resetInputsScreen.test.ts`, `buildProjectInfoPayload.test.ts` a `types.test.ts`, kde podle okolí jde o literály `NewProjectPayload`; ty tři soubory jsem nečetl, neověřeno).
- Cena, když je to špatně: snapshot `02` má o pole víc; kdyby `02` jednou dostala editor kapelníka, pole už existuje.

**Ruling 16: projekt bez klíče `overlays.talkback` zůstane bez klíče.** Funkce talkback `undefined` vrací beze změny (Ruling 14), kapelníka přepočítá. Proč: talkback tam nikdo výslovně nevlastní a nejmenší chování konzistentní s R7 je nevytvářet výslovný výběr, který uživatel neudělal. `01` bez klíče ukazuje jako vlastníka talkbacku kapelníka (`ProjectSetupPage.tsx:589-591`, `const talkbackCurrentOwnerId = hasTalkbackOverride` / `? talkbackOwnerId` / `: bandLeaderId;`), takže v UI talkback na nového kapelníka „spadne" sám. Zapsat `assigned` by navíc natrvalo zablokovalo kapelní výchozí (`resolveEffectiveProjectState.ts:164`). Změřeno 2026-11-27 skriptem jen pro čtení nad `%APPDATA%/StagePilot/projects`: všech 6 projektů klíč `overlays.talkback` má (5× `assigned` na `krecmer_matej`, `BK_…_30-06-2026_Praha` `none`), takže dnes se to netýká žádného. Cena, když je to špatně: PDF projektu bez klíče bere vlastníka z kapely (`resolveDocumentContext.ts:34`, `bandDefaultTalkbackOwnerId: band.defaultTalkbackOwnerId,`); je-li jím odebraná vokalistka, PDF talkback řádek ztratí, stejně jako dnes při jakékoli změně sestavy. Viz *Rozpory*, bod 5. Změna na „zapsat `assigned` na kapelníka" je jedna větev funkce a jeden test.

**Ruling 17: na `01` dostane `commitLineupWithVocals` (Task 5) povinný čtvrtý parametr `people: { bandLeaderId: string; talkbackOwnerId: string }` a uložení LEAD i BACK jdou přes novou lokální funkci `commitVocalSelection`.**
- `setRoleSlots` předá současný stav `{ bandLeaderId, talkbackOwnerId }`, tedy přesně argumenty dnešního volání (`ProjectSetupPage.tsx:860`, `applyState(nextLineup, setupData, bandLeaderId, talkbackOwnerId);`). Editor přiřazení se tím nemění (Review Focus 13). Povinný, ne volitelný parametr, aby nové volání nemohlo R7 tiše vynechat.
- `commitVocalSelection(selection)` sestaví `nextLineup` výrazem z Rulingu 12 (dosud opsaným do obou handlerů, teď na jednom místě), převede talkback ze stavu `01` do tvaru overlay stejně jako `buildCanonicalProjectFromSetupState` (`canonicalProject.ts:123-133`: s příznakem a neprázdným vlastníkem `assigned`, s příznakem a prázdným `none`, bez příznaku `undefined`), zavolá R7 funkci a výsledek převede zpět: `assigned` → `ownerId`, jinak s příznakem `""`, bez příznaku dnešní `talkbackOwnerId`.
- Kapelník: `commitLineupWithVocals` předá `people.bandLeaderId` do `applyState` jako `storedLeader`. Je v nové sestavě, takže ho `resolveBandLeaderId` vrátí beze změny (`projectRules.ts:476-478`, `if (storedBandLeaderId && selectedMusicianIds.includes(storedBandLeaderId)) {`). Výsledek je pro vyřazeného kapelníka týž, jaký by `applyState` spočítalo samo, ale rozhoduje jedna funkce pro `01` i `02`.
- Talkback: `applyState` s příznakem drží předchozí hodnotu (`:248-250`, `hasTalkbackOverride ? prev : snapshot.talkbackOwnerId,`). Proto `commitLineupWithVocals` za `applyState` při `hasTalkbackOverride` zavolá `setTalkbackOwnerId(people.talkbackOwnerId)`. React frontu aktualizací téhož stavu zpracuje v pořadí volání, takže vyhraje tahle hodnota; pro `setRoleSlots` je to tatáž hodnota jako dnes. Bez příznaku se nevolá, talkback pak sleduje kapelníka přes `talkbackCurrentOwnerId` (`:589-591`).
- Ukládání: `buildCanonicalProjectFromSetupState` už `bandLeaderId` i `overlays.talkback` zapisuje (`canonicalProject.ts:123-133`, `:142`), takže `01` žádnou změnu payloadu nepotřebuje.
- Cena, když je to špatně: kdyby pořadí aktualizací neplatilo, talkback by na `01` zůstal na odebrané vokalistce. Odhalí to ruční ověření 7 (uložený `overlays.talkback.ownerId`).

---

## Ověření tvrzení specu (sekce „Tvrzení k ověření v plánu")

**Tvrzení 1 — úplný výčet cest na `01`, které mění sestavu.** Ověřeno. `setLineup` se volá jen na dvou místech: `ProjectSetupPage.tsx:246` (uvnitř `applyState`) a `:407` (init, otevření projektu). `applyState` volají `:860` (`setRoleSlots`), `:1355` (Reset to defaults), `:1395` (uložení LEAD) a `:1434` (uložení BACK). `setRoleSlots` volají `:888` (`updateSlot`) a `:1658` (Save v editoru přiřazení). `updateSlot` volá jen výběr muzikanta `:1730` ve větvi `else`, ale `setEditing` se volá jen s `role: "leader"` (`:1203-1205`) a `role: "talkback"` (`:1232-1234`), takže cesta přes `updateSlot` je dnes nedosažitelná. Plán ji pokryje stejně, protože vede přes `setRoleSlots`.

**Tvrzení 2 — může muzikant ze sekce `vocs` sedět na nástrojovém slotu?** Kód to dovoluje, dnešní data ne. Rust `get_band_setup_data` na `main` plní `members[role]` buď podle složky muzikanta (`lib.rs:1040-1122`, `members.insert(role.to_string(), role_members);` na `:1121`), nebo, má-li kapela pole `members`, podle `members[].roles`. Pak jeden muzikant padne do více seznamů (`lib.rs:1140-1148`, `for role in roles.iter().filter_map(|v| v.as_str()) {`). Měření (skript jen pro čtení nad `%APPDATA%/StagePilot/catalog/bands/`): všech 5 kapel (`big_night_band`, `blanicka_kapela`, `couple_of_sounds`, `party_leaders`, `test_band`) má `members=none`, takže dnes každý muzikant leží v jediném seznamu. R2 se tak v praxi týká instrumentalisty vybraného za lead. Kandidáti na lead zahrnují každého člena sestavy (`resolveVocalOverlayEditorModel.ts:103-106`, `candidate.isInProjectLineup || candidate.primaryGroup === "vocs",`). Review Focus 1 přesto testuje i kombinaci vocs + nástroj.

**Tvrzení 3 — nabízí modál BACK VOCS zpěváka z katalogu mimo sestavu?** Ano. `resolveLineupVocalCandidates.ts:77-83` vyřadí z katalogu jen `!isInProjectLineup && musician.group !== "vocs" && !hasVocalCapability`. Back kandidáti jsou `candidate.hasVocalCapability || candidate.isInProjectLineup` (`resolveVocalOverlayEditorModel.ts:131-133`). Katalog na `01` tvoří všichni muzikanti ze `setupData.members` (`ProjectSetupPage.tsx:533-550`). Vyřazená lead, která zpívá a je v `setupData.members`, je tedy back kandidát. Po výběru ji `ensureMusiciansInLineup` vrátí do role podle `musician.group` (`ensureMusiciansInLineup.ts:42-53`). Tou je její katalogová skupina, s dnešními daty `vocs` (viz *Rozpory*, bod 3).

**Tvrzení 4 — CLI čte projekt přes `normalizeProject`.** Ano. `src/cli/index.ts:1-2` importuje `exportPdf`, `exportPdfFromProjectFile` a `generateDocument`. Ty volají `normalizeProject`: `src/app/usecases/exportPdf.ts:94` (`const project = normalizeProject(repo.getProject(projectId) as ProjectJson);`), `:102` (`const project = normalizeProject(rawProject);`), `src/app/usecases/generateDocument.ts:11` (`const project = normalizeProject(repo.getProject(projectId));`). Oprava se CLI netýká.

**Tvrzení 5 — kolik projektů má uložené `backVocals` odlišné od dnešní derivace.** Změřeno 2026-11-27 skriptem jen pro čtení (`$SCRATCH/measure-backvocals.mts`, `npx tsx`, zpěvák = preset s `capabilities: ["vocal"]` přes `resolvePresetIdAlias`, derivace = pořadí `ROLE_ORDER` bez lead, jako na `main`). Výsledek: `TOTAL=6 withoutBackKey=0 setDiffers=3 orderOnlyDiffers=1`.

| Projekt | uloženo | dnešní derivace | dopad varianty B při otevření `01` |
|---|---|---|---|
| `BK_…_30-05-2026_Konopiste` | `[]` | `[krecmer_matej, zidek_jakub]` | `01` ukáže prázdné BACK (PDF už dnes tiskne prázdné) |
| `BK_…_30-06-2026_Praha` | `[krecmer_matej, cetel_tomas]` | `+ mludek_tomas` | `mludek_tomas` v BACK nebude |
| `BNB_…_22-08-2026_Zamek-Bon-Repos` | `[zidek_jakub, krecmer_matej]` | `[ernst_filip, krecmer_matej, cetel_tomas, zidek_jakub]` | `ernst_filip`, `cetel_tomas` v BACK nebudou |
| `COS_…_16-10-2026_Kd-Slavie-…` | `[zidek_jakub, krecmer_matej]` | totéž v jiném pořadí | jen pořadí; už dnes se drží díky necommitnuté změně |
| `COS_…_04-12-2026_…` a `COS_…_17-12-2026_Hradec` | = derivace | | beze změny |

Žádný projekt nemá chybějící klíč `backVocals`, takže jednorázová plná derivace podle R5 se dnes nespustí u žádného. U všech tří projektů s jinou množinou začne `01` po opravě ukazovat totéž, co už dnes tiskne PDF.

---

## Rozpory se specem

Pravidla specu plán **nemění**. Následující body vyšly z ověřování. Body 1 a 2 uživatel rozhodl 27. 11. 2026 (spec, dodatek), body 3, 4 a 5 jsou informativní.

1. **Potvrzeno jako schválená změna chování (spec, rozhodnutí 7).** **R4: „Odchod ze sestavy **dál** maže z lead i back."** Na `01` dnes odchod lead nemaže. Výstup `leadVocalIds` z derivace stránka nepoužívá (`ProjectSetupPage.tsx:639`, `const rawSelectedBackVocalIds = derivedVocalOverlays.backVocalIds;`). Model dostává surový lead (`:648`, `rawLeadIds: rawSelectedLeadVocalIds,`) a `serializedLineup` lead do sestavy vrací (`:674-677`, `ensureMusiciansInLineup(lineup, allBandMusiciansById, [ ...selectedLeadVocalIds,`). Lead odebraný z nástrojového slotu v editoru přiřazení se tedy při uložení vrátí. Plán se drží R4 (Ruling 8): lead se po změně sestavy zapisuje z derivace a odchozí lead z lead vypadne. Pro lead na nástrojovém slotu je to změna chování. Sloty `vocs` editor přiřazení na `01` nenabízí (`:988`), takže jinde se to neprojeví.
2. **Vyřešeno pravidlem R9 (spec, rozhodnutí 6; Ruling 11, Tasky 4 a 5).** Původní nález: v `COS_…_04-12-2026_…` sedí `krecmerova_eliska` na slotu `vocs`, není lead a je v uloženém back (`vocsSlots=["krecmerova_eliska","rehorova_magdalena"]`, `lead=["rehorova_magdalena"]`). Odebráním z BACK by bez R9 zůstala v `lineup.vocs`, `01` sloty `vocs` nezobrazuje (`:988`) a PDF by ji nevytisklo. S R9 při uložení BACK opustí `vocs` na `01` i `02`. Projekt, který už dnes má ve `vocs` někoho mimo lead i back, se sám nezmění (spec R9; Review Focus 6).
3. **R1: „`ensureMusiciansInLineup` ho vrátí do `vocs`".** Platí jen pro muzikanta, jehož katalogová skupina je `vocs`. Skupinou je první role ze `setupData.members`, ve které se objeví (`ProjectSetupPage.tsx:536-538`, `if (byId.has(member.id)) continue;`). U kapely s `members[].roles` přes víc rolí závisí na pořadí klíčů z Rust `HashMap`. S dnešními daty (Tvrzení 2) platí.
4. **Čísla řádků `lib.rs` ve specu sedí na `feat/musician-editor`, ne na `main`** (`read_project` je na `main` na `:1342`, ve specu `:1403`; `save_project` na `:1359`, ve specu `:1420`; `normalize_default_overlays` na `:117` souhlasí). Rust je mimo rozsah, zadání to nemění. Ostatní čísla řádků, o která se spec opírá (`ProjectSetupPage.tsx`, `inputsOverlayEditor.ts`, `inputsOverlayEditor.test.ts:196`, `uiDocumentContract.test.ts:646-686`, `resolveVocalOverlayEditorModel.ts:131-133`, `ChangeLeadVocsModal.tsx:74`, `projectRules.ts`), na `main` souhlasí. Souhlasí i čísla přepsaného R7 (`projectRules.ts:464-486`, `ProjectSetupPage.tsx:248-250`, `ProjectInputsPage.tsx:171-182`, `resolveProjectAudioAssignments.ts:123-131`, `buildPdfStageplan.ts:36`, `isBandLeader: musician.id === bandLeaderId,`): ověřeno 2026-11-27 čtením v pracovním stromu `feat/musician-editor` a `git diff --quiet main HEAD -- <ty soubory>` vrátil 0.
5. **Informativní: projekt bez klíče `overlays.talkback` (Ruling 16).** R7 mluví o vlastníkovi talkbacku. Projekt bez klíče žádného výslovného nemá: `01` ukazuje kapelníka (`ProjectSetupPage.tsx:589-591`), PDF bere kapelní `defaultTalkbackOwnerId` (`resolveDocumentContext.ts:34`, `resolveEffectiveProjectState.ts:163-169`). Ten rozpor UI a PDF je předexistující a R7 ho neřeší. Plán klíč nedoplňuje: když je kapelním výchozím vlastníkem talkbacku odebraná vokalistka, PDF takového projektu talkback řádek ztratí, stejně jako dnes po jakékoli změně sestavy. Dnes se to netýká žádného projektu (všech 6 klíč má, Ruling 16). Pokud to uživatel chce jinak („bez klíče zapsat `assigned` na nového kapelníka"), mění se jen Ruling 16, jedna větev funkce a test „leaves a project without a talkback key without one". Na rozhodnutí nic nečeká.

---

## Pořadí tasků a proč

Doména před svými volajícími a testy před logikou. Každý task nechá sadu na úrovni baseline:

- Task 2 rozšíří derivaci o volitelný `previous`. Bez něj se chová jako necommitnutá změna, takže žádný stávající volající ani test se nerozbije.
- Task 3 jen protáhne `previous` desktopovými obálkami (také volitelně). Stránka je ještě nevolá.
- Task 4 přidá R1 a R9 jednou funkcí, R7 druhou funkcí (Ruling 13) a obě napojí na `02`. R7 nedostal vlastní task: jeho funkce je druhý krok téhož uložení výběru, na `02` se napojuje do téhož `applyVocalOverlays` a bez napojení by `02` po R1/R9 rovnou zapisovala kapelníka mimo sestavu. Nový task mezi 4 a 5 by navíc přečísloval odkazy v celém plánu. Na Tascích 2–3 nezávisí, ale jde až po nich, aby Task 5 měl všechny stavební kameny hotové a otestované.
- Task 5 napojí `01`. Jako jediný mění chování obrazovky `01` a jako jediný nemá vlastní unit test (stránka žádný nemá). Ověřuje ho `tsc` a ruční průchod.
- Task 6 commitne spec a plán (Ruling 9). Kód ani testy nemění.

## Seznam tasků

1. Větev opravy z `main`, přenesení necommitnuté změny, baseline
2. `deriveVocalOverlaysFromLineup` s předchozím stavem (R4, R2, R3, R5 v doméně)
3. Desktopové obálky derivace předávají předchozí stav
4. Odebrání vypadlých vokalistů ze slotů `vocs`, přepočet kapelníka a talkbacku a napojení na `02` (R1, R9, R7, R8)
5. Napojení obrazovky `01` (R1–R7, R9)
6. Commit specu a plánu

---

## Tasky


### Task 1: Větev opravy z `main`, přenesení necommitnuté změny, baseline

Spec, Rozhodnutí 3; Ruling 10. **Mění stav větví a pracovního stromu. Step 2 se provede až po výslovném potvrzení člověkem.** Kód se nemění a nic se necommituje.

Proč takhle: čtyři necommitnuté soubory (`index.md` a tři soubory změny derivace) jsou na `main` i na `feat/musician-editor` stejné (`git diff --quiet main HEAD -- <ty soubory>` vrací 0, ověřeno při psaní plánu). Necommitnuté soubory, `??` soubory i stash proto přejdou na novou větev bez konfliktu a bez jediného commitu z `feat/musician-editor`. Stash na tři soubory změny navíc dává zálohu v gitu pro případ, že by se `git switch` zastavil.

**Files:** žádné změny v repozitáři.

**Interfaces:**
- Consumes: nic.
- Produces: větev `fix/vocal-overlay-removal` z `main` @ `2d7488a` a v pracovním stromu necommitnutá změna tří souborů: `src/domain/project/deriveVocalOverlaysFromLineup.ts`, `src/domain/project/deriveVocalOverlaysFromLineup.test.ts`, `packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts`. Dále naměřená baseline, kterou Tasky 2–5 berou jako BASE.

- [ ] **Step 1: Kontrola výchozího stavu (jen čtení)**

```bash
git status --short
git rev-parse --abbrev-ref HEAD
git rev-parse --short main
git stash list
git branch --list "fix/vocal-overlay-removal"
git diff --quiet main HEAD -- docs/superpowers/specs/index.md src/domain/project/deriveVocalOverlaysFromLineup.ts src/domain/project/deriveVocalOverlaysFromLineup.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts && echo same-on-main
```

Expected:
- `git status --short` ukazuje přesně ` M docs/superpowers/specs/index.md`, ` M packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts`, ` M src/domain/project/deriveVocalOverlaysFromLineup.test.ts`, ` M src/domain/project/deriveVocalOverlaysFromLineup.ts` a `??` u `docs/superpowers/plans/2026-11-24-musician-editor.md`, `docs/superpowers/plans/2026-11-27-vocal-overlay-removal.md`, `docs/superpowers/specs/2026-11-24-musician-editor-design.md`, `docs/superpowers/specs/2026-11-27-vocal-overlay-removal-design.md`.
- větev `feat/musician-editor`, `main` = `2d7488a`, prázdný `stash list`, větev `fix/vocal-overlay-removal` neexistuje, vypíše se `same-on-main`.

Když se cokoli liší (další změněný soubor, jiný `main`, existující větev, chybí `same-on-main`): **zastav se a nahlas to člověku.** Nic dalšího nedělej.

- [ ] **Step 2: Přenesení na novou větev (JEN PO POTVRZENÍ ČLOVĚKEM)**

Ukaž člověku tyto čtyři příkazy a počkej na „ano":

```bash
git stash push -m "vocal-overlay-removal: keep stored back vocal order" -- src/domain/project/deriveVocalOverlaysFromLineup.ts src/domain/project/deriveVocalOverlaysFromLineup.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts
git switch -c fix/vocal-overlay-removal main
git stash pop
git status --short
```

Expected:
- `git switch` projde bez chyby; `index.md` a `??` soubory se přenesou beze změny.
- `git stash pop` vypíše tři obnovené soubory a `Dropped refs/stash@{0}`.
- `git status --short` je stejný jako v Step 1.
- `git log --oneline -1` = `2d7488a merge: bring band editor and app hardening into main`.

Když `git switch` nebo `git stash pop` selže: **nic neřeš** (žádný `reset`, `checkout --`, `stash drop`). Změna je v `git stash list` jako `vocal-overlay-removal: …`. Nahlas výstup člověku.

- [ ] **Step 3: Kontrola, že se změna přenesla celá**

```bash
git diff --stat
git log --oneline main..HEAD
```

Expected: `git diff --stat` ukazuje 4 soubory: `docs/superpowers/specs/index.md` (1 +), `deriveVocalOverlaysFromLineup.ts` (27 řádků změn), `deriveVocalOverlaysFromLineup.test.ts` (29), `resolveDerivedBackVocalsForLineupMap.test.ts` (8 +). `git log main..HEAD` je prázdný.

- [ ] **Step 4: Změř baseline**

```bash
npm test 2>&1 | tail -n 15
npx tsc --noEmit; echo "root tsc exit $?"
cd packages/desktop && npx tsc --noEmit 2>&1 | grep -c "error TS"
cd packages/desktop && npx tsc --noEmit 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\)//' | cut -d: -f1,2 | sort | uniq -c
```

Expected (viz Global Constraints): `Test Files  3 failed | 188 passed (191)`, `Tests  3 failed | 1547 passed (1550)` a tři padající testy se jmény z Global Constraints; root tsc exit 0; desktop 14 chyb, mezi nimi `applyDerivedVocalOverlays.test.ts` 2× TS2352 a `ProjectSetupPage.tsx` 1× TS2322.

Naměřená čísla zapiš do reportu tasku. **Od teď platí ona jako BASE**, i kdyby se lišila od očekávaných; rozdíl proti očekávaným nahlas.

- [ ] **Step 5: Žádný commit**

Task 1 nic necommituje. Změna derivace jde do commitu Tasku 2 (Ruling 10).

---

### Task 2: `deriveVocalOverlaysFromLineup` s předchozím stavem

Spec R4, R2, R3, R5 (doménová část); Rulings 1, 4, 10. Pohltí necommitnutou změnu (zachování pořadí předchozího výběru) a dá derivaci volitelný stav **před** změnou.

**Files:**
- Modify: `src/domain/project/deriveVocalOverlaysFromLineup.ts` (celý soubor, 96 řádků po Tasku 1; komentář `:8-36`, funkce `:37-73`)
- Test: `src/domain/project/deriveVocalOverlaysFromLineup.test.ts` (přejmenování testu `:21`, nový `describe` na konec souboru)
- Commit navíc beze změny v tomto tasku: `packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts` (necommitnutý test z Tasku 1, Ruling 10)

**Interfaces:**
- Consumes: nic z jiných tasků.
- Produces (Task 3 a Task 5):

```ts
// src/domain/project/deriveVocalOverlaysFromLineup.ts
export type DerivedVocalOverlays = {            // beze změny
  readonly leadVocalIds: readonly string[];
  readonly backVocalIds: readonly string[];
  readonly didChange: boolean;
};

/** Sestava a lead vokalisté těsně před změnou, kterou derivace zpracovává. */
export type PreviousVocalLineup = {
  readonly lineupMusicianIds: readonly string[];
  readonly leadVocalIds: readonly string[];
};

export function deriveVocalOverlaysFromLineup(args: {
  lineupMusicianIds: readonly string[];
  leadVocalIds: readonly string[];
  backVocalIds?: readonly string[];
  /** Chybí = žádný stav před změnou (předvyplnění, projekt bez klíče `backVocals`). */
  previous?: PreviousVocalLineup;
  canSing: (musicianId: string) => boolean;
}): DerivedVocalOverlays;
```

Pravidlo (závazné, Ruling 4):
- `lineupIds` = `lineupMusicianIds` bez prázdných a duplicit (jako dnes).
- `leadVocalIds` = vstupní lead ∩ `lineupIds` (jako dnes).
- **ponechaný výběr** = `backVocalIds` (bez prázdných a duplicit, v uloženém pořadí), kdo je v `lineupIds` a není lead. **`canSing` se na ponechaný výběr nevolá** (R3: ručně vybraný nezpívající člen zůstává).
- **nováček** = id z `lineupIds`, které není v ponechaném výběru, není lead, `canSing(id)` je `true` a zároveň platí: `previous` chybí, **nebo** id není v `previous.lineupMusicianIds`, **nebo** id je v `previous.leadVocalIds` (R2: vyřazený lead, který zůstal v sestavě).
- `backVocalIds` = ponechaný výběr ++ nováčci v pořadí `lineupIds`.
- `didChange` beze změny: lead nebo back se liší od vstupu (po odstranění prázdných a duplicit).

- [ ] **Step 1: Přejmenuj test, který popisuje režim bez předchozího stavu**

V `src/domain/project/deriveVocalOverlaysFromLineup.test.ts:21` změň název `"puts every singing lineup member into back vocals"` na `"without a previous state, puts every singing lineup member into back vocals"`. Tělo testu se nemění. Ostatní stávající testy (`:42`, `:58`, `:68`, `:93`, `:105`, `:121`, `:143`, `:154`) zůstávají beze změny. Popisují režim bez `previous` a musí projít i po změně.

- [ ] **Step 2: Napiš padající testy**

Na konec souboru přidej druhý `describe` se stejným predikátem `canSing` (`:18`):

```ts
describe("deriveVocalOverlaysFromLineup with the state before the change", () => {
  it("appends a singer who joined the lineup after the kept selection", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["plasil_pavel", "krecmer_matej", "zidek_jakub", "krecmerova_eliska"],
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: ["krecmer_matej"],
      previous: {
        lineupMusicianIds: ["plasil_pavel", "krecmer_matej", "krecmerova_eliska"],
        leadVocalIds: ["krecmerova_eliska"],
      },
      canSing,
    });

    // plasil_pavel zpívá a v sestavě byl i předtím: uživatel ho z back odebral.
    expect(result.backVocalIds).toEqual(["krecmer_matej", "zidek_jakub"]);
    expect(result.didChange).toBe(true);
  });

  it("never brings back a singer the user removed while the lineup stayed the same", () => {
    const lineup = ["plasil_pavel", "krecmer_matej", "zidek_jakub"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["zidek_jakub"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
    expect(result.didChange).toBe(false);
  });

  it("drops a back vocalist who left the lineup", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["plasil_pavel", "zidek_jakub"],
      leadVocalIds: [],
      backVocalIds: ["krecmer_matej", "zidek_jakub"],
      previous: {
        lineupMusicianIds: ["plasil_pavel", "krecmer_matej", "zidek_jakub"],
        leadVocalIds: [],
      },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
    expect(result.didChange).toBe(true);
  });

  it("keeps a non-singing member the user picked by hand", () => {
    const lineup = ["pisa_karel", "krecmer_matej"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["pisa_karel"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["pisa_karel"]);
    expect(result.didChange).toBe(false);
  });

  it("does not append a non-singer who joined the lineup", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "pisa_karel"],
      leadVocalIds: [],
      backVocalIds: ["krecmer_matej"],
      previous: { lineupMusicianIds: ["krecmer_matej"], leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("appends a demoted lead who stays in the lineup and sings", () => {
    const lineup = ["krecmer_matej", "krecmerova_eliska"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: [],
      previous: { lineupMusicianIds: lineup, leadVocalIds: ["krecmer_matej"] },
      canSing,
    });

    expect(result.leadVocalIds).toEqual(["krecmerova_eliska"]);
    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("does not append a demoted lead who cannot sing", () => {
    const lineup = ["pisa_karel", "krecmerova_eliska"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmerova_eliska"],
      backVocalIds: [],
      previous: { lineupMusicianIds: lineup, leadVocalIds: ["pisa_karel"] },
      canSing,
    });

    expect(result.backVocalIds).toEqual([]);
  });

  it("does not append a joining singer who is a lead vocalist", () => {
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "mimrova_zuzana"],
      leadVocalIds: ["mimrova_zuzana"],
      backVocalIds: ["krecmer_matej"],
      previous: { lineupMusicianIds: ["krecmer_matej"], leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("leaves out a demoted lead who also left the lineup", () => {
    // Stav po R1: vyřazená lead ze slotu `vocs` už v sestavě není.
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: ["krecmer_matej", "mimrova_zuzana"],
      leadVocalIds: ["mimrova_zuzana"],
      backVocalIds: ["krecmer_matej"],
      previous: {
        lineupMusicianIds: ["krecmer_matej", "krecmerova_eliska"],
        leadVocalIds: ["krecmerova_eliska"],
      },
      canSing,
    });

    expect(result.leadVocalIds).toEqual(["mimrova_zuzana"]);
    expect(result.backVocalIds).toEqual(["krecmer_matej"]);
  });

  it("only intersects when the previous state equals the current one", () => {
    const lineup = ["plasil_pavel", "krecmer_matej", "zidek_jakub"];
    const previous = { lineupMusicianIds: lineup, leadVocalIds: ["krecmer_matej"] };
    const stale = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmer_matej"],
      backVocalIds: ["krecmer_matej", "cetel_tomas", "zidek_jakub", "plasil_pavel"],
      previous,
      canSing,
    });
    const clean = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: ["krecmer_matej"],
      backVocalIds: ["zidek_jakub", "plasil_pavel"],
      previous,
      canSing,
    });

    expect(stale.backVocalIds).toEqual(["zidek_jakub", "plasil_pavel"]);
    expect(stale.didChange).toBe(true);
    expect(clean.backVocalIds).toEqual(["zidek_jakub", "plasil_pavel"]);
    expect(clean.didChange).toBe(false);
  });

  it("dedupes blank and duplicated stored back vocal ids", () => {
    const lineup = ["krecmer_matej", "zidek_jakub"];
    const result = deriveVocalOverlaysFromLineup({
      lineupMusicianIds: lineup,
      leadVocalIds: [],
      backVocalIds: ["", "zidek_jakub", " ", "zidek_jakub"],
      previous: { lineupMusicianIds: lineup, leadVocalIds: [] },
      canSing,
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
  });
});
```

Formátování nech na Biome (Step 7).

- [ ] **Step 3: Spusť, musí selhat**

Run: `npx vitest run src/domain/project/deriveVocalOverlaysFromLineup.test.ts`
Expected: FAIL. Typově projde (vitest typy nekontroluje), ale bez `previous` derivace připojuje každého zpívajícího. Selže přesně 5 nových testů: „appends a singer who joined…" (vrátí i `plasil_pavel`), „never brings back…" (vrátí i `plasil_pavel`, `krecmer_matej`), „drops a back vocalist who left…" (vrátí i `plasil_pavel`), „keeps a non-singing member…" (dnešní derivace ponechaný výběr filtruje přes `canSing`) a „dedupes blank…" (vrátí i `krecmer_matej`). Zbylých 6 nových testů projde už dnes; jsou to pojistky R2, R5 a lead, které nová logika nesmí rozbít. Stávajících 9 testů projde.

- [ ] **Step 4: Implementuj `previous` v `src/domain/project/deriveVocalOverlaysFromLineup.ts`**

Exportuj `PreviousVocalLineup` a rozšiř `args` podle Interfaces. Tělo podle pravidla výše. Jediná netriviální část je predikát nováčka:

```ts
const previousLineupIdSet = new Set(dedupeNonBlank(args.previous?.lineupMusicianIds ?? []));
const previousLeadIdSet = new Set(dedupeNonBlank(args.previous?.leadVocalIds ?? []));
const isNewcomer = (musicianId: string): boolean =>
  !args.previous ||
  !previousLineupIdSet.has(musicianId) ||
  previousLeadIdSet.has(musicianId);
```

Ponechaný výběr filtruj jen přes `lineupIdSet` a `leadIdSet`; `canSing` patří jen do podmínky nováčka. Helpery `dedupeNonBlank` a `isSameOrder` (`:75-95`) zůstávají.

Přepiš doc komentář (`:8-36`). Musí říct:
- Co: odvození vokálních overlays po změně sestavy. Uložený back výběr je zdroj pravdy (spec varianta B); derivace ho jen protne se sestavou, odečte lead a připojí nováčky.
- Kdo je nováček (R4, R2) a že bez `previous` je nováčkem každý (předvyplnění kapely, projekt bez `backVocals`, Ruling 1).
- Proč se `canSing` na ponechaný výběr nevolá (R3: ručně vybraný nezpívající člen zůstává).
- Pořadí: ponechaný výběr v uloženém pořadí, nováčci za ním v pořadí `lineupMusicianIds`. Pořadí na PDF určuje `vocalOrderRank` v `buildDocument`. Tuhle větu ponech z dnešního komentáře.
- Idempotence: se `previous` rovným současnému stavu je výsledek průnik a druhé volání vrátí `didChange: false`. Na tom stojí otevření projektu bez dirty stavu.
- Odstavce „Čistá funkce" a „Invariant lead+back" (`:31-35`) ponech.
- Odstavec o dědění pozice (`:13-18`) zkrať na jednu větu: capability rozhoduje, kdo je zpěvák, předchůdce na slotu ne.

- [ ] **Step 5: Testy projdou**

Run: `npx vitest run src/domain/project/deriveVocalOverlaysFromLineup.test.ts`
Expected: PASS, 20 testů (9 stávajících + 11 nových).

- [ ] **Step 6: Plná sada a typy**

Run: `npm test` → zelených BASE + 11 (očekáváno 1558), padající jen 3 baseline, souborů 191.
Run: `npx tsc --noEmit` → 0 chyb (root).
Run: `cd packages/desktop && npx tsc --noEmit` → beze změny proti BASE (14). Desktop tsc kontroluje i `src/domain/project/*` přes importy.

Musí projít beze změny i nepřímí uživatelé derivace: `packages/desktop/src/app/domain/band/bandFormModel.test.ts`, `applyDerivedVocalOverlays.test.ts`, `resolveDerivedBackVocalsForLineupMap.test.ts`. Kdyby některý selhal, nepřepisuj ho. Je to regrese režimu bez `previous`, oprav implementaci.

- [ ] **Step 7: Lint po souborech**

Recept z Global Constraints pro `src/domain/project/deriveVocalOverlaysFromLineup.ts` a `src/domain/project/deriveVocalOverlaysFromLineup.test.ts`. Expected: na HEAD žádné nálezy, které nejsou na `main`.

- [ ] **Step 8: Commit**

```bash
git add src/domain/project/deriveVocalOverlaysFromLineup.ts src/domain/project/deriveVocalOverlaysFromLineup.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts
git commit -m "fix(vocals): keep the stored back vocal selection and append only lineup newcomers"
```

Po commitu `git status --short` ukazuje už jen ` M docs/superpowers/specs/index.md` a `??` soubory z Tasku 1.

---

### Task 3: Desktopové obálky derivace předávají předchozí stav

Spec R4, R5; Ruling 1. Obě obálky dostanou volitelný `previous` a beze změny ho předají doméně. Stránka je zatím nevolá, takže se chování aplikace nemění.

**Files:**
- Modify: `packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.ts` (komentář `:15-28`, funkce `:29-56`)
- Modify: `packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.ts` (komentář `:15-31`, funkce `:32-56`)
- Test: `packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.test.ts` (helper `apply` `:57-68`, nové testy na konec `describe`)
- Test: `packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts` (helper `derive` `:44-56`, nové testy na konec `describe`)

**Interfaces:**
- Consumes (Task 2): `type PreviousVocalLineup` a `deriveVocalOverlaysFromLineup({ …, previous?: PreviousVocalLineup, … })` z `src/domain/project/deriveVocalOverlaysFromLineup`.
- Produces (Task 5):

```ts
// packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.ts
export function applyDerivedVocalOverlays(args: {
  lineupMusicians: readonly Musician[];
  leadVocalIds: readonly string[];
  backVocalIds: readonly string[];
  presetCatalog: Record<string, PresetEntity | undefined>;
  previous?: PreviousVocalLineup;          // nové, předává se beze změny
}): DerivedVocalOverlayResult;             // typ beze změny

// packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.ts
export function resolveDerivedBackVocalsForLineupMap(args: {
  lineup: LineupMap;
  musicianPresetsById: Record<string, PresetItem[] | undefined> | undefined;
  presetCatalog: Record<string, PresetEntity | undefined>;
  leadVocalIds: readonly string[];
  backVocalIds: readonly string[];
  /** Sestava a lead před změnou; chybí = plná derivace (projekt bez klíče `backVocals`). */
  previous?: { readonly lineup: LineupMap; readonly leadVocalIds: readonly string[] };
}): DerivedVocalOverlayResult;
```

`resolveDerivedBackVocalsForLineupMap` převede `previous.lineup` na id stejně jako současnou sestavu: `getUniqueSelectedMusicians(previous.lineup, ROLE_ORDER)` (`:39`).

- [ ] **Step 1: Napiš padající testy pro `applyDerivedVocalOverlays`**

Helper `apply` (`:57-68`) rozšiř o volitelné `previous?: { lineupIds: string[]; leadVocalIds: string[] }`, které předá jako `previous: args.previous ? { lineupMusicianIds: args.previous.lineupIds, leadVocalIds: args.previous.leadVocalIds } : undefined`. Konstanty `VOCAL_PRESET`/`BASS_PRESET` (`:9-24`) **neměň**: nesou dvě baseline chyby TS2352 a jiný zápis by změnil baseline. Na konec `describe` přidej:

```ts
  it("keeps a singer the user removed out of back vocals while the lineup stays", () => {
    const lineupIds = ["plasil_pavel", "krecmer_matej", "zidek_jakub"];
    expect(
      apply({
        lineupIds,
        leadVocalIds: [],
        backVocalIds: ["zidek_jakub"],
        previous: { lineupIds, leadVocalIds: [] },
      }),
    ).toEqual({ leadVocalIds: [], backVocalIds: ["zidek_jakub"], didChange: false });
  });

  it("appends a singer who joined the lineup after the kept selection", () => {
    expect(
      apply({
        lineupIds: ["krecmer_matej", "zidek_jakub"],
        leadVocalIds: [],
        backVocalIds: ["krecmer_matej"],
        previous: { lineupIds: ["krecmer_matej"], leadVocalIds: [] },
      }).backVocalIds,
    ).toEqual(["krecmer_matej", "zidek_jakub"]);
  });
```

- [ ] **Step 2: Napiš padající testy pro `resolveDerivedBackVocalsForLineupMap`**

Helper `derive` (`:44-56`) rozšiř o volitelné `previous?: { lineup: Record<string, unknown>; leadVocalIds: string[] }`. Předej ho jako `previous: args.previous ? { lineup: args.previous.lineup as never, leadVocalIds: args.previous.leadVocalIds } : undefined`; `as never` je tentýž vzor jako u `lineup` na `:50`. Na konec `describe` přidej:

```ts
  it("keeps a stored selection that leaves out a singer when a project is reopened", () => {
    const result = derive({
      backVocalIds: ["zidek_jakub"],
      previous: { lineup: USER_LINEUP, leadVocalIds: ["krecmerova_eliska"] },
    });

    expect(result.backVocalIds).toEqual(["zidek_jakub"]);
    expect(result.didChange).toBe(false);
  });

  it("drops stored ids outside the lineup and the lead when a project is reopened", () => {
    const result = derive({
      backVocalIds: ["krecmerova_eliska", "skalicka_vit", "plasil_pavel"],
      previous: { lineup: USER_LINEUP, leadVocalIds: ["krecmerova_eliska"] },
    });

    expect(result.backVocalIds).toEqual(["plasil_pavel"]);
    expect(result.didChange).toBe(true);
  });

  it("appends a singer who joined the lineup", () => {
    const lineupBefore = {
      drums: USER_LINEUP.drums,
      bass: USER_LINEUP.bass,
      guitar: USER_LINEUP.guitar,
      vocs: USER_LINEUP.vocs,
    };
    const result = derive({
      backVocalIds: ["plasil_pavel"],
      previous: { lineup: lineupBefore, leadVocalIds: ["krecmerova_eliska"] },
    });

    // krecmer_matej zpívá a v sestavě byl i předtím, takže se nevrací.
    expect(result.backVocalIds).toEqual(["plasil_pavel", "zidek_jakub"]);
  });
```

`lineupBefore` je `USER_LINEUP` bez `keys` (`zidek_jakub`), zapsaný výčtem jako `reordered` na `:91-97`.

- [ ] **Step 3: Spusť, musí selhat**

Run: `npx vitest run packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts`
Expected: FAIL ve 4 testech: „keeps a singer the user removed…", „keeps a stored selection that leaves out a singer…", „drops stored ids outside…" a „appends a singer who joined the lineup" (`resolveDerived…`). Obálky `previous` zahodí a doména udělá plnou derivaci. Test „appends a singer who joined the lineup after the kept selection" (`applyDerived…`) projde už dnes. Stávající testy projdou.

- [ ] **Step 4: Implementuj předávání `previous`**

- `applyDerivedVocalOverlays.ts`: `import { type PreviousVocalLineup, deriveVocalOverlaysFromLineup } from "../../../../../../src/domain/project/deriveVocalOverlaysFromLineup";`. Do `args` přidej `previous?: PreviousVocalLineup` a předej `previous: args.previous` do `deriveVocalOverlaysFromLineup`. Komentář `:15-28` přepiš: obálku volá `ProjectSetupPage` při změně sestavy (s `previous` = stav před změnou) a v renderu (s `previous` = současný stav, jen průnik). Proč se `enforceVocalSelectionInvariant` nevolá (`:24-27`), ponech.
- `resolveDerivedBackVocalsForLineupMap.ts`: do `args` přidej `previous` podle Interfaces a předej `previous: args.previous ? { lineupMusicianIds: getUniqueSelectedMusicians(args.previous.lineup, ROLE_ORDER), leadVocalIds: args.previous.leadVocalIds } : undefined`. Komentář `:15-31` přepiš: funkce slouží init efektu (otevření projektu, R5) a handlerům změny sestavy, které mají `LineupMap`. `ROLE_ORDER` určuje pořadí připojených nováčků, uložený výběr si drží své pořadí. Věta o baseline dirty-trackingu zůstane, ale ne s odkazem na „staré pravidlo" (to po Tasku 5 neplatí).

- [ ] **Step 5: Testy projdou**

Run: `npx vitest run packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts`
Expected: PASS, 7 + 11 testů (applyDerived 5 + 2, resolveDerived 8 + 3).

- [ ] **Step 6: Plná sada a typy**

Run: `npm test` → zelených BASE + 16 (očekáváno 1563), padající jen 3 baseline, souborů 191.
Run: `npx tsc --noEmit` → 0 chyb.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 chyb, stejné soubory a kódy jako BASE. V `applyDerivedVocalOverlays.test.ts` dál přesně 2× TS2352.

- [ ] **Step 7: Lint po souborech**

Recept z Global Constraints pro všechny čtyři soubory tasku. Expected: žádné nové nálezy proti `main`.

- [ ] **Step 8: Commit**

```bash
git add packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.ts packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.test.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.ts packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts
git commit -m "fix(vocals): pass the lineup before a change through the desktop vocal derivation"
```

---

### Task 4: Odebrání vypadlých vokalistů ze slotů `vocs`, přepočet kapelníka a talkbacku a napojení na `02`

Spec R1, R9, R8, R7, Rozhodnutí 1, 6 a 8; Rulings 2, 3, 5, 11, 13–16. Dvě nové čisté funkce a jejich první volající na `02`: `removeDroppedVocalistsFromLineup` v `applyVocalOverlaySelection` (Steps 1–7) a `reassignLeaderAndTalkbackAfterVocalRemoval` v `applyVocalOverlays` stránky `ProjectInputsPage.tsx` (Steps 8–13). Záměrně se přepisuje pravidlo „Odebraný vokalista ze sestavy nemizí", jeho komentář a oba testy, které ho přibíjejí (spec, Rozhodnutí 1).

**Files:**
- Create: `packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.ts`
- Create: `packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.test.ts`
- Modify: `packages/desktop/src/app/domain/roles/inputsOverlayEditor.ts` (import `:18`, komentář `:165-182`, `applyVocalOverlaySelection` `:183-208`)
- Test: `packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts` (přepis testu `:196-213`, tři nové testy v `describe("applyVocalOverlaySelection")`)
- Test: `packages/desktop/src/app/domain/inputs/uiDocumentContract.test.ts` (komentář `:646-649`, očekávaná sestava v `:753-756`)
- Create: `packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.ts` (R7, Ruling 13)
- Create: `packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.test.ts`
- Modify: `packages/desktop/src/app/pages/ProjectInputsPage.tsx` (import `:64-69`, `InputsEditorSnapshot` `:103-113`, `EMPTY_INPUTS_SNAPSHOT` `:116-121`, `snapshotFromProject` `:151-158`, `buildInputsSavePayload` `:171-182`, `applyVocalOverlays` `:1288-1307`, `resetToDefaults` `:1352-1369`)
- Test: `packages/desktop/src/app/pages/ProjectInputsPage.test.tsx` (`empty` `:34-39`, literály `:128-133` a `:148-153`, nový test na konec `describe("buildInputsSavePayload")` `:114-163`)

**Interfaces:**
- Consumes: `type LineupMap`, `normalizeLineupSlots(value, maxSlots)` z `packages/desktop/src/projectRules.ts` (`:20`, `:294`).
- Consumes (R7): `getUniqueSelectedMusicians(lineup: LineupMap, roleOrder: string[]): string[]` (`projectRules.ts:448-462`), `resolveBandLeaderId({ selectedMusicianIds, storedBandLeaderId?, bandLeaderId?, defaultContactId? }): string` (`:464-486`), `CANONICAL_LINEUP_ROLE_ORDER` (`packages/desktop/src/app/shell/lineupSerialize.ts:9`), typy `BandSetupData` a `NewProjectPayload` (`packages/desktop/src/app/shell/types.ts:33`, `:55`).
- Produces (Task 5):

```ts
// packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.ts
/**
 * Vrátí sestavu bez slotů `vocs`, na kterých sedí vypadlý vokalista: id z
 * `previousLeadIds` nebo `previousBackIds`, které není v `nextLeadIds` ani
 * v `nextBackIds` (R1, R9, Ruling 3). Ostatní role se nemění (tentýž objekt).
 * Když se nic neodebere, vrátí `args.lineup` (tutéž referenci).
 */
export function removeDroppedVocalistsFromLineup(args: {
  lineup: LineupMap;
  previousLeadIds: readonly string[];
  previousBackIds: readonly string[];
  nextLeadIds: readonly string[];
  nextBackIds: readonly string[];
}): LineupMap;

// packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.ts
export type TalkbackOverlay = NonNullable<
  NonNullable<NewProjectPayload["overlays"]>["talkback"]
>;

export type LeaderAndTalkback = {
  readonly bandLeaderId: string;
  /** Tatáž reference jako `args.talkback`, když se talkback nemění (Ruling 14). */
  readonly talkback: TalkbackOverlay | undefined;
};

export function reassignLeaderAndTalkbackAfterVocalRemoval(args: {
  previousLineup: LineupMap;
  nextLineup: LineupMap;
  bandLeaderId: string;
  talkback: TalkbackOverlay | undefined;
  setupData: Pick<BandSetupData, "bandLeader" | "defaultContactId"> | null;
}): LeaderAndTalkback;

// packages/desktop/src/app/pages/ProjectInputsPage.tsx
export type InputsEditorSnapshot = {
  // … čtyři stávající pole beze změny …
  bandLeaderId: string | undefined;          // nové, Ruling 15
};
```

Pravidlo: vypadlí = (`previousLeadIds` ∪ `previousBackIds`) − (`nextLeadIds` ∪ `nextBackIds`). Id se porovnávají po `trim()`, prázdná id se ignorují. Sloty `vocs` se čtou přes `normalizeLineupSlots(args.lineup.vocs, Number.POSITIVE_INFINITY)`, stejně jako v `ensureMusiciansInLineup.ts:19-21`. Výsledek `vocs` je pole zbylých slotů se všemi jejich poli (`presetOverride`, `drumDefinition`). Když nezbude nikdo, je to `[]`. Vypadlý vokalista na jiném slotu se nemění (R2, R9: nástrojový slot zůstává). Kdo ve `vocs` sedí a nebyl v předchozím lead ani back, se nemění (R9: sloty `vocs` se nečistí plošně). Do back funkce nikoho nepřidává.

Pravidlo R7 (`reassignLeaderAndTalkbackAfterVocalRemoval`) je závazně v Rulingu 14: `nextIds`/`previousIds` = `getUniqueSelectedMusicians(lineup, [...CANONICAL_LINEUP_ROLE_ORDER])`, `left` = `previousIds` − `nextIds`; kapelník se přepočítá přes `resolveBandLeaderId` jen tehdy, když je v `left`; talkback `assigned`, jehož vlastník je v `left`, dostane kapelníka po tomto uložení (je-li v `nextIds`, jinak `none`); všechno ostatní se vrací beze změny, talkback jako tatáž reference.

- [ ] **Step 1: Napiš padající testy nové funkce**

`packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.test.ts` (id podle `inputsOverlayEditor.test.ts:34-58`):

```ts
import { describe, expect, it } from "vitest";
import type { LineupMap } from "../../../projectRules";
import { removeDroppedVocalistsFromLineup } from "./removeDroppedVocalistsFromLineup";

describe("removeDroppedVocalistsFromLineup", () => {
  it("removes a demoted lead from the vocs slots", () => {
    const lineup: LineupMap = {
      bass: { musicianId: "bass-1" },
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1", "voc-2"],
      previousBackIds: [],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("keeps a demoted lead who sits on an instrument slot", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["bass-1"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("removes a demoted lead only from the vocs slots when she also plays", () => {
    const lineup: LineupMap = {
      keys: [{ musicianId: "voc-1" }],
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: [],
      nextLeadIds: ["voc-2"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-2" }]);
    expect(next.keys).toBe(lineup.keys);
  });

  it("keeps a demoted lead who moves into back vocals in the same save", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1", "voc-2"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: ["voc-2"],
      }),
    ).toBe(lineup);
  });

  it("keeps the presetOverride of the remaining vocs slots", () => {
    const lineup: LineupMap = {
      vocs: [
        { musicianId: "voc-1", presetOverride: { inputs: { remove: ["voc_input"] } } },
        { musicianId: "voc-2" },
      ],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1", "voc-2"],
      previousBackIds: [],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([
      { musicianId: "voc-1", presetOverride: { inputs: { remove: ["voc_input"] } } },
    ]);
  });

  it("returns the same lineup when nobody dropped out", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: [" voc-1 ", ""],
        previousBackIds: ["voc-2"],
        nextLeadIds: ["voc-1"],
        nextBackIds: ["voc-2"],
      }),
    ).toBe(lineup);
  });

  it("leaves an empty vocs role when the only vocalist is demoted", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: [],
      nextLeadIds: [],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("handles a vocs role stored as a single slot", () => {
    const lineup: LineupMap = {
      vocs: { musicianId: "voc-1" },
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: [],
        nextLeadIds: [],
        nextBackIds: [],
      }).vocs,
    ).toEqual([]);
  });

  it("removes a vocalist dropped from back vocals from the vocs slots", () => {
    // R9: zrcadlo R1 pro BACK VOCS.
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };
    const next = removeDroppedVocalistsFromLineup({
      lineup,
      previousLeadIds: ["voc-1"],
      previousBackIds: ["voc-2"],
      nextLeadIds: ["voc-1"],
      nextBackIds: [],
    });

    expect(next.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.bass).toBe(lineup.bass);
  });

  it("keeps a back vocalist who moves into the lead in the same save", () => {
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: ["voc-2"],
        nextLeadIds: ["voc-1", "voc-2"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("keeps a playing member who is removed from back vocals", () => {
    const lineup: LineupMap = {
      bass: [{ musicianId: "bass-1" }],
      vocs: [{ musicianId: "voc-1" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: ["bass-1"],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });

  it("leaves a vocs member who was in neither selection untouched", () => {
    // R9: sloty `vocs` se nečistí plošně, jen o toho, kdo právě vypadl.
    const lineup: LineupMap = {
      vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
    };

    expect(
      removeDroppedVocalistsFromLineup({
        lineup,
        previousLeadIds: ["voc-1"],
        previousBackIds: [],
        nextLeadIds: ["voc-1"],
        nextBackIds: [],
      }),
    ).toBe(lineup);
  });
});
```

Kdyby desktop `tsc` odmítl některý literál jako `LineupMap` (`RichLineupMap`, `projectRules.ts:20`), uprav jen ten literál podle typu, ne typ. `uiDocumentContract.test.ts:650-653` potvrzuje, že `bass: { musicianId }` jako jeden objekt i `vocs` jako pole projdou do parametru `LineupMap`.

- [ ] **Step 2: Přepiš test, který přibíjí staré pravidlo na `02`, a přidej pojistky R2/Ruling 5 a R9**

V `packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts` nahraď test `"leaves the lineup slot in place when a vocalist is removed from the overlay"` (`:196-213`) i s jeho komentářem těmito čtyřmi testy (`LINEUP` `:55-58` = `bass-1` na `bass`, `voc-1`, `voc-2` na `vocs`; `musiciansById` `:146-151`):

```ts
  it("removes a demoted lead vocalist from the vocs slots", () => {
    // Spec R1/R8: slot `vocs` bez overlay je člen sestavy, kterého `01`
    // nezobrazí a PDF nevytiskne.
    const next = applyVocalOverlaySelection({
      lineup: LINEUP,
      overlays: { leadVocals: ["voc-1", "voc-2"], backVocals: [] },
      musiciansById,
      candidateIds: new Set(["voc-1", "voc-2"]),
      leadIds: ["voc-1"],
      backIds: [],
    });

    expect(next.lineup.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.lineup.bass).toBe(LINEUP.bass);
    expect(next.overlays.leadVocals).toEqual(["voc-1"]);
    expect(next.overlays.backVocals).toEqual([]);
  });

  it("keeps a demoted lead who plays an instrument and does not add him to back vocals", () => {
    const next = applyVocalOverlaySelection({
      lineup: LINEUP,
      overlays: { leadVocals: ["bass-1"], backVocals: [] },
      musiciansById,
      candidateIds: new Set(["bass-1", "voc-1", "voc-2"]),
      leadIds: ["voc-1"],
      backIds: [],
    });

    expect(next.lineup).toEqual(LINEUP);
    expect(next.overlays).toEqual({ leadVocals: ["voc-1"], backVocals: [] });
  });

  it("removes a vocalist dropped from back vocals from the vocs slots", () => {
    // Spec R9: zrcadlo R1 pro modál BACK VOCS.
    const next = applyVocalOverlaySelection({
      lineup: LINEUP,
      overlays: { leadVocals: ["voc-1"], backVocals: ["voc-2"] },
      musiciansById,
      candidateIds: new Set(["voc-1", "voc-2"]),
      leadIds: ["voc-1"],
      backIds: [],
    });

    expect(next.lineup.vocs).toEqual([{ musicianId: "voc-1" }]);
    expect(next.lineup.bass).toBe(LINEUP.bass);
    expect(next.overlays).toEqual({ leadVocals: ["voc-1"], backVocals: [] });
  });

  it("keeps a playing member in the lineup when he is removed from back vocals", () => {
    const next = applyVocalOverlaySelection({
      lineup: LINEUP,
      overlays: { leadVocals: ["voc-1"], backVocals: ["bass-1"] },
      musiciansById,
      candidateIds: new Set(["bass-1", "voc-1", "voc-2"]),
      leadIds: ["voc-1"],
      backIds: [],
    });

    expect(next.lineup).toEqual(LINEUP);
    expect(next.overlays).toEqual({ leadVocals: ["voc-1"], backVocals: [] });
  });
```

Ostatní testy v `describe("applyVocalOverlaySelection")` (`:153`, `:176`, `:215`, `:231`) mají předchozí `backVocals: []` nebo `overlays: undefined`, R9 se jich netýká a mění se jen v tom, co výslovně říká tento krok: nic.

- [ ] **Step 3: Uprav kontrakt UI ↔ dokument**

V `packages/desktop/src/app/domain/inputs/uiDocumentContract.test.ts`:
- Komentář nad `const lineup` (`:646-649`) přepiš: je to sestava **před** odebráním; `withOne` nese sestavu, kterou zapíše `02`, a v ní `voc-2` ze slotu `vocs` zmizí (spec R1, R8).
- V testu `"the overlay write leaves the lineup free of any channel patch"` změň očekávanou sestavu (`:753-756`) na:

```ts
    expect(applied.lineup).toEqual({
      bass: { musicianId: "bass-1" },
      vocs: [{ musicianId: "voc-1" }],
    });
```

Ostatní aserce v tomto `describe` (`:715-746`, `:757-761`, `:764-792`) se nemění a musí projít: řádek `voc_lead_2` zmizí, číslování se zavře a přeškrtnutý řádek nevznikne. Volání v `:669` má předchozí `backVocals: []`, R9 výsledek nemění.

- [ ] **Step 4: Spusť, musí selhat**

Run: `npx vitest run packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.test.ts packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts packages/desktop/src/app/domain/inputs/uiDocumentContract.test.ts`
Expected: FAIL. Nový soubor neprojde importem (`Failed to resolve import "./removeDroppedVocalistsFromLineup"`). V `inputsOverlayEditor.test.ts` selžou „removes a demoted lead vocalist from the vocs slots" a „removes a vocalist dropped from back vocals from the vocs slots" (`vocs` má dva sloty); „keeps a demoted lead who plays an instrument…" a „keeps a playing member in the lineup…" projdou už dnes. V `uiDocumentContract.test.ts` selže „the overlay write leaves the lineup free of any channel patch".

- [ ] **Step 5: Implementuj `removeDroppedVocalistsFromLineup`**

Nový soubor podle Interfaces a pravidla výše, importy `from "../../../projectRules"` (vzor `ensureMusiciansInLineup.ts:2-6`). Doc komentář (Co/Proč): R1 a R9 ze specu jedním pravidlem (Ruling 11); proč jen `vocs` (R2, R9: kdo hraje, zůstává); proč rozhoduje výsledný stav, tedy kdo se v témže uložení přesune mezi lead a back, slot si nechá (Ruling 3, spec R9); proč se nečistí ten, kdo nebyl v předchozím výběru (spec R9: jen událost uložení, žádný úklid starých projektů); že je to protějšek `ensureMusiciansInLineup` a volá ho `01` i `02`, aby obě obrazovky měly jedno pravidlo (spec, Rozhodnutí 1).

- [ ] **Step 6: Napoj na `applyVocalOverlaySelection`**

V `packages/desktop/src/app/domain/roles/inputsOverlayEditor.ts`:
- import `removeDroppedVocalistsFromLineup` z `./removeDroppedVocalistsFromLineup`;
- `lineup` ve výsledku (`:198-201`) = `removeDroppedVocalistsFromLineup({ lineup: ensureMusiciansInLineup(args.lineup, args.musiciansById, [...normalized.leadIds, ...normalized.backIds]), previousLeadIds: normalizeIds(args.overlays?.leadVocals), previousBackIds: normalizeIds(args.overlays?.backVocals), nextLeadIds: normalized.leadIds, nextBackIds: normalized.backIds })`. `normalizeIds` je v souboru na `:41-46`. Pořadí (nejdřív doplnit, pak odebrat) je jedno: `ensureMusiciansInLineup` přidává jen id z nového výběru a odebírají se jen id mimo něj;
- odstavec komentáře `:177-181` („Lineup se mění jen jedním směrem … uklidí `buildPdfMonitorRows`.") nahraď: sestava se mění dvěma směry. Vybraný muzikant mimo sestavu se doplní (důvod z dnešního komentáře ponech). Kdo z lead nebo back vypadl a v novém výběru není, opouští slot `vocs` (spec R1, R9, R8), protože jinak by `02` nechala slot `vocs`, který `01` nezobrazí a PDF nevytiskne. Na nástrojovém slotu zůstává a do back se tady nepřidává (Ruling 5). Odstavec o `presetOverride` (`:169-175`) ponech beze změny.

Signatura `applyVocalOverlaySelection` se nemění, takže `ProjectInputsPage.tsx:1288-1306` zůstává beze změny. Oba modály na `02` volají `onSaveVocals` s oběma seznamy (`InputsOverlayActions.tsx:97-100` a `:120-123`), takže R1 i R9 platí pro uložení z kteréhokoli z nich.

- [ ] **Step 7: Testy projdou**

Run: tentýž příkaz jako ve Step 4.
Expected: PASS. `removeDroppedVocalistsFromLineup.test.ts` 12 testů, `inputsOverlayEditor.test.ts` o 3 testy víc než na BASE (1 nahrazený + 3 nové).

- [ ] **Step 8: Napiš padající testy R7 funkce**

Spec R7, rozhodnutí 8; Rulings 13, 14, 16. `packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.test.ts` (id podle `inputsOverlayEditor.test.ts:34-58`; pořadí rolí `drums, bass, guitar, keys, vocs`, takže první člen sestavy je `bass-1`):

```ts
import { describe, expect, it } from "vitest";
import type { LineupMap } from "../../../projectRules";
import { reassignLeaderAndTalkbackAfterVocalRemoval } from "./reassignLeaderAndTalkbackAfterVocalRemoval";

/** `voc-2` sedí jen na slotu `vocs` a uložení výběru ji ze sestavy vyřadilo (R1, R9). */
const BEFORE: LineupMap = {
  bass: [{ musicianId: "bass-1" }],
  vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
};
const AFTER: LineupMap = {
  bass: [{ musicianId: "bass-1" }],
  vocs: [{ musicianId: "voc-1" }],
};
const BAND = { bandLeader: "bass-1", defaultContactId: "voc-1" };

describe("reassignLeaderAndTalkbackAfterVocalRemoval", () => {
  it("keeps the leader and the talkback when neither of them left the lineup", () => {
    const talkback = { mode: "assigned" as const, ownerId: "voc-1" };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-1",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("voc-1");
    expect(result.talkback).toBe(talkback);
  });

  it("hands the leader to the band's leader when the leader left", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
  });

  it("falls back to the contact when the band's leader is not in the lineup", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: { bandLeader: "voc-3", defaultContactId: "voc-1" },
    });

    expect(result.bandLeaderId).toBe("voc-1");
  });

  it("falls back to the first lineup member without band defaults", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: null,
    });

    expect(result.bandLeaderId).toBe("bass-1");
  });

  it("moves an explicitly assigned talkback onto the new leader", () => {
    // Spec R7: talkback spadne na kapelníka i při výslovném výběru a zůstane výslovný.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "bass-1",
      talkback: { mode: "assigned", ownerId: "bass-1" },
    });
  });

  it("moves the talkback onto the leader who stays when only the talkback owner left", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-1" },
    });
  });

  it("keeps a leader and talkback owner who still plays an instrument", () => {
    // Spec R7: kdo vypadl z vokálů, ale dál hraje, zůstává kapelníkem i vlastníkem.
    const talkback = { mode: "assigned" as const, ownerId: "voc-2" };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: {
        keys: [{ musicianId: "voc-2" }],
        vocs: [{ musicianId: "voc-1" }, { musicianId: "voc-2" }],
      },
      nextLineup: {
        keys: [{ musicianId: "voc-2" }],
        vocs: [{ musicianId: "voc-1" }],
      },
      bandLeaderId: "voc-2",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("voc-2");
    expect(result.talkback).toBe(talkback);
  });

  it("keeps an explicit talkback none", () => {
    const talkback = { mode: "none" as const, ownerId: null };
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
    expect(result.talkback).toBe(talkback);
  });

  it("leaves a project without a talkback key without one", () => {
    // Ruling 16: výslovný výběr, který uživatel neudělal, nevzniká.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-2",
      talkback: undefined,
      setupData: BAND,
    });

    expect(result.bandLeaderId).toBe("bass-1");
    expect(result.talkback).toBeUndefined();
  });

  it("leaves no leader and no talkback when the lineup ends up empty", () => {
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: { vocs: [{ musicianId: "voc-1" }] },
      nextLineup: { vocs: [] },
      bandLeaderId: "voc-1",
      talkback: { mode: "assigned", ownerId: "voc-1" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "",
      talkback: { mode: "none", ownerId: null },
    });
  });

  it("keeps a stale leader this save did not drop and gives the talkback to nobody", () => {
    // Ruling 14: R7 spouští jen vyřazení kapelníka; talkback mimo sestavu nepřesouvá.
    const result = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: BEFORE,
      nextLineup: AFTER,
      bandLeaderId: "voc-3",
      talkback: { mode: "assigned", ownerId: "voc-2" },
      setupData: BAND,
    });

    expect(result).toEqual({
      bandLeaderId: "voc-3",
      talkback: { mode: "none", ownerId: null },
    });
  });
});
```

Kdyby desktop `tsc` odmítl literál `talkback` v testu jako `TalkbackOverlay`, doplň `as const` jen u `mode`, jako v prvním testu; typ funkce neměň.

- [ ] **Step 9: Napiš padající test kapelníka v payloadu `02`**

Ruling 15. V `packages/desktop/src/app/pages/ProjectInputsPage.test.tsx`:
- do `const empty` (`:34-39`) a do obou literálů snapshotu v `describe("buildInputsSavePayload")` (`:128-133`, `:148-153`) přidej `bandLeaderId: undefined,` za `overlays`. Jinak desktop `tsc` po Step 12 nahlásí TS2741 (Global Constraints, Baseline);
- na konec `describe("buildInputsSavePayload")` přidej:

```ts
  it("takes the band leader from the snapshot, including a cleared one", () => {
    // Spec R7: `02` zapisuje kapelníka přepočteného po odebrání vokalistky.
    const withLeader = { ...project, bandLeaderId: "old" };
    const snapshot = {
      inputOrder: undefined,
      notes: undefined,
      lineup: {},
      overlays: undefined,
    };

    expect(
      buildInputsSavePayload({ ...snapshot, bandLeaderId: "new" }, withLeader)
        .bandLeaderId,
    ).toBe("new");
    expect(
      buildInputsSavePayload({ ...snapshot, bandLeaderId: undefined }, withLeader)
        .bandLeaderId,
    ).toBeUndefined();
  });
```

- [ ] **Step 10: Spusť, musí selhat**

Run: `npx vitest run packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.test.ts packages/desktop/src/app/pages/ProjectInputsPage.test.tsx`
Expected: FAIL. Nový soubor neprojde importem (`Failed to resolve import "./reassignLeaderAndTalkbackAfterVocalRemoval"`). V `ProjectInputsPage.test.tsx` selže jen „takes the band leader from the snapshot, including a cleared one" (dnes `buildInputsSavePayload` nechá `"old"` z projektu); ostatní testy souboru projdou, `bandLeaderId: undefined` v literálech vitest nevadí.

- [ ] **Step 11: Implementuj `reassignLeaderAndTalkbackAfterVocalRemoval`**

Nový soubor podle Interfaces a Rulingu 14. Importy: `type LineupMap`, `getUniqueSelectedMusicians`, `resolveBandLeaderId` z `"../../../projectRules"`; `CANONICAL_LINEUP_ROLE_ORDER` z `"../../shell/lineupSerialize"`; `type BandSetupData`, `type NewProjectPayload` z `"../../shell/types"` (vzor `inputsOverlayEditor.ts:7-17`). Bez `as`. Jádro:

```ts
  const roleOrder = [...CANONICAL_LINEUP_ROLE_ORDER];
  const nextIds = getUniqueSelectedMusicians(args.nextLineup, roleOrder);
  const nextIdSet = new Set(nextIds);
  const left = new Set(
    getUniqueSelectedMusicians(args.previousLineup, roleOrder).filter(
      (musicianId) => !nextIdSet.has(musicianId),
    ),
  );
  const currentLeaderId = args.bandLeaderId.trim();
  const bandLeaderId =
    currentLeaderId && left.has(currentLeaderId)
      ? resolveBandLeaderId({
          selectedMusicianIds: nextIds,
          bandLeaderId: args.setupData?.bandLeader,
          defaultContactId: args.setupData?.defaultContactId,
        })
      : args.bandLeaderId;
```

Talkback podle Rulingu 14 (`assigned` s vlastníkem v `left` → `assigned` na `bandLeaderId`, je-li v `nextIdSet`, jinak `{ mode: "none", ownerId: null }`; jinak `args.talkback` beze změny). Doc komentář (Co/Proč): spec R7 a rozhodnutí 8; proč se „opustil sestavu" počítá rozdílem sestav, ne rozdílem vokálů (kdo dál hraje, zůstává); proč talkback zůstává `assigned` (výslovný klíč blokuje kapelní výchozí, Ruling 14); proč projekt bez klíče klíč nedostane (Ruling 16); že ji volá uložení výběru vokálů na `01` i `02` hned za `removeDroppedVocalistsFromLineup` a že editor přiřazení na `01` ji záměrně nevolá (*Mimo rozsah*).

- [ ] **Step 12: Napoj R7 na `02` v `packages/desktop/src/app/pages/ProjectInputsPage.tsx`**

1. Import `{ reassignLeaderAndTalkbackAfterVocalRemoval } from "../domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval"` hned za blok importu z `"../domain/roles/inputsOverlayEditor"` (`:64-69`), pořadí podle `organizeImports`.
2. `InputsEditorSnapshot` (`:103-113`): za `overlays` přidej `bandLeaderId: string | undefined;` s komentářem: kapelník projektu; `02` ho needituje přímo, mění ho jen R7 při uložení výběru vokálů. Je ve snapshotu, aby ho nesl dirty stav, `discard` i payload (Ruling 15).
3. `EMPTY_INPUTS_SNAPSHOT` (`:116-121`): `bandLeaderId: undefined,`.
4. `snapshotFromProject` (`:151-158`): `bandLeaderId: project.bandLeaderId,`.
5. `buildInputsSavePayload` (`:171-182`): `bandLeaderId: snapshot.bandLeaderId,` za `overlays: snapshot.overlays,`. V komentáři nad funkcí (`:160-170`) nic neměň.
6. `applyVocalOverlays` (`:1288-1307`): volání `applyVocalOverlaySelection` zůstává beze změny; vracený snapshot (dnes `:1302`, `snapshot: { ...current.snapshot, ...applied },`) nahraď:

   ```ts
        const people = reassignLeaderAndTalkbackAfterVocalRemoval({
          previousLineup: current.snapshot.lineup,
          nextLineup: applied.lineup,
          bandLeaderId: current.snapshot.bandLeaderId ?? "",
          talkback: applied.overlays.talkback,
          setupData,
        });
        return {
          ...current,
          snapshot: {
            ...current.snapshot,
            lineup: applied.lineup,
            overlays:
              people.talkback === applied.overlays.talkback
                ? applied.overlays
                : { ...applied.overlays, talkback: people.talkback },
            bandLeaderId: people.bandLeaderId || undefined,
          },
        };
   ```

   Do závislostí `useCallback` (`:1306`) přidej `setupData`. Porovnání referencí je jen napojení: funkce talkback beze změny vrací jako tutéž referenci (Ruling 14, testy „keeps … toBe"), takže overlays bez klíče `talkback` klíč nedostanou. Do komentáře nad `applyVocalOverlays` (`:1277-1287`) přidej větu: odebrání vokalistky ze sestavy (R1, R9) může vyřadit kapelníka nebo vlastníka talkbacku, oba se přepočítají touž funkcí jako na `01` (spec R7).
7. `resetToDefaults` (`:1352-1369`): do literálu snapshotu (`:1360-1365`) přidej `bandLeaderId: reset.bandLeaderId,`.

Kontrola: `grep -n "bandLeaderId" packages/desktop/src/app/pages/ProjectInputsPage.tsx` najde typ, `EMPTY_INPUTS_SNAPSHOT`, `snapshotFromProject`, `buildInputsSavePayload`, dvě místa v `applyVocalOverlays` a reset. Nic jiného `bandLeaderId` na `02` nezapisuje.

- [ ] **Step 13: Testy projdou**

Run: `npx vitest run packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.test.ts packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts packages/desktop/src/app/domain/inputs/uiDocumentContract.test.ts packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.test.ts packages/desktop/src/app/pages/ProjectInputsPage.test.tsx`
Expected: PASS. `reassignLeaderAndTalkbackAfterVocalRemoval.test.ts` 11 testů, `ProjectInputsPage.test.tsx` o 1 test víc než na BASE, ostatní podle Step 7.

- [ ] **Step 14: Plná sada a typy**

Run: `npm test` → zelených BASE + 43 (očekáváno 1590), padající jen 3 baseline, souborů 193 (+2). Task 4 přidává 27 testů: 12 (`removeDroppedVocalistsFromLineup`) + 3 (`inputsOverlayEditor`, 1 nahrazený + 3 nové) + 11 (R7) + 1 (`buildInputsSavePayload`).
Run: `npx tsc --noEmit` → 0 chyb.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 chyb, stejné soubory a kódy jako BASE. Žádná chyba v `ProjectInputsPage.tsx`, `ProjectInputsPage.test.tsx` ani v obou nových souborech (Global Constraints, Baseline).

- [ ] **Step 15: Lint**

Nové soubory a jejich testy (`removeDroppedVocalistsFromLineup.*`, `reassignLeaderAndTalkbackAfterVocalRemoval.*`): `npx biome check --write <soubor>`, pak `npx biome check <soubor>` bez chyb. `inputsOverlayEditor.ts`, `inputsOverlayEditor.test.ts`, `uiDocumentContract.test.ts`, `ProjectInputsPage.tsx`, `ProjectInputsPage.test.tsx`: recept z Global Constraints, bez nových nálezů proti `main` (pozor na `useExhaustiveDependencies` u `applyVocalOverlays`).

- [ ] **Step 16: Commit**

```bash
git add packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.ts packages/desktop/src/app/domain/roles/removeDroppedVocalistsFromLineup.test.ts packages/desktop/src/app/domain/roles/inputsOverlayEditor.ts packages/desktop/src/app/domain/roles/inputsOverlayEditor.test.ts packages/desktop/src/app/domain/inputs/uiDocumentContract.test.ts packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.ts packages/desktop/src/app/domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval.test.ts packages/desktop/src/app/pages/ProjectInputsPage.tsx packages/desktop/src/app/pages/ProjectInputsPage.test.tsx
git commit -m "fix(vocals): drop removed vocalists from the vocs slots and hand over the band leader and talkback"
```

---

### Task 5: Napojení obrazovky `01`

Spec R1–R7 a R9 na `01`; Rulings 6, 7, 8, 11, 12, 13, 14, 16, 17. Render a otevření projektu přestanou back vokály přepočítávat a jen protnou uložený výběr se sestavou bez lead. Doplnění podle R4/R2 proběhne jen ve chvíli, kdy se mění sestava. Uložení LEAD a BACK navíc podle R1 a R9 odebere ze slotu `vocs` toho, kdo z výběru vypadl, a podle R7 přepočítá kapelníka a talkback, pokud tím sestavu opustili. Render ani otevření projektu sloty `vocs` nečistí.

`ProjectSetupPage.tsx` nemá unit testy a jsdom se nezavádí. Chování, o které se task opírá, už přibíjejí testy Tasků 2–4 (derivace s `previous`, obálky, R1, R9 a R7: 11 testů `reassignLeaderAndTalkbackAfterVocalRemoval`). Tento task je jen napojí. Ověřuje ho desktop `tsc`, plná sada a sekce *Ruční ověření*. Testovací krok tu proto chybí záměrně, není to vynechávka.

**Files:**
- Modify: `packages/desktop/src/app/pages/ProjectSetupPage.tsx`
  - import `:42-46` (přibude `removeDroppedVocalistsFromLineup` a `reassignLeaderAndTalkbackAfterVocalRemoval` s typem `TalkbackOverlay`)
  - init efekt `:328-336`, `:394-407`, `:453-489`
  - render memo `:607-638`
  - nové funkce `commitLineupWithVocals` a `commitVocalSelection` těsně nad `setRoleSlots` (`:851`)
  - `setRoleSlots` `:851-861`
  - uložení LEAD `:1388-1410`, uložení BACK `:1427-1449`
- Modify: `src/domain/project/resolveMusicianHasVocalCapability.ts` (jen komentář `:14-19`)

**Interfaces:**
- Consumes:
  - Task 3: `applyDerivedVocalOverlays({ lineupMusicians, leadVocalIds, backVocalIds, presetCatalog, previous?: { lineupMusicianIds, leadVocalIds } })` a `resolveDerivedBackVocalsForLineupMap({ lineup, musicianPresetsById, presetCatalog, leadVocalIds, backVocalIds, previous?: { lineup: LineupMap, leadVocalIds } })`, obě vrací `{ leadVocalIds: string[]; backVocalIds: string[]; didChange: boolean }`.
  - Task 4: `removeDroppedVocalistsFromLineup({ lineup, previousLeadIds, previousBackIds, nextLeadIds, nextBackIds }): LineupMap`.
  - Task 4: `reassignLeaderAndTalkbackAfterVocalRemoval({ previousLineup, nextLineup, bandLeaderId, talkback, setupData }): { bandLeaderId: string; talkback: TalkbackOverlay | undefined }` a typ `TalkbackOverlay` (Rulings 13, 14).
  - Stávající v souboru pro R7: `hasTalkbackOverride`/`setTalkbackOwnerId` (`:191-192`), `talkbackCurrentOwnerId` (`:589-591`), výběr vlastníka talkbacku (`:1726-1728`, `setTalkbackOwnerId(member.id);` / `setHasTalkbackOverride(true);`).
  - Stávající v souboru: `applyState(nextLineup, data, storedLeader?, storedTalkback?)` (`:233-253`), stav `lineup`, `bandLeaderId`, `talkbackOwnerId`, `setupData`, konstanta `presetCatalog` (`:178`), `selectedMusicianIds` (`:507-510`), `selectedLeadVocalIds`/`selectedBackVocalIds` (`:661-670`), `ensureMusiciansInLineup`, `enforceVocalSelectionInvariant`, `allBandMusiciansById` (`:551-554`), `lineupVocalCandidateIdSet` (`:668`).
- Produces: nic pro další tasky.

- [ ] **Step 1: Pojistka před změnou**

Run: `npx vitest run src/domain/project packages/desktop/src/app/domain/roles packages/desktop/src/app/domain/inputs`
Expected: PASS (testy Tasků 2–4 jsou zelené). Jinak se zastav. Task 5 na nich stojí.

- [ ] **Step 2: Render jen protíná (R3, R5)**

V `useMemo` `derivedVocalOverlays` (`:624-638`) předej `applyDerivedVocalOverlays` navíc `previous: { lineupMusicianIds: selectedMusicianIds, leadVocalIds: rawSelectedLeadVocalIds }` a do závislostí přidej `selectedMusicianIds`. Se stavem před změnou rovným současnému nikdo není nováček. Výsledek je uložený výběr ∩ sestava − lead v uloženém pořadí (test Tasku 2 „only intersects when the previous state equals the current one").

Komentář `:607-623` přepiš:
- Co: back vokály v renderu jsou uložený výběr protnutý se sestavou bez lead (spec, varianta B). Render ani otevření je nepřepočítávají. Nové zpěváky připojuje jen `commitLineupWithVocals` ve chvíli, kdy se mění sestava (R4).
- Proč průnik zůstává: sestava a lead se mění nezávisle na `backVocalIds` (odchod ze sestavy, povýšení na lead).
- Poslední odstavec (`:619-623`, proč derivace není ve sdíleném `resolveVocalOverlayEditorModel`) ponech.

- [ ] **Step 3: Otevření projektu (R5)**

V init efektu:
1. Smaž `setBackVocalIds(persistedBackVocalIds);` (`:334`). Stav back se nastaví až níž z hotové derivace.
2. Blok `:453-477` (`initialTemplateMusicians`, `effectiveInitialLeadVocalIds`, komentář, `effectiveBackVocalIds`) přesuň **před** `setLineup(initialLineup);` (`:407`), tedy hned za `console.info("[project-open] initial-setup-snapshot", …)` (`:400-406`). Musí být před `await` na `:416` a `:436`, jinak by se mezi `setSetupData` a nastavením back vyrenderoval stav s prázdným back.
3. Do volání `resolveDerivedBackVocalsForLineupMap` v přesunutém bloku přidej `previous: parsedHasBackVocalOverride ? { lineup: initialState.lineup, leadVocalIds: effectiveInitialLeadVocalIds } : undefined`. `presetCatalog: data.presetCatalog` nech **beze změny** (Ruling 7, baseline TS2322).
4. Hned za `setLineup(initialLineup);` přidej `setBackVocalIds(effectiveBackVocalIds);`.
5. `initialSnapshotRef.current = createLineupDirtyBaseline({ … backVocalIds: effectiveBackVocalIds, … })` (`:478-489`) zůstane na svém místě a dál čte `effectiveBackVocalIds`.

Komentář nad voláním (dnes `:462-470`) přepiš: stav i baseline vznikají touž funkcí. S klíčem `overlays.backVocals` je to průnik uloženého výběru se sestavou bez lead, bez klíče jednorázově plná derivace (R5, `parsedHasBackOverlay` `:303`). Proto otevření projekt neoznačí jako neuložený. Zmínku o „starém pravidle" vypusť.

- [ ] **Step 4: Jedna cesta pro změnu sestavy (R4, R2, R7)**

Těsně nad `function setRoleSlots` (`:851`) přidej:

```ts
  function commitLineupWithVocals(
    nextLineup: LineupMap,
    nextLeadIds: readonly string[],
    nextBackIds: readonly string[],
    people: { bandLeaderId: string; talkbackOwnerId: string },
  ): void
```

Tělo:
- `if (!setupData) return;`
- `resolveDerivedBackVocalsForLineupMap({ lineup: nextLineup, musicianPresetsById: setupData.musicianPresetsById, presetCatalog, leadVocalIds: nextLeadIds, backVocalIds: nextBackIds, previous: { lineup, leadVocalIds: selectedLeadVocalIds } })`. `presetCatalog` je konstanta stránky z `:178`, ne `setupData.presetCatalog` (Ruling 7).
- `applyState(nextLineup, setupData, people.bandLeaderId, people.talkbackOwnerId);` a hned za ním `if (hasTalkbackOverride) setTalkbackOwnerId(people.talkbackOwnerId);` (Ruling 17: `applyState` výslovný talkback drží, `:248-250`). Pro `setRoleSlots` jsou `people` dnešní hodnoty stavu, takže se nic nemění; pro uložení výběru vokálů je počítá R7 funkce v `commitVocalSelection` níž.
- `setLeadVocalIds(derived.leadVocalIds); setBackVocalIds(derived.backVocalIds);` (Ruling 8: lead, který odešel ze sestavy, z lead vypadne; *Rozpory*, bod 1).

Jednořádkový komentář: jediná cesta, kterou `01` mění sestavu i overlays; reset ji záměrně nepoužívá (Ruling 6).

Příznaky `hasLeadVocalOverride`/`hasBackVocalOverride` funkce nenastavuje. Dělají to volající jako dnes.

Hned pod ni přidej `commitVocalSelection` (Rulings 12, 13, 17). Testovací krok tu není: pravidlo R7 přibíjí 11 testů z Tasku 4 Step 8, tady se jen napojuje a stránka unit testy nemá (viz úvod tasku).

```ts
  function commitVocalSelection(selection: {
    leadIds: string[];
    backIds: string[];
  }): void {
    const nextLineup = removeDroppedVocalistsFromLineup({
      lineup: ensureMusiciansInLineup(lineup, allBandMusiciansById, [
        ...selection.leadIds,
        ...selection.backIds,
      ]),
      previousLeadIds: selectedLeadVocalIds,
      previousBackIds: selectedBackVocalIds,
      nextLeadIds: selection.leadIds,
      nextBackIds: selection.backIds,
    });
    // Talkback drží `01` jako vlastníka + příznak; tvar overlay zrcadlí
    // `buildCanonicalProjectFromSetupState` (`canonicalProject.ts`).
    let talkback: TalkbackOverlay | undefined;
    if (hasTalkbackOverride) {
      const ownerId = talkbackOwnerId.trim();
      talkback = ownerId
        ? { mode: "assigned", ownerId }
        : { mode: "none", ownerId: null };
    }
    const people = reassignLeaderAndTalkbackAfterVocalRemoval({
      previousLineup: lineup,
      nextLineup,
      bandLeaderId,
      talkback,
      setupData,
    });
    const nextTalkbackOwnerId =
      people.talkback?.mode === "assigned" ? people.talkback.ownerId : "";
    commitLineupWithVocals(nextLineup, selection.leadIds, selection.backIds, {
      bandLeaderId: people.bandLeaderId,
      talkbackOwnerId: hasTalkbackOverride
        ? nextTalkbackOwnerId
        : talkbackOwnerId,
    });
  }
```

Typ `selection` odpovídá návratu `enforceVocalSelectionInvariant` (`normalizedSelection.leadIds`/`.backIds`); kdyby desktop `tsc` hlásil `readonly string[]`, změň typ parametru na `readonly string[]`, ne volání. Komentář nad funkcí (Co/Proč, dvě věty): jediné místo, kde `01` ukládá výběr vokálů; pořadí doplnit → odebrat (R1, R9) → kapelník a talkback (R7) → derivace (Ruling 12), stejné jako na `02`.

- [ ] **Step 5: Napoj volající**

1. `setRoleSlots` (`:860`): `applyState(nextLineup, setupData, bandLeaderId, talkbackOwnerId);` nahraď `commitLineupWithVocals(nextLineup, selectedLeadVocalIds, selectedBackVocalIds, { bandLeaderId, talkbackOwnerId });`. Tím jsou pokryté editor přiřazení (`:1658`) i `updateSlot` (`:888`). `people` jsou přesně dnešní argumenty `applyState`, R7 se tu nevolá (Ruling 17, Review Focus 13, *Mimo rozsah*).
2. Uložení LEAD (`onSave`, `:1388-1410`): za `enforceVocalSelectionInvariant` zavolej `commitVocalSelection(normalizedSelection);` místo bloku `if (setupData) { applyState(…) }` (`:1394-1404`) a dvojice `setLeadVocalIds`/`setBackVocalIds` (`:1405-1406`). Výraz `nextLineup` z Rulingu 12 je uvnitř `commitVocalSelection`. `setHasLeadVocalOverride(true)`, `setHasBackVocalOverride(true)` a `setIsLeadVocsModalOpen(false)` zůstávají.
3. Uložení BACK (`onSave`, `:1427-1449`): totéž, `commitVocalSelection(normalizedSelection);` místo bloku `if (setupData) { applyState(…) }` (`:1433-1443`) a dvojice `setLeadVocalIds`/`setBackVocalIds` (`:1444-1445`) (R9, R7, Rulings 11, 12 a 17). Příznaky a zavření modálu zůstávají. Lead se tu nemění, takže prakticky odebírá jen R9; R1 se tu nespustí, protože `previousLeadIds` a `nextLeadIds` jsou tentýž výběr.
4. Importy `removeDroppedVocalistsFromLineup` z `../domain/roles/removeDroppedVocalistsFromLineup` a `{ type TalkbackOverlay, reassignLeaderAndTalkbackAfterVocalRemoval }` z `../domain/roles/reassignLeaderAndTalkbackAfterVocalRemoval` přidej do bloku importů `:42-46` v abecedním pořadí, které Biome vyžaduje (`organizeImports`; obě cesty patří před `resolveDerivedBackVocalsForLineupMap` na `:44`).
5. „Reset to defaults" (`:1353-1363`) **neměň** (Ruling 6).

Kontrola: `grep -n "applyState(" packages/desktop/src/app/pages/ProjectSetupPage.tsx` najde definici (`const applyState = useCallback(`), volání v `commitLineupWithVocals` a volání v resetu. Nic dalšího. `grep -n "setBackVocalIds(" …` najde `useState`, init (za `setLineup`), `commitLineupWithVocals` a reset. `grep -n "reassignLeaderAndTalkbackAfterVocalRemoval(" …` najde jediné volání, v `commitVocalSelection` (ne v `setRoleSlots`). `grep -n "commitVocalSelection(" …` najde definici a dvě volání (LEAD a BACK). `grep -n "commitLineupWithVocals(" …` najde definici, `setRoleSlots` a `commitVocalSelection`.

- [ ] **Step 6: Komentář capability**

`src/domain/project/resolveMusicianHasVocalCapability.ts:14-19` („Pozor: pro `backVocals` je capability zdroj pravdy o obsazení … derivaci nepřežije.") nahraď: pro `backVocals` capability rozhoduje, kdo se do back připojí sám, když přibude do sestavy nebo přestane být lead (R4, R2). Zdrojem pravdy o obsazení je uložený výběr; ruční odebrání v `Change back vocals` na `01` přežije (R3). Věta o `leadVocals` a o rozdělení `suggested`/`other_lineup_members` zůstává.

- [ ] **Step 7: Plná sada a typy**

Run: `npm test` → zelených BASE + 43 (očekáváno 1590), padající jen 3 baseline, souborů 193. Task 5 testy nepřidává.
Run: `npx tsc --noEmit` → 0 chyb.
Run: `cd packages/desktop && npx tsc --noEmit` → 14 chyb, stejné soubory a kódy jako BASE. V `ProjectSetupPage.tsx` přesně 1× TS2322 (`presetCatalog: data.presetCatalog`, řádek se posunul). Nová chyba, typicky TS6133 (nepoužitá proměnná po přesunu bloku) nebo TS2345 u `commitLineupWithVocals`, je regrese tohoto tasku.

- [ ] **Step 8: Lint po souborech**

Recept z Global Constraints pro `packages/desktop/src/app/pages/ProjectSetupPage.tsx` a `src/domain/project/resolveMusicianHasVocalCapability.ts`. Expected: žádné nové nálezy proti `main` (pozor na `organizeImports` a `useExhaustiveDependencies` u memo z Step 2).

- [ ] **Step 9: Commit**

```bash
git add packages/desktop/src/app/pages/ProjectSetupPage.tsx src/domain/project/resolveMusicianHasVocalCapability.ts
git commit -m "fix(vocals): respect the stored back vocals on the lineup screen and drop removed vocalists"
```

Po commitu: `git log --oneline main..HEAD` ukazuje 4 commity (Tasky 2–5), `git status --short` jen ` M docs/superpowers/specs/index.md` a `??` soubory z Tasku 1. Pak Task 6.

---

### Task 6: Commit specu a plánu

Spec, rozhodnutí 5; Ruling 9. Jen dokumentace, kód ani testy se nemění, testový krok proto chybí záměrně.

**Files:**
- Commit beze změny obsahu: `docs/superpowers/specs/2026-11-27-vocal-overlay-removal-design.md`, `docs/superpowers/plans/2026-11-27-vocal-overlay-removal.md` (s odškrtnutými checkboxy, jak je exekuce nechala)
- Nikdy: `docs/superpowers/specs/index.md`, `docs/superpowers/specs/2026-11-24-musician-editor-design.md`, `docs/superpowers/plans/2026-11-24-musician-editor.md`

**Interfaces:** Consumes: commit Tasku 5. Produces: nic.

- [ ] **Step 1: Kontrola stavu**

Run: `git status --short`
Expected: přesně ` M docs/superpowers/specs/index.md` a `??` u čtyř souborů z Tasku 1 Step 1. Cokoli jiného (změněný kód, další soubor): zastav se a nahlas to.

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/specs/2026-11-27-vocal-overlay-removal-design.md docs/superpowers/plans/2026-11-27-vocal-overlay-removal.md
git commit -m "docs(vocals): add the vocal overlay removal spec and plan"
```

Zpráva je jednořádková, hook tělo i patičku odmítne.

- [ ] **Step 3: Kontrola po commitu**

Run: `git log --oneline main..HEAD` a `git status --short`
Expected: 5 commitů (Tasky 2–6); ve stavu jen ` M docs/superpowers/specs/index.md` a `??` u `docs/superpowers/specs/2026-11-24-musician-editor-design.md` a `docs/superpowers/plans/2026-11-24-musician-editor.md`. Teprve pak ruční ověření.

---

## Ruční ověření (dělá člověk)

Aplikace se spouští s oknem přes `tauri:dev`:

```powershell
npm run tauri:dev
```

Před průchodem zálohuj projekty **mimo** scratchpad. Ruční kroky do nich zapisují:

```powershell
Copy-Item -Recurse "$env:APPDATA\StagePilot\projects" "$env:USERPROFILE\Desktop\stagepilot-projects-backup-2026-11-27"
```

Sedm bodů ze specu (sekce „Ověření"):

1. **Vyřazení lead (R1).** Projekt s lead Eliškou (`krecmerova_eliska`), např. `COS_…_16-10-2026_Kd-Slavie-…` nebo `COS_…_17-12-2026_Hradec`: LEAD VOCS → odškrtnout Elišku, vybrat Magdu (`rehorova_magdalena`), Save, Save & Continue. Očekávání: Eliška není v LEAD ani v BACK; v uloženém JSON (`%APPDATA%\StagePilot\projects\<slug>.json`) v `lineup.vocs` chybí.
2. **Odebrání z BACK přežije (R3, R5).** BACK VOCS → odebrat bubeníka se zpěvovým presetem (`plasil_pavel`), Save, uložit projekt, zavřít, otevřít. Očekávání: Plašil v BACK chybí, tlačítko ukazuje `Continue` (projekt není neuložený) a PDF nemá jeho back řádek.
3. **Nový zpěvák se přidá sám (R4).** Přes `Change` u role přidat do sestavy zpívajícího kytaristu (s presetem `vocal_*`). Očekávání: objeví se v BACK VOCS sám, za dosavadním výběrem.
4. **Povýšení na lead (odblokování).** LEAD VOCS: zpívající člen sestavy, který **není** v BACK, jde zaškrtnout. Kdo v BACK je, zůstává zakázaný (`ChangeLeadVocsModal.tsx:74`), to se nemění.
5. **Projekt uložený před opravou.** Otevřít `BK_…_30-05-2026_Konopiste` (uložené back `[]`) a `BNB_…_22-08-2026_Zamek-Bon-Repos` (uložené `[zidek_jakub, krecmer_matej]`). Očekávání: `01` ukáže přesně uložený výběr (u Konopiště prázdné BACK, u BNB jen Žídek a Krečmer), tlačítko `Continue`, žádný dirty stav. Před opravou `01` ukazovala derivaci (Tvrzení 5).

6. **Odebrání z BACK opouští `vocs` (R9).** Projekt `COS_…_04-12-2026_…`: `krecmerova_eliska` sedí na slotu `vocs`, není lead a je v BACK (*Rozpory*, bod 2). BACK VOCS → odebrat Elišku, Save, uložit projekt. Očekávání: v uloženém `lineup.vocs` chybí, lead `rehorova_magdalena` zůstala v LEAD i ve `vocs`. Pak obnov projekt ze zálohy (příkaz níže) a totéž na `02 INPUTS` přes modál back vokálů: v uloženém `lineup.vocs` Eliška chybí, Magda zůstala.

7. **Kapelník a talkback odebrané vokalistky (R7).** Projekt `COS_…_04-12-2026_…` obnovený ze zálohy (Eliška `krecmerova_eliska` sedí na slotu `vocs` a je v BACK). Na `01` nastav `BAND LEADER` → Eliška a `TALKBACK` → Eliška, Save & Continue. Pak na `01` BACK VOCS → odebrat Elišku, Save, Save & Continue. Očekávání: v uloženém JSON je `bandLeaderId` člen sestavy, s dnešními daty `krecmer_matej` (`couple_of_sounds.json` má `"bandLeaderId": "krecmer_matej"` i `"defaultContactId": "krecmer_matej"`; jak Rust plní `BandSetupData.bandLeader`, neověřeno, výsledek je díky kontaktu stejný), `overlays.talkback` je `{ "mode": "assigned", "ownerId": "krecmer_matej" }`, Eliška chybí v `lineup.vocs` a PDF má řádek BANDLEADER i talkback řádek. Pak obnov projekt ze zálohy a totéž na `02`: kapelníka a talkback nastav na `01` (na `02` se kapelník nastavit nedá), Save & Continue, na `02` odeber Elišku v modálu back vokálů, Save & Continue. Očekávání stejné; před uložením na `02` je stránka označená jako neuložená.

Doplňkové kontroly z ověřování plánu:

8. **`02 INPUTS` (R8, R1).** Na `02` vyřadit lead vokalistku ze slotu `vocs` v modálu lead vokálů a uložit. Očekávání: v uloženém JSON chybí v `lineup.vocs`; po návratu na `01` není nikde vidět a PDF ji netiskne.
9. **Reset to defaults (R6).** Po bodech 2–3 dát Reset. Očekávání: BACK = přesně back vokály kapely (bez Plašila, pokud ho kapela nemá; bez přidaného kytaristy).
10. **Hrající člen odebraný z BACK (R9, R3).** BACK VOCS → odebrat bubeníka `plasil_pavel` (bod 2 už to dělá): po uložení zůstal v sestavě na slotu `drums`, jen v BACK chybí.

Po průchodu vrať zálohu, pokud nemají zůstat změny z ručního ověření:

```powershell
Copy-Item -Recurse -Force "$env:USERPROFILE\Desktop\stagepilot-projects-backup-2026-11-27\*" "$env:APPDATA\StagePilot\projects\"
```

---

## Mimo rozsah (pro úplnost; neimplementovat)

Ze specu: editor kapely a tvar souboru kapely; PDF pipeline, CLI a Rust; pořadí vokálů v PDF (`vocalOrderRank`); zachování `presetOverride` vyřazené vokalistky pro případ návratu. Z ověřování: úklid slotů `vocs` u projektů, kde už dnes sedí někdo mimo lead i back (spec R9: jen při uložení výběru); baseline chyba TS2322 v `ProjectSetupPage.tsx` (Ruling 7); R2 na `02` (Ruling 5). Odebrání slotu v editoru přiřazení na `01` (`setRoleSlots`, `ProjectSetupPage.tsx:851-861`): výslovně přiřazený talkback tam dál zůstane na muzikantovi, který sestavu opustil (`applyState`, `:248-250`), což je předexistující vada stejného druhu jako R7, ale spec R7 se týká jen uložení výběru vokálů (Ruling 17, Review Focus 13). Projekt bez klíče `overlays.talkback`: rozpor UI a PDF ve vlastníkovi talkbacku (*Rozpory*, bod 5, Ruling 16).

## Self-review (provedeno při psaní plánu, 2026-11-27)

- **Pokrytí specu:** R1 → Task 4 (funkce, `02`) + Task 5 Step 5.2 (`01`); R2 → Task 2 (testy „appends a demoted lead…", „does not append a demoted lead who cannot sing"); R3 → Task 2 („never brings back…", „keeps a non-singing member…") + Task 5 Step 2; R4 → Task 2 + Task 5 Steps 4–5; R5 → Task 2 („only intersects…"), Task 3 (dva testy otevření) + Task 5 Step 3; R6 → Ruling 6 + Ruční ověření 9; R7 → Rulings 13–17 + Task 4 Steps 8–13 (funkce: 11 testů v `reassignLeaderAndTalkbackAfterVocalRemoval.test.ts`, mj. „moves an explicitly assigned talkback onto the new leader", „keeps a leader and talkback owner who still plays an instrument", „leaves no leader and no talkback when the lineup ends up empty"; `02`: test „takes the band leader from the snapshot, including a cleared one" a napojení v `applyVocalOverlays`) + Task 5 Steps 4–5 (`01`, `commitVocalSelection`) + Review Focus 7–13 + Ruční ověření 7; editor přiřazení beze změny (Task 5 Step 5.1, *Mimo rozsah*); R8 → Task 4 Step 6; R9 → Task 4 (funkce: „removes a vocalist dropped from back vocals…", „keeps a back vocalist who moves into the lead…", „keeps a playing member who is removed from back vocals", „leaves a vocs member who was in neither selection untouched"; `02`: „removes a vocalist dropped from back vocals…", „keeps a playing member in the lineup…") + Task 5 Step 5.3 (`01`, Rulings 11 a 12) + Ruční ověření 6 a 10; „R9 nečistí při renderu ani otevření" → render a init v Tasku 5 Steps 2–3 funkci nevolají, Review Focus 6. Rozhodnutí 3 → Tasky 1 a 2; rozhodnutí 4 → Task 1 Step 2; rozhodnutí 5 → Ruling 9, Task 6; rozhodnutí 6 → R9 výše; rozhodnutí 7 → Ruling 8, *Rozpory* bod 1. Testy přibíjející dnešní pravidlo (spec, „Testy, které dnešní pravidlo přibíjejí"): `deriveVocalOverlaysFromLineup.test.ts:21` přejmenován, `:93`, `:121` a `:68` platí beze změny v režimu bez `previous` (Ruling 1); `applyDerivedVocalOverlays.test.ts:71/:90/:109` a `resolveDerivedBackVocalsForLineupMap.test.ts:59/:67/:84/:88` platí beze změny ze stejného důvodu; `inputsOverlayEditor.test.ts:196` a `uiDocumentContract.test.ts:646-686` přepsány v Tasku 4. Komentáře ze specu: `deriveVocalOverlaysFromLineup.ts:8-36` (Task 2), `resolveMusicianHasVocalCapability.ts:14-19` (Task 5), `ProjectSetupPage.tsx:607-623` a `:462-470` (Task 5), `resolveDerivedBackVocalsForLineupMap.ts:15-31` (Task 3).
- **Typy napříč tasky:** `PreviousVocalLineup { lineupMusicianIds, leadVocalIds }` (Task 2) → `applyDerivedVocalOverlays.previous` (Task 3) → render memo (Task 5). `resolveDerivedBackVocalsForLineupMap.previous { lineup: LineupMap, leadVocalIds }` (Task 3) → init a `commitLineupWithVocals` (Task 5). `removeDroppedVocalistsFromLineup({ lineup, previousLeadIds, previousBackIds, nextLeadIds, nextBackIds })` (Task 4) → `inputsOverlayEditor` (Task 4), LEAD i BACK save (Task 5). `reassignLeaderAndTalkbackAfterVocalRemoval({ previousLineup, nextLineup, bandLeaderId, talkback, setupData }): { bandLeaderId, talkback }` a `TalkbackOverlay` (Task 4) → `applyVocalOverlays` na `02` (Task 4) a `commitVocalSelection` na `01` (Task 5). `InputsEditorSnapshot.bandLeaderId: string | undefined` (Task 4) → `buildInputsSavePayload` → `project.bandLeaderId`. `commitLineupWithVocals(…, people)` (Task 5) ← `setRoleSlots` se současným stavem, `commitVocalSelection` s výsledkem R7.
- **Mezistavy:** po každém tasku je sada zelená na baseline. Tasky 2–3 přidávají jen volitelný parametr, Task 4 mění `02` spolu s jeho testy v jednom commitu (R9 i R7 včetně; povinné `bandLeaderId` ve snapshotu a literály testů se mění v témže commitu, takže desktop `tsc` nemá mezistav s TS2741), Task 5 nemá testy, které by čekaly na pozdější kód, Task 6 mění jen dokumentaci.
