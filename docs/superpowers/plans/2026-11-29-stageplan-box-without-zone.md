# Stage plan bez zóny — implementační plán

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Box v editoru stage planu je přesně tištěný box: zóna (`StageplanBlock.widthM` / `depthM`) přestane řídit měřítko, kolize, ohraničení i kreslení, editor drží celý box uvnitř pódia, předem ukáže stavy, na kterých export spadne, a pravý panel s lištou se vejdou do okna.

**Architecture:** Čtyři doménové změny v `src/domain/stageplan/`: měřítko jen z pódia a plochy (`printScale.ts`), sdílená stavba tiskového obdélníku a detekce problémů (nový `print/printLayout.ts`), ohraničení podle rozměru boxu předaného parametrem (`layout/blockOps.ts`, `layout/rescaleForStage.ts`) a dirty bez zóny (`layout/dirty.ts`). Export (`src/infra/pdf/sections/stageplan.ts`) i editor (`packages/desktop/src/app/components/stageplan/blockPrint.ts`) staví obdélníky toutéž funkcí a ptají se tétéž funkce na kolize. UI editoru přijde o úchyty a obrys zóny, dostane značku problému a vysvětlení v inspektoru; CSS stránky se opraví až po ověření příčiny.

**Tech Stack:** TypeScript (ESM, strict), React + Vite, Vitest (`environment: "node"`, bez jsdom; komponenty přes `renderToStaticMarkup`), Biome 1.9, Tauri 2.

**Spec:** `docs/superpowers/specs/2026-11-29-stageplan-box-without-zone-design.md` — **závazný**, včetně sekcí „Mimo rozsah", „Čeho se vyvarovat" a „Rozhodnutí stavitele" (ta je uzavřená, plán ji neotevírá). Kde spec nechává volbu, rozhoduje sekce *Rulings* níže.

---

## Global Constraints

Platí pro **každý** task. Neopakují se v tělech tasků, ale jejich požadavky je implicitně obsahují.

### Rozsah stanovený uživatelem (nepřekračovat)

- `StageplanBlock.widthM` / `depthM` **zůstávají v typu i v uloženém JSONu**. Tvar JSONu se nemění, žádná migrace. `buildDefaultLayout` a `normalizeStageplanLayout` je dál zapisují/čtou přesně jako dnes.
- Po dokončení je smí číst **jen** normalizace (`normalizeLayout.ts`), zápis výchozích hodnot (`defaultLayout.ts` přes `ZONE_BY_SLOT`) a typ (`types.ts`). Žádný výpočet (měřítko, kolize, ohraničení, kreslení, dirty) je nečte.
- **Žádný** zoom ani pan plochy, **žádné** ruční nastavení velikosti boxu (čísla v panelu, písmo, …), **žádné** změny obsahu boxu, typografie, rotace ani snapu.
- R6 (rozvržení panelu a lišty) je v rozsahu, ale jeho příčina je **neověřená hypotéza**. Task 7 ji nejdřív potvrdí (běžící aplikace nebo měření reprodukce v Chromiu), teprve pak mění CSS.
- Editor nesmí při otevření projektu ani po doražení tiskové geometrie sám přepsat uložené pozice. Pozice se mění jen gestem uživatele (tažení, klávesnice, rotace, změna rozměru pódia, Reset arrangement).

### Výchozí stav pracovního stromu (neměnit, necommitovat)

Plán se psal a baseline měřil na `main` @ **`a87b925`** s těmito necommitnutými změnami **třetí strany**:

```
 M docs/superpowers/specs/index.md
?? docs/superpowers/plans/2026-11-24-musician-editor.md
?? docs/superpowers/specs/2026-11-24-musician-editor-design.md
?? docs/superpowers/specs/2026-11-29-stageplan-box-without-zone-design.md
?? docs/superpowers/plans/2026-11-29-stageplan-box-without-zone.md   (tento plán)
```

Žádný task tyhle soubory nemění ani nestageuje.

### Vrstvy (z `CLAUDE.md`, nesmí se překročit)

- `src/domain/` — čistá logika, nula I/O. Sem patří **veškerá** geometrie: měřítko, ohraničení, stavba obdélníku, detekce kolize a přesahu.
- `src/infra/pdf/sections/stageplan.ts` — jen sestavení plánu a HTML; geometrii bere z domény (`toPrintRect`, `findPrintLayoutProblems`), nic z ní nepočítá po svém.
- `packages/desktop/src/app/components/stageplan/*.ts` — čisté funkce desktopu (bez Reactu v `blockPrint.ts`, `blockContent.ts`); komponenty `*.tsx` jen kreslí. Tauri jen přes `services/` (`fetchStageplanPrintGeometry` v `packages/desktop/src/app/services/stageplanMetrics.ts`) — žádný task na to nesahá.
- UI nesmí duplikovat doménovou logiku: editor a export sdílejí **jednu** funkci pro stavbu obdélníku (`toPrintRect`) a **jednu** pro detekci (`findPrintLayoutProblems`, uvnitř `findPrintCollisions`).

### Importy a cesty (ověřeno na `a87b925`)

- Uvnitř `src/domain/**` a `src/infra/**` píše produkční kód příponu `.js` (vzor `src/domain/stageplan/layout/blockOps.ts:1-2`). Testy tamtéž také `.js` (vzor `blockOps.test.ts:13`).
- Desktop importuje doménu **bez přípony**:
  - z `packages/desktop/src/app/components/stageplan/` → `../../../../../../src/domain/...` (6×, vzor `blockPrint.ts:1-9`);
  - z `packages/desktop/src/app/pages/` → `../../../../../src/domain/...` (5×, vzor `StagePlanEditorPage.tsx:2-20`).
- `packages/desktop/tsconfig.json` má `lib: ["ES2020", "DOM", "DOM.Iterable"]`, `noUnusedLocals`, `noUnusedParameters` a typově kontroluje i soubory `src/domain/**`, které desktop importuje. **Nepoužívej** `Array.prototype.at`, `String.prototype.replaceAll`, `Object.hasOwn`, `Array.prototype.findLast`. Každý import, který po změně přestane být použitý, smaž (jinak TS6133).

### Testy

- Vitest, jediný `vitest.config.ts` v rootu (`environment: "node"`), pouští i testy v `packages/desktop/`. **jsdom se nezavádí.** Komponenty přes `renderToStaticMarkup` z `react-dom/server` (vzor `packages/desktop/src/app/components/inputs/InputRowInspector.test.tsx:1-4`).
- **Každý task končí plným `npm test`** (ne jen cíleným souborem), plus root `npx tsc --noEmit` a desktop `cd packages/desktop && npx tsc --noEmit`, plus Biome nad dotčenými soubory (recept níže).
- Infrastruktura PDF se ověřuje smoke testem `npm run smoke:stageplan-print` (Task 4). Ten spouští Chromium přes `launchPdfBrowser()` (`src/infra/pdf/pdf.ts:146`); když na stroji Chrome chybí, napiš to do reportu jako omezení prostředí, ne jako regresi.

### Baseline — měř deltu, nikdy úspěch podle absolutní nuly

Změřeno **2026-11-29 na `main` @ `a87b925` + necommitnuté změny výše** (BASE). Task 1 to změří znovu a případný rozdíl zapíše do reportu.

| Kontrola | Baseline | Řádek výstupu |
|---|---|---|
| `npm test` | **193 souborů, 1593 testů: 1590 zelených, 3 padající** | ` Test Files  3 failed \| 190 passed (193)` / `      Tests  3 failed \| 1590 passed (1593)` |
| `npx tsc --noEmit` (root) | **0 chyb** (exit 0) | — |
| `cd packages/desktop && npx tsc --noEmit` | **14 chyb v 7 souborech** (exit 2), seznam níže | — |
| `npm run lint` (agregát) | **NEPOUŽÍVAT jako signál** (~1400+ nálezů, převážně CRLF: `core.autocrlf=true`, Biome čeká LF) — měř po dotčených souborech | — |

Tři trvale padající testy (předexistující, **neopravovat**):

1. `src/infra/fs/assetsPaths.test.ts` > assetsPaths > „resolves canonical drums setup blueprint path" (oddělovač cest na Windows).
2. `src/infra/fs/repoAssets.test.ts` > loadRepository split sources > „loads notes template from AppData even when data root has no notes assets".
3. `src/infra/pdf/pdf.test.ts` > PDF export > „embeds the brand fonts, not a fallback".

Desktop tsc baseline (porovnávej **soubor + kód chyby**, ne číslo řádku):

```
src/app/components/setup/fields/BassFieldRendering.test.tsx        2× TS2322
src/app/components/setup/instruments/bass/buildBassFields.test.ts  2× TS2322, 1× TS2345
src/app/components/setup/instruments/keys/buildKeysFields.test.ts  3× TS2339
src/app/domain/roles/applyDerivedVocalOverlays.test.ts             2× TS2352
src/app/pages/ProjectSetupPage.tsx                                 1× TS2322
src/app/services/projectMaintenance.test.ts                        2× TS2353
../../src/domain/stageplan/resolveStagePositionOrder.ts            1× TS2550 Property 'at'
```

**Očekávané počty po taskech** (kumulativně; rozhoduje delta proti BASE — každý task přidá/odebere přesně tolik testů, kolik jeho kroky vyjmenovávají; jiný rozdíl patří do reportu tasku i s vysvětlením):

| Po tasku | Testové soubory | Testů celkem | Zelené | Padající |
|---|---|---|---|---|
| BASE | 193 | 1593 | 1590 | 3 (baseline) |
| 1 | 193 | 1593 | 1590 | 3 |
| 2 | 193 | 1587 (−7 +1) | 1584 | 3 |
| 3 | 193 | 1578 (−9) | 1575 | 3 |
| 4 | 194 (+1) | 1583 (+5) | 1580 | 3 |
| 5 | 194 | 1590 (+7) | 1587 | 3 |
| 6 | 196 (+2) | 1601 (+11) | 1598 | 3 |
| 7 | 196 | 1601 | 1598 | 3 |

Root tsc zůstává po každém tasku 0 chyb, desktop tsc přesně 14 baseline chyb. **Mezistav po každém tasku musí být zelený** (vůči baseline) — proto každý task, který mění signaturu doménové funkce, mění i všechny její volající.

**Lint — po dotčených souborech.** Pro **upravený** soubor jediná platná metoda je LF-normalizovaná kopie na HEAD i na BASE:

```bash
# $SCRATCH = scratchpad session. biome.json MUSÍ ležet v kořeni scratch stromu.
S="$SCRATCH/lintcheck"; F=src/domain/stageplan/layout/blockOps.ts
mkdir -p "$S/head/$(dirname $F)" "$S/base/$(dirname $F)"
cp biome.json "$S/head/"; cp biome.json "$S/base/"
tr -d '\r' < "$F" > "$S/head/$F"
git show a87b925:"$F" | tr -d '\r' > "$S/base/$F"
npx biome check "$S/head/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
npx biome check "$S/base/$F" 2>&1 | grep -E "lint/|format|organizeImports|Found"
```

Delta = nálezy na HEAD, které na BASE nejsou. Recept platí pro `.ts`, `.tsx` i `.css`. **Nové soubory** se kontrolují přímo: `npx biome check --write <soubor>` (jen bezpečné opravy), pak `npx biome check <soubor>` bez chyb; hlásí-li CRLF/format, normalizuj konce řádků (`tr -d '\r'`) a pusť `--write` znovu. **Nikdy** `npm run format` ani `biome format --write .` nad celým repem.

Nesouvisející předexistující selhání (testy, tsc, lint) se **neopravují**. Narazíš-li na ně, napiš je do reportu tasku i s nabídkou, zda je má člověk chtít opravit.

### Rozhraní a texty

- Jazyk UI i chybových hlášek exportu je **angličtina**. Komentáře v kódu česky (stávající styl souborů).
- Přesné texty, které plán zavádí, jsou závazné: toolbar `SCALE <x> mm/m` (beze změny formátu `formatScale`), hlášky problémů v inspektoru (Task 6, Ruling 9). Hláška kolize exportu zůstává **beze změny**: `Stageplan print collision: ${pairs}. Blocks overlap on paper — rearrange them in the editor.` (`stageplan.ts:272-274`).
- **Žádné inline styly** mimo CSS proměnné geometrie (vzor `StageBlock.tsx:74-83`); nové třídy patří do `packages/desktop/src/styles/features/stageplan-editor.css`.
- Funkce do ~40 řádků (CLAUDE.md). Žádný mrtvý kód, žádné zakomentované bloky.

### Commit

- **Commity jen tehdy, když je člověk výslovně schválí** (CLAUDE.md „Commit Workflow"; schválení plánu ani spuštění tasku není schválení commitu). Pro commit použij skill `stagepilot-commit`.
- Na `main` se necommituje: před prvním commitem vznikne větev `feat/stageplan-box-without-zone` (jen se souhlasem člověka).
- Zpráva **jednořádková, bez těla a patičky** (hook obojí odmítne). Formát `<typ>(stageplan): <co>`, anglicky, malými písmeny, bez tečky. Každý task níže navrhuje zprávu; stageují se **jen** soubory vyjmenované v tasku (`git add <soubory>`, nikdy `git add -A` / `.` / `commit -a`).

### Měř, nepředpokládej

Každá cesta, symbol a číslo řádku v plánu je ověřené k `a87b925` (čtením nebo grepem při psaní plánu). Předchozí task mohl soubor posunout; rozhoduje symbol, ne řádek. Co bylo při psaní plánu ověřeno jen sondou (skript ve scratchpadu), je tak označeno. **Nic pod `%APPDATA%` tasky nemění.**

---

## Review Focus

Pět vstupů, které spec implikuje, ale přímo netestuje, seřazené podle pravděpodobnosti, že kousnou uživatele. Každý má test v tasku, který vlastní kód.

1. **Starý projekt, kde box už přesahuje hranu** (zóna dřív dovolila 20 cm přesah a box byl vyšší než zóna). Očekávání: po otevření se pozice nezmění, box je označený, první pohyb ho srovná dovnitř. → Task 6 test „flags a stored block past the edge without moving it" (`blockPrint.test.ts`), Task 5 test „keeps the whole box on the stage" (`blockOps.test.ts`).
2. **Otočený box u hrany** (45°, 90°). Očekávání: rohy otočeného boxu zůstanou na pódiu; ohraničení počítá s opsaným obdélníkem. → Task 5 testy „keeps the corners of a 45° box on the stage" a „pulls a block back onto the area when rotation grows its box".
3. **Box větší než pódium** (malé pódium, např. 2 × 2 m, nebo bicí s mnoha odrážkami). Očekávání: editor box vystředí v ose přesahu, označí ho jako přesah; export spadne s hláškou, která blok jmenuje (stávající overflow hláška). → Task 5 test „centres a box larger than the stage on that axis only", Task 4 test overhang v `printLayout.test.ts`; existující `stageplan.test.ts` „refuses to print a block that pushes the container past the mirror" zůstává zelený.
4. **Tisková geometrie ještě nedorazila** (IPC trvá, nebo selhalo). Očekávání: ohraničení drží jen střed na pódiu, karta je jen hlavička bez rozměru, nic se neoznačuje, zóna se nepoužije. → Task 5 test „keeps only the centre on the stage while the box size is unknown", Task 6 testy „draws a header-only card while the print box is missing" a „skips blocks whose print box has not arrived".
5. **Změna rozměru pódia** mění měřítko, a tím rozměr boxu v metrech. Očekávání: ohraničení po změně počítá s boxem v **novém** měřítku. → Task 5 test „sizes boxes at the scale of the stage it is given" (`blockPrint.test.ts`) a „keeps the whole box on the new stage" (`rescaleForStage.test.ts`).

---

## Rulings

Rozhodnutí, která spec nechal otevřená nebo neřešil. Formát: *co — proč — co to stojí, když je to špatně*.

1. **Rezerva měřítka mizí úplně; `resolvePrintScale` bere jen `{ stage, area }`.** `PrintScaleBlock`, `toPrintScaleBlock` a `reservedMmPerM` se mažou (spec R3 nechal rezervu pro box větší než pódium na staviteli). — Bez zóny by vzorec `inflatedM·s + max(0, boxMm − zoneM·s) ≤ plochaMm` degeneroval na rezervu celé šířky boxu navíc k pódiu a plán by se zmenšil asi o čtvrtinu; editor přitom box za hranu nepustí. Box větší než pódium + tolerance chytí stávající union-bbox kontrola s hláškou, která blok jmenuje, a nic se tiše nezmenší. — Kdyby rezerva chyběla: projekt s boxem větším než pódium nepůjde exportovat, dokud uživatel nezvětší pódium; to je přesně podmínka specu R3, takže riziko je jen v UX.
2. **`OVERHANG_TOLERANCE_M` se stěhuje z `blockOps.ts` do `printScale.ts`** (Task 5). — Editor ji po R2 nepoužívá (rozhodnutí stavitele „bez tolerance"), jediným spotřebitelem je měřítko. — Cena omylu: dva řádky importu (`printScale.ts:2`, `stageplan.test.ts:5`).
3. **Ohraničení zaokrouhluje meze dovnitř na milimetr** (dolní mez nahoru, horní dolů). — `roundM` po clampu by mohl posunout box až o 0,5 mm za hranu a editor by čerstvě srovnaný box hned označil jako přesah. — Cena: u hrany může zůstat mezera do 1 mm.
4. **Box větší než pódium v jedné ose se vystředí jen v té ose**, druhá osa se ohraničí normálně (dnešní chování `clampAxis`, `blockOps.ts:32-33`, jen bez tolerance). — Spec R2 „vystředí v ose, kde přesahuje". — Cena: žádná nad rámec specu.
5. **Rozměry boxů přicházejí do domény jako `BoxSizesBySlot = Partial<Readonly<Record<StageplanBlockSlot, BoxSizeM>>>`**; chybějící záznam = ohraničuje se jen střed. — Doména nic neměří (spec R2) a jeden typ slouží tažení, klávesnici, rotaci i `rescaleForStage`. — Cena: přejmenování typu.
6. **Sdílená detekce žije v novém `src/domain/stageplan/print/printLayout.ts`**: `toPrintRect` + `findPrintLayoutProblems` (vrací `{ collisions, overhangs }`). Export volá `findPrintLayoutProblems` a bere `collisions`; `overhangs` používá jen editor, export dál rozhoduje union bboxem (rozhodnutí stavitele „různé meze"). — Jedna funkce pro obě strany, jak chce R5. — Cena: export spočítá přesahy, které nečte (zanedbatelné).
7. **Editor detekuje problémy jen u bloků, jejichž tiskový box zná.** Blok bez boxu se neoznačí a do kolize nevstupuje. — Bez boxu není co porovnat a zóna se jako náhrada použít nesmí (spec R2). — Cena: krátce po otevření (než dorazí IPC) nic není označené.
8. **Karta se umisťuje středem** (`left/top` = střed, `transform: translate(-50%, -50%) rotate(...)`); `--card-w`/`--card-h` se nastaví jen se známým boxem, jinak má karta `auto` rozměr a ukazuje jen hlavičku. — Spec R2 „Karta se v tu chvíli kreslí jen jako hlavička" bez rozměru zóny; středové umístění nepotřebuje znát rozměr. Geometrie se známým boxem je totožná s dneškem. — Cena: rotace úchytem bere střed z `getBoundingClientRect` karty (`useBlockDrag.ts:142-151`), což funguje stejně.
9. **Texty.** Inspektor: řádek `ZONE` mizí, řádek `PRINTED` (rozměr tištěného boxu, jen pro čtení) zůstává beze změny popisku. Vysvětlení problému: kolize `Overlaps <LABEL>. Export will fail until they are moved apart.`, přesah `Reaches past the stage edge. Move it back onto the stage.` (`<LABEL>` = `LABEL_BY_SLOT[other]`). Toolbar: `SCALE <x> mm/m`, bez `NARROWEST ZONE`. — Spec R5 chce „krátké vysvětlení"; text přesahu neslibuje selhání exportu, protože u starých projektů jde o upozornění (rozhodnutí stavitele). — Cena: změna řetězců.
10. **`formatZone` se přejmenuje na `formatBoxSize`** (`blockContent.ts:21`). — Pojem zóna z UI kódu mizí; funkce formátuje už jen rozměr boxu. — Cena: přejmenování v jednom testu a jedné komponentě.
11. **Značka problému** = třída `stage-block--problem`, obrys `2px dashed var(--color-danger-solid)` (token je v obou tématech stejný, `packages/desktop/src/styles/semantic.css:105` a `:205`; editor je vždy tmavý). — Cena: barva.
12. **Plocha si nechává `overflow: hidden`** (`stageplan-editor.css:99`). — Box nový pohyb za hranu nepustí; přesah starého projektu je označený a srovná se prvním pohybem. Zrušení ořezu by pouštělo karty přes inspektor. — Cena: u starého projektu je přesahující kus do prvního pohybu oříznutý (ale označený).
13. **`normalizeStageplanLayout` se nemění** — blok bez kladného `widthM`/`depthM` dál zahazuje (`normalizeLayout.ts:36-47`). — Tvar souboru a chování načtení zůstávají (Global Constraints). — Cena: žádná nová.
14. **Testy R4.** `stageplan.test.ts` „prints blocks whose zones already overlap on a cramped stage" se přepíše na „refuses to print blocks whose boxes overlap, whatever their zones" (stejná data, čeká kolizní hlášku). `stageplan.regression.test.ts` „throws when the zones are apart but the printed boxes overlap" se přejmenuje na „throws when the printed boxes overlap" (data i očekávání beze změny). „prints the default arrangement on a stage narrower than 10 m without throwing" zůstává a mění se jen jeho komentář: sonda při psaní plánu (stejná stopa, měřítko bez rezervy 19,350 mm/m) **nenašla kolizi boxů** na pódiu 8 × 5 m — test tedy prošel i bez výjimky. Totéž sonda ukázala pro „prints five/six blocks…" a „prints a block pushed to the legal edge of the stage". Ověří to až plný `npm test` v Tasku 3 a 4.
15. **R6 řeší šířku.** Spec cílí na „libovolnou šířku okna od minimální šířky aplikace" (`minWidth: 1120`, `packages/desktop/src-tauri/tauri.conf.json:18`). Výška zůstává jak je (`.app-shell` svisle roluje, `packages/desktop/src/styles/layout.css:17-25`). — Cena: na velmi nízkém okně se dál roluje.

---

## Seznam tasků

| # | Task | Spec |
|---|---|---|
| 1 | Baseline: změřit a zapsat výchozí čísla | Ověření |
| 2 | Zrušit změnu velikosti zóny a zónu v dirty-stavu | R1, R5 (gesto resize) |
| 3 | Měřítko tisku bez zóny | R3 |
| 4 | Sdílený tiskový obdélník, detekce problémů a kolize bez výjimky | R4, R5 (sdílená detekce) |
| 5 | Ohraničení podle tištěného boxu | R2 |
| 6 | Editor: karta jen jako box, značka problému, inspektor | R5, R2 (karta bez geometrie) |
| 7 | Rozvržení stránky editoru | R6 |

Pořadí: Task 2 odstraní jediného dalšího volajícího `clampToArea` nad zónou (`resizeBlockTo`), takže Task 5 mění ohraničení bez mrtvého kódu. Task 3 zbaví měřítko závislosti na blocích; teprve potom je rozměr boxu v metrech funkcí jen pódia a geometrie, což Task 5 potřebuje pro `rescaleForStage`. Task 4 zavede `toPrintRect` / `findPrintLayoutProblems`, které Task 6 použije v editoru. Task 7 je nezávislý na ostatních a jde poslední, protože začíná ověřením v běžící aplikaci.

---

## Tasky

### Task 1: Baseline — změřit a zapsat výchozí čísla

Žádná změna kódu. Účel: aby každý další task měřil deltu proti číslům, která skutečně platí na stroji exekutora, ne proti číslům z doby psaní plánu.

**Files:**
- Žádné změny v repu. Výstupy jdou do `$SCRATCH/baseline/`.

**Interfaces:**
- Consumes: nic.
- Produces: potvrzená (nebo opravená) tabulka baseline z Global Constraints a LF-normalizované BASE kopie dotčených souborů pro lint recept.

- [ ] **Step 1: Ověř výchozí stav stromu**

Run: `git rev-parse --short HEAD && git status --short`
Expected: HEAD `a87b925` (je-li pozdější, napiš ho do reportu a použij ho jako BASE ve všech receptech místo `a87b925`); `git status` ukazuje jen soubory ze sekce „Výchozí stav pracovního stromu".

- [ ] **Step 2: Změř testy**

Run: `mkdir -p "$SCRATCH/baseline"; npx vitest run 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E "FAIL|Test Files|Tests " | tee "$SCRATCH/baseline/test.txt"`
Expected: `Test Files  3 failed | 190 passed (193)` a `Tests  3 failed | 1590 passed (1593)`. Selhání jsou přesně tři baseline testy z Global Constraints (dva v `src/infra/fs`, jeden v `src/infra/pdf/pdf.test.ts`; když se `FAIL` řádek některého v souhrnu neukáže, potvrď ho `npx vitest run src/infra/fs`).

- [ ] **Step 3: Změř typovou kontrolu**

Run: `npx tsc --noEmit; echo "exit $?"`
Expected: `exit 0`.

Run: `cd packages/desktop && npx tsc --noEmit 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\)//' | awk -F: '{print $1, $2}' | sort | uniq -c; cd ../..`
Expected: 14 chyb přesně v souborech a s kódy ze seznamu v Global Constraints.

- [ ] **Step 4: Připrav BASE kopie pro lint**

Pro každý **upravovaný** soubor ze sekcí **Files** Tasků 2–7 vytvoř `$SCRATCH/lintcheck/base/<cesta>` podle receptu v Global Constraints a spusť nad ním `npx biome check`. Počet nálezů na soubor zapiš do `$SCRATCH/baseline/lint.txt`. Nové soubory (Task 4: `printLayout.ts`, `printLayout.test.ts`; Task 6: `StageBlock.test.tsx`, `BlockInspector.test.tsx`) baseline nemají a musí skončit čisté.

- [ ] **Step 5: Report**

Report tasku obsahuje řádky výstupu ze Step 2 a 3 a tabulku lint nálezů po souborech. Liší-li se cokoli od Global Constraints, napiš rozdíl a **nepokračuj** na Task 2, dokud člověk nerozhodne, která čísla platí.

Commit: žádný.

### Task 2: Zrušit změnu velikosti zóny a zónu v dirty-stavu

Spec R1 (funkce a konstanty, které existují jen kvůli zóně), R5 (obrys zóny, osm úchytů a gesto „resize" zmizí) a rozhodnutí stavitele „Dirty-stav zónu nesleduje".

**Spotřebitelé odstraňovaných symbolů** (grep při psaní plánu, `a87b925`; po tasku nesmí zůstat žádný):

| Symbol | Kde |
|---|---|
| `resizeBlockTo` | `src/domain/stageplan/layout/blockOps.ts:130`; `blockOps.test.ts:9,170-282`; `packages/desktop/src/app/components/stageplan/useBlockDrag.ts:10,81` |
| `ZoneHandle` | `blockOps.ts:11,108,132`; `StageBlock.tsx:4,9,33`; `useBlockDrag.ts:13,27,159` |
| `MIN_ZONE_M` | `blockOps.ts:9,117`; `blockOps.test.ts:4,230` |
| gesto `resize` | `useBlockDrag.ts:24-29,78-94,158-175` (`startResize`); `StageCanvas.tsx:43,91` (`startResize`, `onStartResize`); `StageBlock.tsx:31-35,72,97-109` (`onStartResize`, úchyty) |
| obrys zóny | `StageBlock.tsx:80-81` (`--zone-w`, `--zone-h`), `:97-110` (`.stage-block__zone`); `stageplan-editor.css:149-159` (`.stage-block__zone`), `:169-225` (`.stage-block__handle*`) |
| zóna v dirty | `src/domain/stageplan/layout/dirty.ts:20-21` |

(`handleSigns` a `resizedExtent`, `blockOps.ts:107-118`, jsou soukromé pomocníky `resizeBlockTo` a padají s ním. `snapM`, `blockOps.ts:49-51`, **zůstává** — používá ho `moveBlockTo`.)

**Files:**
- Modify: `src/domain/stageplan/layout/blockOps.ts` (smazat `MIN_ZONE_M`, `ZoneHandle`, `handleSigns`, `resizedExtent`, `resizeBlockTo`)
- Modify: `src/domain/stageplan/layout/blockOps.test.ts` (import bez `MIN_ZONE_M`, `resizeBlockTo`; smazat `describe("resizeBlockTo")` — 7 testů)
- Modify: `src/domain/stageplan/layout/dirty.ts:15-24`
- Test: `src/domain/stageplan/layout/dirty.test.ts` (+1 test)
- Modify: `src/domain/model/types.ts:47-56` (jen komentáře)
- Modify: `packages/desktop/src/app/components/stageplan/useBlockDrag.ts`
- Modify: `packages/desktop/src/app/components/stageplan/StageBlock.tsx`
- Modify: `packages/desktop/src/app/components/stageplan/StageCanvas.tsx:43,91`
- Modify: `packages/desktop/src/styles/features/stageplan-editor.css:149-159,165,169-225`

**Interfaces:**
- Consumes: nic.
- Produces:
  - `useBlockDrag(args)` vrací `{ startMove, startRotate }` (bez `startResize`); `Gesture` má jen `kind: "move" | "rotate"`.
  - `StageBlockProps` bez `onStartResize`.
  - `isStageplanLayoutDirty(initial, current)` — signatura beze změny; porovnává slot, `centerXM`, `centerYM`, `rotationDeg` a rozměr pódia, **ne** `widthM`/`depthM`.

- [ ] **Step 1: Napiš padající test dirty-stavu**

Do `describe("isStageplanLayoutDirty")` v `src/domain/stageplan/layout/dirty.test.ts` přidej:

```ts
it("ignores the stored zone, which nothing edits any more", () => {
  const rezoned: StageplanLayout = {
    stage: LAYOUT.stage,
    blocks: LAYOUT.blocks.map((block) => ({
      ...block,
      widthM: 5,
      depthM: 3,
    })),
  };

  expect(isStageplanLayoutDirty(LAYOUT, rezoned)).toBe(false);
});
```

- [ ] **Step 2: Ověř, že padá**

Run: `npx vitest run src/domain/stageplan/layout/dirty.test.ts`
Expected: FAIL „ignores the stored zone, which nothing edits any more" — `expected true to be false`.

- [ ] **Step 3: Odeber zónu z `serialize` v `dirty.ts`**

Smaž řádky `roundM(block.widthM)` a `roundM(block.depthM)` (`dirty.ts:20-21`). Doc komentář funkce doplň o jednu větu: zóna se nesleduje, protože ji po zrušení úchytů nic nemění (spec, rozhodnutí stavitele).

- [ ] **Step 4: Ověř, že prochází**

Run: `npx vitest run src/domain/stageplan/layout/dirty.test.ts`
Expected: PASS, 7 testů.

- [ ] **Step 5: Smaž změnu velikosti z domény**

V `blockOps.ts` smaž `MIN_ZONE_M` (+ jeho doc komentář), `ZoneHandle`, `handleSigns`, `resizedExtent`, `resizeBlockTo` (+ doc komentář). V `blockOps.test.ts` smaž z importu `MIN_ZONE_M` a `resizeBlockTo` a celý `describe("resizeBlockTo", …)` (sedm `it`). Nic dalšího v `blockOps.ts` se v tomto tasku nemění — ohraničení nad zónou (`clampToArea`, `rotatedHalfExtents`) přepisuje Task 5.

- [ ] **Step 6: Smaž gesto resize z desktopu**

- `useBlockDrag.ts`: z typu `Gesture` odeber variantu `kind: "resize"`; z importu odeber `resizeBlockTo` a celý řádek `import type { ZoneHandle } …`; smaž větev `if (gesture.kind === "resize") { … }` v `onPointerMove`; smaž `startResize`; `return { startMove, startRotate };`.
- `StageCanvas.tsx`: `const { startMove, startRotate } = useBlockDrag({ … })`; z `<StageBlock …>` odeber `onStartResize={startResize}`.
- `StageBlock.tsx`: smaž import `ZoneHandle`, konstantu `ZONE_HANDLES`, prop `onStartResize` (typ i destrukturaci), vlastnosti `"--zone-w"` a `"--zone-h"` v `geometry` a celý `<div className="stage-block__zone">…</div>`. Doc komentář komponenty (`:52-60`) přepiš: karta je tištěný box a nic jiného se v ní nekreslí (spec R5). Karta se v tomto tasku dál kreslí z `print?.footprint ?? block` — fallback na zónu odstraní Task 6.
- `stageplan-editor.css`: smaž pravidla `.stage-block__zone` (+ komentář nad ním) a všechna `.stage-block__handle*` (+ komentář „Rám zóny nechytá…"). Komentář v `.stage-block--selected` (`:165`, „Tištěný box je větší než zóna…") přepiš na „Karty se mohou překrývat — vybraná ať je vždy nahoře a klikatelná."

- [ ] **Step 7: Oprav komentáře typu**

V `src/domain/model/types.ts` nad `readonly widthM: number;` (`:52`) přidej komentář: `/** Zóna z F5a. Zachovaná jen kvůli tvaru uloženého souboru — žádný výpočet ji nečte. */` (jeden komentář pro `widthM` i `depthM`, nebo stejný u obou). Komentář u `rotationDeg` (`:54`) „kolem středu zóny" změň na „kolem středu boxu".

- [ ] **Step 8: Ověř, že žádný spotřebitel nezůstal**

Run: `grep -rnE "resizeBlockTo|ZoneHandle|MIN_ZONE_M|startResize|onStartResize|stage-block__zone|stage-block__handle|--zone-[wh]" src packages/desktop/src scripts`
Expected: žádný výstup.

- [ ] **Step 9: Plná kontrola**

Run: `npm test` → `Tests  3 failed | 1584 passed (1587)`, `Test Files  3 failed | 190 passed (193)`, selhání jen tři baseline.
Run: `npx tsc --noEmit` → exit 0. `cd packages/desktop && npx tsc --noEmit` → přesně 14 baseline chyb.
Lint recept nad každým upraveným souborem → žádný nový nález proti BASE.

- [ ] **Step 10: Commit (jen se souhlasem člověka)**

```bash
git add src/domain/stageplan/layout/blockOps.ts src/domain/stageplan/layout/blockOps.test.ts src/domain/stageplan/layout/dirty.ts src/domain/stageplan/layout/dirty.test.ts src/domain/model/types.ts packages/desktop/src/app/components/stageplan/useBlockDrag.ts packages/desktop/src/app/components/stageplan/StageBlock.tsx packages/desktop/src/app/components/stageplan/StageCanvas.tsx packages/desktop/src/styles/features/stageplan-editor.css
git commit -m "refactor(stageplan): drop zone resizing and stop tracking the zone as dirty"
```

### Task 3: Měřítko tisku bez zóny

Spec R3. Měřítko = největší `mmPerM`, při kterém se do tiskové plochy vejde pódium s tolerancí `OVERHANG_TOLERANCE_M` na každé straně. Rezerva podle zóny mizí úplně (Ruling 1). Toolbar ukáže jen `SCALE x mm/m`.

**Spotřebitelé odstraňovaných symbolů** (grep, `a87b925`):

| Symbol | Kde |
|---|---|
| `PrintScaleBlock` (vč. `zoneWidthM`/`zoneDepthM`) | `src/domain/stageplan/print/printScale.ts:37-42,106`; `printScale.test.ts:4,12-20`; `packages/desktop/src/app/components/stageplan/blockPrint.ts:7,56` |
| `toPrintScaleBlock` | `printScale.ts:49-59`; `printScale.test.ts:6,137-153`; `src/infra/pdf/sections/stageplan.ts:23,236`; `blockPrint.ts:8,62`; `blockPrint.test.ts:8,61` |
| `reservedMmPerM` | `printScale.ts:71-91,121,128` (soukromá) |
| `resolvePrintScaleBlocks` | `blockPrint.ts:53-64`; `blockPrint.test.ts:10,152-167`; `packages/desktop/src/app/pages/StagePlanEditorPage.tsx:33,268` |
| `narrowestZoneSlot` | `packages/desktop/src/app/components/stageplan/blockContent.ts:29-43`; `blockContent.test.ts:3,28-44`; `StagePlanEditorPage.tsx:29,276-280` |
| volání `resolvePrintScale` s `blocks` | `stageplan.ts:229-239`; `StagePlanEditorPage.tsx:265-274`; `blockPrint.test.ts:58-70`; `printScale.test.ts` (všechna volání) |

**Files:**
- Modify: `src/domain/stageplan/print/printScale.ts`
- Test: `src/domain/stageplan/print/printScale.test.ts` (−8 +2)
- Modify: `src/domain/stageplan/print/printFootprint.ts:48-49` (jen komentář)
- Modify: `src/infra/pdf/sections/stageplan.ts:20-24,227-239`
- Test: `src/infra/pdf/sections/stageplan.test.ts` (+1)
- Modify: `packages/desktop/src/app/components/stageplan/blockPrint.ts:5-9,48-64`
- Test: `packages/desktop/src/app/components/stageplan/blockPrint.test.ts:6-10,57-70,152-167` (−1)
- Modify: `packages/desktop/src/app/components/stageplan/blockContent.ts:1-4,29-43`
- Test: `packages/desktop/src/app/components/stageplan/blockContent.test.ts` (−3)
- Modify: `packages/desktop/src/app/pages/StagePlanEditorPage.tsx:26-34,264-280`

**Interfaces:**
- Consumes: nic z předchozích tasků.
- Produces:
  - `resolvePrintScale(args: { readonly stage: StageplanStageSize | null; readonly area: PrintArea }): PrintScale` — `stage === null` → `NOMINAL_STAGE`; `mmPerM = min(area.widthMm / (W + 2·OVERHANG_TOLERANCE_M), area.heightMm / (D + 2·OVERHANG_TOLERANCE_M))`. `PrintScale` a `PrintArea` beze změny.
  - `PrintScaleBlock`, `toPrintScaleBlock`, `resolvePrintScaleBlocks`, `narrowestZoneSlot` **neexistují**.

- [ ] **Step 1: Přepiš testy měřítka**

V `src/domain/stageplan/print/printScale.test.ts`:
- Import jen `{ resolvePrintScale } from "./printScale.js"` (a `NOMINAL_STAGE` jen pokud ho ještě něco používá — po smazání testu „never returns a scale larger…" nic, takže import `NOMINAL_STAGE` smaž). Smaž helper `scaleBlock`.
- Smaž testy: „reserves width for the block whose box outgrows its zone", „reserves nothing for a block whose zone already carries its box", „takes the tightest block, not the first one", „reserves height too, where the budget used to have a hole (R6)", „leaves the scale alone when a box is wider than the whole area", „leaves the scale alone when a zone is at least as wide as the inflated stage", „never returns a scale larger than the unreserved one" a celý `describe("toPrintScaleBlock")`.
- Test „falls back to the tolerance-only scale for an empty layout" přejmenuj na „uses the nominal area with the tolerance when no stage is entered" a volej `resolvePrintScale({ stage: null, area: AREA })`; očekávání beze změny (`13.1079`, `157.294`).
- Test „round-trips metres through millimetres": volání bez `blocks`.
- Přidej:

```ts
it("uses the entered stage instead of the nominal area", () => {
  const scale = resolvePrintScale({
    stage: { widthM: 10, depthM: 6 },
    area: AREA,
  });

  // 162,5375 / 10,4 = 15,6286; 197,1382 / 6,4 = 30,8028 → váže šířka.
  expect(scale.mmPerM).toBeCloseTo(15.6286, 3);
  expect(scale.planWidthMm).toBeCloseTo(156.286, 2);
});

it("binds on height for a deep stage", () => {
  const scale = resolvePrintScale({
    stage: { widthM: 8, depthM: 14 },
    area: AREA,
  });

  // 162,5375 / 8,4 = 19,3497; 197,1382 / 14,4 = 13,6902 → váže výška.
  expect(scale.mmPerM).toBeCloseTo(13.6902, 3);
});
```

V `src/infra/pdf/sections/stageplan.test.ts` přidej do `describe("stageplan print geometry")`:

```ts
it("keeps the plan at the tolerance-only scale whatever the stored zone (R3)", () => {
  const plan = buildStageplanPlan({
    ...emptyStageplan({
      stage: null,
      blocks: [
        {
          slot: "drums",
          centerXM: 6,
          centerYM: 4,
          widthM: 0.5,
          depthM: 0.5,
          rotationDeg: 0,
        },
      ],
    }),
    inputs: [
      { channelNo: 1, label: "Kick", group: "drums" },
      { channelNo: 2, label: "Snare", group: "drums" },
      { channelNo: 3, label: "Hi-hat", group: "drums" },
    ],
  });

  // Box bicích je mnohem širší než zóna 0,5 m, a měřítko se přesto nemění:
  // 162,5375 / (12 + 2 × 0,2) = 13,1079 mm/m → 12 m = 157,294 mm.
  expect(plan.stage.widthMm).toBeCloseTo(157.294, 2);
});
```

- [ ] **Step 2: Ověř, že nové testy padají**

Run: `npx vitest run src/domain/stageplan/print/printScale.test.ts src/infra/pdf/sections/stageplan.test.ts`
Expected: FAIL „uses the entered stage…", „binds on height…" a „round-trips…", „uses the nominal area…" (`TypeError` — `blocks` je `undefined`, `for…of` nad ním hází) a FAIL „keeps the plan at the tolerance-only scale…" (rezerva dnes plán zmenší pod 157,294).

- [ ] **Step 3: Přepiš `printScale.ts`**

Smaž `PrintScaleBlock`, `toPrintScaleBlock`, `reservedMmPerM` a importy, které tím osiří (`StageplanBlock`, `PrintFootprintMm`). `resolvePrintScale` dostane signaturu z *Interfaces* a tělo jen `plan`, `inflated*`, `widthBound`, `heightBound`, `buildPrintScale(plan, Math.min(widthBound, heightBound))`. Doc komentář přepiš: tolerance zůstává jako okraj papíru pro staré projekty, kde box mírně přesahuje (spec, rozhodnutí stavitele); editor box za hranu nepustí; box větší než pódium + tolerance chytí union-bbox kontrola v rendereru a pojmenuje ho (R3 — nic se tiše nezmenšuje). Komentář u `buildPrintScale` (`:23-25`) „otočená zóna" → „otočený box".

V `printFootprint.ts:48-49` nahraď větu „Právě proto může `resolvePrintScale` brát stopu jako vstup a nemusí iterovat." větou „Na metry ji proto převádí až aktuální měřítko (`PrintScale.toM`)."

- [ ] **Step 4: Přepni volající**

- `stageplan.ts`: z importu `printScale.js` odeber `toPrintScaleBlock`. Blok `const scale = resolvePrintScale({…})` (`:227-239`) nahraď `const scale = resolvePrintScale({ stage: vm.layout.stage, area: stageplanPrintGeometry.area });`. Komentář nad ním: měřítko závisí jen na pódiu a ploše (R3). `footprintBySlot` zůstává — používá ho stavba `rects`.
- `blockPrint.ts`: smaž `resolvePrintScaleBlocks` s doc komentářem; import z `printScale` zúžit na `type PrintScale`.
- `blockPrint.test.ts`: import jen `resolvePrintScale`; `const scale = resolvePrintScale({ stage: null, area: AREA });` (komentář nad ním ponech). Import `resolvePrintScaleBlocks` a test „builds one scale input per block, missing boxes reserving nothing" smaž.
- `blockContent.ts`: smaž `narrowestZoneSlot` s doc komentářem; z importu typů odeber `StageplanBlock` (`StageplanBlockSlot` zůstává pro `LABEL_BY_SLOT`).
- `blockContent.test.ts`: smaž `describe("narrowestZoneSlot")`, helper `zone()` a import `StageplanBlock`; import zúžit na `{ formatScale, formatZone }`.
- `StagePlanEditorPage.tsx`: `printScale = printGeometry ? resolvePrintScale({ stage: area, area: printGeometry.area }) : null;` (komentář „Jedno měřítko pro plochu i pro čísla v panelu…" ponech). `const scaleNote = printScale ? \`SCALE ${formatScale(printScale.mmPerM)}\` : null;`. Z importů odeber `narrowestZoneSlot`, `LABEL_BY_SLOT` (jiné použití na stránce není — ověř grepem) a `resolvePrintScaleBlocks`.

- [ ] **Step 5: Ověř, že testy procházejí**

Run: `npx vitest run src/domain/stageplan/print src/infra/pdf/sections packages/desktop/src/app/components/stageplan`
Expected: PASS. `stageplan.regression.test.ts` zůstává zelený (měřítko je teď větší nebo stejné; sonda při psaní plánu: výchozí rozmístění 5 i 6 bloků bez kolize a přesahu při 13,108 mm/m).

- [ ] **Step 6: Ověř, že žádný spotřebitel nezůstal**

Run: `grep -rnE "PrintScaleBlock|toPrintScaleBlock|reservedMmPerM|resolvePrintScaleBlocks|narrowestZoneSlot|NARROWEST|zoneWidthM|zoneDepthM" src packages/desktop/src scripts`
Expected: žádný výstup.

- [ ] **Step 7: Plná kontrola**

Run: `npm test` → `Tests  3 failed | 1575 passed (1578)`, `Test Files  3 failed | 190 passed (193)`.
Run: root `npx tsc --noEmit` → exit 0; desktop tsc → 14 baseline chyb.
Lint recept nad upravenými soubory → žádný nový nález.

- [ ] **Step 8: Commit (jen se souhlasem člověka)**

```bash
git add src/domain/stageplan/print/printScale.ts src/domain/stageplan/print/printScale.test.ts src/domain/stageplan/print/printFootprint.ts src/infra/pdf/sections/stageplan.ts src/infra/pdf/sections/stageplan.test.ts packages/desktop/src/app/components/stageplan/blockPrint.ts packages/desktop/src/app/components/stageplan/blockPrint.test.ts packages/desktop/src/app/components/stageplan/blockContent.ts packages/desktop/src/app/components/stageplan/blockContent.test.ts packages/desktop/src/app/pages/StagePlanEditorPage.tsx
git commit -m "refactor(stageplan): resolve the print scale from the stage alone"
```

### Task 4: Sdílený tiskový obdélník, detekce problémů a kolize bez výjimky

Spec R4 (každý překryv tištěných boxů je chyba exportu, výjimka podle zóny mizí) a rozhodnutí stavitele „Detekce sdílí výpočet s exportem" (stavba obdélníku vytažená do domény, editor i export volají totéž `findPrintCollisions`). Editor novou funkci použije v Tasku 6 (Ruling 6).

**Spotřebitelé odstraňovaných symbolů** (grep, `a87b925`):

| Symbol | Kde |
|---|---|
| `findArtifactCollisions` | `src/infra/pdf/sections/stageplan.ts:159-176,269`; komentář `scripts/smoke_stageplan_print.ts:301-306` |
| `zoneRects` | `stageplan.ts:168,171,257-267,269` |
| `collisionKey` | `stageplan.ts:154-157` (jen pro `findArtifactCollisions`) |
| inline stavba `PrintRect` | `stageplan.ts:241-255` → nahradí `toPrintRect` |

**Files:**
- Create: `src/domain/stageplan/print/printLayout.ts`
- Create: `src/domain/stageplan/print/printLayout.test.ts` (5 testů)
- Modify: `src/infra/pdf/sections/stageplan.ts:11-15,154-176,241-275`
- Test: `src/infra/pdf/sections/stageplan.test.ts:238-267` (přepis jednoho testu, počet beze změny)
- Test: `src/infra/pdf/sections/stageplan.regression.test.ts:99-120` (přejmenování + komentáře, počet beze změny)
- Modify: `scripts/smoke_stageplan_print.ts:300-306` (jen komentář)

**Interfaces:**
- Consumes: `PrintScale` (Task 3, `printScale.ts`), `PrintRect`, `findPrintCollisions`, `rectAabbMm` (`printCollisions.ts:6-13,70-102`, beze změny), `PrintFootprintMm` (`printFootprint.ts:25`).
- Produces (soubor `src/domain/stageplan/print/printLayout.ts`):

```ts
export function toPrintRect(args: {
  readonly block: Pick<StageplanBlock, "slot" | "centerXM" | "centerYM" | "rotationDeg">;
  readonly footprint: PrintFootprintMm;
  readonly scale: Pick<PrintScale, "toMm">;
}): PrintRect;

export type PrintLayoutProblems = {
  readonly collisions: ReadonlyArray<readonly [StageplanBlockSlot, StageplanBlockSlot]>;
  /** Boxy, jejichž opsaný obdélník sahá za rám pódia — přísně, bez tolerance. */
  readonly overhangs: readonly StageplanBlockSlot[];
};

export function findPrintLayoutProblems(args: {
  readonly rects: readonly PrintRect[];
  readonly scale: Pick<PrintScale, "planWidthMm" | "planHeightMm">;
}): PrintLayoutProblems;
```

`block` je záměrně `Pick` bez `widthM`/`depthM`: zóna se do obdélníku dostat nemůže ani omylem. `toPrintRect` = `{ slot, centerXMm: scale.toMm(centerXM), centerYMm: scale.toMm(centerYM), widthMm: footprint.widthMm, heightMm: footprint.heightMm, rotationDeg }` (totéž, co dnes dělá `stageplan.ts:247-254`). `findPrintLayoutProblems`: `collisions = findPrintCollisions(rects)`; `overhangs` = sloty, jejichž `rectAabbMm(rect)` má `minXMm < −ε`, `minYMm < −ε`, `maxXMm > planWidthMm + ε` nebo `maxYMm > planHeightMm + ε`, s modulovou konstantou `OVERHANG_EPSILON_MM = 0.01` (stejná hodnota jako `OVERFLOW_EPSILON_MM`, `stageplan.ts:179`). Pořadí `overhangs` = pořadí `rects`.

- [ ] **Step 1: Napiš testy nové domény**

`src/domain/stageplan/print/printLayout.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { StageplanBlock } from "../../model/types.js";
import type { PrintRect } from "./printCollisions.js";
import { findPrintLayoutProblems, toPrintRect } from "./printLayout.js";

const PLAN = { planWidthMm: 100, planHeightMm: 80 };

function rect(overrides: Partial<PrintRect> = {}): PrintRect {
  return {
    slot: "drums",
    centerXMm: 50,
    centerYMm: 40,
    widthMm: 20,
    heightMm: 10,
    rotationDeg: 0,
    ...overrides,
  };
}

describe("toPrintRect", () => {
  it("builds the rectangle from the box centre, the box footprint and the rotation", () => {
    // Zóna 9 × 9 m je tu schválně: do obdélníku nesmí vstoupit.
    const block: StageplanBlock = {
      slot: "bass",
      centerXM: 2,
      centerYM: 3,
      widthM: 9,
      depthM: 9,
      rotationDeg: 30,
    };

    expect(
      toPrintRect({
        block,
        footprint: { widthMm: 40, heightMm: 25 },
        scale: { toMm: (meters: number) => meters * 10 },
      }),
    ).toEqual({
      slot: "bass",
      centerXMm: 20,
      centerYMm: 30,
      widthMm: 40,
      heightMm: 25,
      rotationDeg: 30,
    });
  });
});

describe("findPrintLayoutProblems", () => {
  it("reports every overlapping pair", () => {
    const problems = findPrintLayoutProblems({
      rects: [
        rect({ slot: "drums", centerXMm: 20, centerYMm: 20 }),
        rect({ slot: "bass", centerXMm: 25, centerYMm: 22 }),
        rect({ slot: "keys", centerXMm: 80, centerYMm: 60 }),
      ],
      scale: PLAN,
    });

    expect(problems.collisions).toEqual([["drums", "bass"]]);
  });

  it("does not flag a box that only touches the stage edge", () => {
    const problems = findPrintLayoutProblems({
      rects: [
        rect({ slot: "drums", centerXMm: 10, centerYMm: 5 }),
        rect({ slot: "bass", centerXMm: 90, centerYMm: 75 }),
      ],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual([]);
  });

  it("flags a box a tenth of a millimetre past the edge", () => {
    const problems = findPrintLayoutProblems({
      rects: [rect({ slot: "drums", centerXMm: 9.9 })],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual(["drums"]);
  });

  it("uses the rotated outline, not the unrotated box", () => {
    // Neotočený box 20 × 10 mm se středem 6 mm od horní hrany se vejde;
    // otočený o 90° sahá 4 mm za ni.
    const problems = findPrintLayoutProblems({
      rects: [rect({ slot: "keys", centerYMm: 6, rotationDeg: 90 })],
      scale: PLAN,
    });

    expect(problems.overhangs).toEqual(["keys"]);
  });
});
```

(Blok je v proměnné typu `StageplanBlock`, ne v literálu přímo v argumentu — literál s `widthM`/`depthM` proti `Pick` bez nich by root tsc odmítl jako excess property.)

- [ ] **Step 2: Přepiš testy výjimky (R4)**

`stageplan.test.ts`, test „prints blocks whose zones already overlap on a cramped stage" (`:238-267`): přejmenuj na „refuses to print blocks whose boxes overlap, whatever their zones", data ponech, `.not.toThrow()` → `.toThrow(/collision: drums × bass\. Blocks overlap on paper — rearrange them in the editor\./)`. Komentář nahraď: každý překryv tištěných boxů je chyba exportu; výjimka pro páry překryté i zónou zmizela se zónou (spec R4).

`stageplan.regression.test.ts`:
- „throws when the zones are apart but the printed boxes overlap" (`:114`) → „throws when the printed boxes overlap"; data i `toThrow(/collision: drums × bass/)` beze změny; komentář bez zmínky o zónách (box roste podle textu a na 1,5 m od sebe se nevejde).
- „prints the default arrangement on a stage narrower than 10 m without throwing" (`:99`): kód beze změny, komentář nahraď: výchozí rozmístění musí jít vytisknout i na malém pódiu; boxy se tam nepřekrývají (zóny už nehrají roli).

- [ ] **Step 3: Ověř, že testy padají**

Run: `npx vitest run src/domain/stageplan/print/printLayout.test.ts src/infra/pdf/sections/stageplan.test.ts`
Expected: `printLayout.test.ts` FAIL (modul `./printLayout.js` neexistuje); `stageplan.test.ts` FAIL „refuses to print blocks whose boxes overlap, whatever their zones" (dnešní výjimka pár vytiskne).

- [ ] **Step 4: Implementuj `printLayout.ts`**

Podle *Interfaces*. Importy s `.js`: `../../model/types.js`, `./printCollisions.js`, `./printFootprint.js`, `./printScale.js` (jen `type`). Doc komentáře: `toPrintRect` je jediné místo, kde se z bloku stává tiskový obdélník (editor i export, spec „Detekce sdílí výpočet s exportem"); `overhangs` jsou přísná mez editoru, export rozhoduje union bboxem s tolerancí (rozhodnutí stavitele „různé meze").

- [ ] **Step 5: Přepni export na sdílené funkce**

V `src/infra/pdf/sections/stageplan.ts`:
- import `{ findPrintLayoutProblems, toPrintRect } from "../../../domain/stageplan/print/printLayout.js"`; z importu `printCollisions.js` odeber `findPrintCollisions` (`type PrintRect` a `rectAabbMm` zůstávají).
- Smaž `collisionKey` a `findArtifactCollisions` i s doc komentáři.
- `rects`: v `map` ponech kontrolu `Missing print footprint for block …` a vrať `toPrintRect({ block, footprint, scale })`.
- Smaž `zoneRects` i s komentářem nad ním.
- `const { collisions } = findPrintLayoutProblems({ rects, scale });` a podmínku i hlášku `Stageplan print collision: …` (`:270-275`) ponech beze změny, jen nad proměnnou `collisions`. Komentář: každý překryv tištěných boxů je chyba (R4); přesahy (`overhangs`) export nečte, rozhoduje union bbox níže.

V `scripts/smoke_stageplan_print.ts:300-306` přepiš první větu komentáře: projekt, jehož boxy se na pódiu překrývají, plán nesestaví — je to chyba rozmístění, kterou editor označí (R4/R5), ne vada, kterou hlídá tahle kontrola. Zbytek komentáře (SKIPPED nesmí shodit exit kód) ponech.

- [ ] **Step 6: Ověř, že testy procházejí**

Run: `npx vitest run src/domain/stageplan/print src/infra/pdf/sections`
Expected: PASS, včetně celého `stageplan.regression.test.ts` (sonda při psaní plánu: výchozí rozmístění 5 i 6 bloků na nominálu, 5 bloků na 8 × 5 m a „pushed guitar" bez kolize boxů).

- [ ] **Step 7: Ověř, že žádný spotřebitel nezůstal**

Run: `grep -rnE "findArtifactCollisions|zoneRects|collisionKey" src packages/desktop/src scripts`
Expected: žádný výstup.

- [ ] **Step 8: Plná kontrola a smoke**

Run: `npm test` → `Tests  3 failed | 1580 passed (1583)`, `Test Files  3 failed | 191 passed (194)`.
Run: root tsc → exit 0; desktop tsc → 14 baseline chyb.
Lint: recept nad upravenými soubory; nové `printLayout.ts` a `printLayout.test.ts` čisté (`npx biome check <soubor>`).
Run: `npm run smoke:stageplan-print` → exit 0. Do reportu opiš řádek `[smoke] check 2 (box fit): verified X of Y project(s), skipped Z` a **každý** řádek `SKIPPED — plan does not build: …`. Projekt, který dřív prošel díky výjimce zón a teď hlásí `Stageplan print collision`, je **očekávaný důsledek R4** — vyjmenuj ho, neopravuj data (APPDATA se nemění). Chybí-li Chrome, napiš to jako omezení prostředí.

- [ ] **Step 9: Commit (jen se souhlasem člověka)**

```bash
git add src/domain/stageplan/print/printLayout.ts src/domain/stageplan/print/printLayout.test.ts src/infra/pdf/sections/stageplan.ts src/infra/pdf/sections/stageplan.test.ts src/infra/pdf/sections/stageplan.regression.test.ts scripts/smoke_stageplan_print.ts
git commit -m "feat(stageplan): fail the export on every printed box overlap"
```

### Task 5: Ohraničení podle tištěného boxu

Spec R2 a rozhodnutí stavitele „Editor drží box přísně uvnitř pódia, bez tolerance", „Změna rozměru pódia ohraničuje podle boxu". Doména dostane rozměr boxu parametrem (Ruling 5), bez něj drží jen střed. Tolerance se stěhuje do měřítka (Ruling 2), meze se zaokrouhlují dovnitř (Ruling 3).

**Spotřebitelé měněných symbolů** (grep, `a87b925`, po Tasku 2 bez `resizeBlockTo`):

| Symbol | Kde |
|---|---|
| `clampToArea` | `src/domain/stageplan/layout/blockOps.ts:37` (+ volání v `moveBlockTo`, `nudgeBlockBy`, `rotateBlockTo`); `src/domain/stageplan/layout/rescaleForStage.ts:2,21`; `blockOps.test.ts:6,164-168` |
| `rotatedHalfExtents` | `blockOps.ts:16,41`; `blockOps.test.ts:12,26-36` |
| `moveBlockTo` / `rotateBlockTo` | `packages/desktop/src/app/components/stageplan/useBlockDrag.ts:9,11,66,103`; `blockOps.test.ts` |
| `nudgeBlockBy` / `rotateBlockBy` | `packages/desktop/src/app/pages/StagePlanEditorPage.tsx:9-10,189,208`; `blockOps.test.ts` |
| `rescaleForStage` | `StagePlanEditorPage.tsx:18,234`; `rescaleForStage.test.ts` (5 volání) |
| `OVERHANG_TOLERANCE_M` | definice `blockOps.ts:7`; `blockOps.ts:30-31`; `src/domain/stageplan/print/printScale.ts:2,111-112`; `blockOps.test.ts:5,63-64,73-74`; `src/infra/pdf/sections/stageplan.test.ts:5,359` |

**Files:**
- Modify: `src/domain/stageplan/layout/blockOps.ts`
- Test: `src/domain/stageplan/layout/blockOps.test.ts` (úpravy + 3 nové)
- Modify: `src/domain/stageplan/layout/rescaleForStage.ts`
- Test: `src/domain/stageplan/layout/rescaleForStage.test.ts` (úpravy + 2 nové)
- Modify: `src/domain/stageplan/print/printScale.ts:1-3` (tolerance sem)
- Modify: `src/infra/pdf/sections/stageplan.test.ts:5` (import tolerance)
- Modify: `packages/desktop/src/app/components/stageplan/blockPrint.ts`
- Test: `packages/desktop/src/app/components/stageplan/blockPrint.test.ts` (+2)
- Modify: `packages/desktop/src/app/components/stageplan/useBlockDrag.ts`
- Modify: `packages/desktop/src/app/components/stageplan/StageCanvas.tsx`
- Modify: `packages/desktop/src/app/pages/StagePlanEditorPage.tsx`

**Interfaces:**
- Consumes: `resolvePrintScale({ stage, area })` (Task 3); `resolveBlockPrint` (`blockPrint.ts:24`, beze změny signatury).
- Produces:

```ts
// src/domain/stageplan/layout/blockOps.ts
export type BoxSizeM = { readonly widthM: number; readonly depthM: number };
export type BoxSizesBySlot = Partial<Readonly<Record<StageplanBlockSlot, BoxSizeM>>>;
export function rotatedHalfExtents(box: BoxSizeM, rotationDeg: number): { halfXM: number; halfYM: number };
/** box === null → drží se jen střed (tisková geometrie ještě nedorazila). */
export function clampToArea(block: StageplanBlock, area: StageplanStageSize, box: BoxSizeM | null): StageplanBlock;
export function moveBlockTo(block, target, options: { readonly area: StageplanStageSize; readonly snap: boolean; readonly box: BoxSizeM | null }): StageplanBlock;
export function nudgeBlockBy(block, delta, options: { readonly area: StageplanStageSize; readonly box: BoxSizeM | null }): StageplanBlock;
export function rotateBlockTo(block, deg, options: { readonly area: StageplanStageSize; readonly snap: boolean; readonly box: BoxSizeM | null }): StageplanBlock;
export function rotateBlockBy(block, deltaDeg, options: { readonly area: StageplanStageSize; readonly snap: boolean; readonly box: BoxSizeM | null }): StageplanBlock;

// src/domain/stageplan/layout/rescaleForStage.ts
export function rescaleForStage(layout: StageplanLayout, nextStage: StageplanStageSize | null, boxes: BoxSizesBySlot): StageplanLayout;

// src/domain/stageplan/print/printScale.ts
/** Okraj papíru pro staré projekty, kde box mírně přesahuje. Editor ji nepoužívá. */
export const OVERHANG_TOLERANCE_M = 0.2;

// packages/desktop/src/app/components/stageplan/blockPrint.ts
export type BlockPrint = { readonly box: StageplanPrintBox; readonly footprint: BoxSizeM };
export type EditorPrintState = { readonly scale: PrintScale | null; readonly boxes: BoxSizesBySlot };
export function resolveEditorPrintState(args: { readonly layout: StageplanLayout; readonly geometry: StageplanPrintGeometry | null }): EditorPrintState;

// useBlockDrag args: + readonly boxes: BoxSizesBySlot
// StageCanvasProps: + boxes: BoxSizesBySlot
```

Algoritmus ohraničení (signatury ho neurčují): na každé ose `min = ceilMm(halfM)`, `max = floorMm(extentM − halfM)`, kde `ceilMm`/`floorMm` zaokrouhlí na celý milimetr **s ochranou proti float šumu** (`1.4 * 1000 = 1400.0000000000002` nesmí dát 1,401 — např. nejdřív zaokrouhlit na mikrometry, pak ceil/floor na milimetry). Je-li `min > max`, osa se vystředí: `roundM(extentM / 2)`. Jinak `Math.min(Math.max(value, min), max)` a `roundM`. `box === null` → `halfM = 0`. Pomocníky `ceilMm`/`floorMm` drž soukromé v `blockOps.ts`. `resolveEditorPrintState`: `scale = geometry ? resolvePrintScale({ stage: layout.stage, area: geometry.area }) : null`; `boxes[slot] = resolveBlockPrint({ block, geometry, scale })?.footprint` jen pro bloky, kde výsledek není `null`.

- [ ] **Step 1: Přepiš testy ohraničení**

V `src/domain/stageplan/layout/blockOps.test.ts`:
- Import: `type BoxSizeM, clampToArea, moveBlockTo, nudgeBlockBy, rotateBlockBy, rotateBlockTo, rotatedHalfExtents` (bez `OVERHANG_TOLERANCE_M`).
- `BLOCK` dostane **zónu 1 × 1 m** (`widthM: 1, depthM: 1`) a přibude `const BOX: BoxSizeM = { widthM: 2.8, depthM: 1.6 };`. Všechna očekávání se počítají z `BOX`; kdyby kód četl zónu, testy padnou.
- `rotatedHalfExtents(BOX, 0)` → `{ halfXM: 1.4, halfYM: 0.8 }`; `rotatedHalfExtents(BOX, 90)` → `halfXM ≈ 0.8`, `halfYM ≈ 1.4` (`toBeCloseTo(…, 6)`). Popisky testů „half the zone" → „half the box".
- Všem voláním `moveBlockTo`, `rotateBlockTo`, `rotateBlockBy` přidej `box: BOX`, `nudgeBlockBy` `{ area: AREA, box: BOX }`.
- „allows twenty centimetres of overhang and no more" → „keeps the whole box on the stage, with no overhang": cíl `(-50, -50)` → `centerXM` `toBe(1.4)`, `centerYM` `toBe(0.8)`.
- „clamps against the downstage and right edges too": cíl `(99, 99)` → `toBe(10.6)`, `toBe(7.2)`.
- „centres a zone that is wider than the stage instead of pinning it" → „centres a box larger than the stage on that axis only": `area { widthM: 2, depthM: 8 }`, cíl `(0, -50)` → `centerXM` `toBe(1)`, `centerYM` `toBe(0.8)`.
- `nudgeBlockBy` „clamps like a drag does": start `centerXM: 1.6`, posun `xM: -1` → `toBe(1.4)`.
- `rotateBlockTo` „pulls a block back onto the area when rotation grows its footprint" → „…grows its box": `upstage = { ...BLOCK, centerYM: 0.9 }`, rotace 90 → `centerYM` `toBe(1.4)`; komentář: hloubka boxu 1,6 m se otočením vymění za šířku 2,8 m.
- `clampToArea` „leaves a block that already fits alone": `clampToArea(BLOCK, AREA, BOX)` `toEqual(BLOCK)`.
- Nové testy:

```ts
it("keeps only the centre on the stage while the box size is unknown", () => {
  const moved = moveBlockTo(
    BLOCK,
    { centerXM: -50, centerYM: 99 },
    { area: AREA, snap: false, box: null },
  );
  expect(moved).toMatchObject({ centerXM: 0, centerYM: 8 });
});

it("rounds the bounds inward so the box never pokes past the edge", () => {
  const box = { widthM: 2.0009, depthM: 1 };
  const options = { area: AREA, snap: false, box };
  expect(moveBlockTo(BLOCK, { centerXM: -50, centerYM: 4 }, options).centerXM).toBe(1.001);
  expect(moveBlockTo(BLOCK, { centerXM: 99, centerYM: 4 }, options).centerXM).toBe(10.999);
});

it("keeps the corners of a 45° box on the stage", () => {
  // Opsaný obdélník boxu 2 × 1 m otočeného o 45°: (2 + 1) · cos 45° / 2 = 1,0607 m.
  const moved = moveBlockTo(
    { ...BLOCK, rotationDeg: 45 },
    { centerXM: -50, centerYM: -50 },
    { area: AREA, snap: false, box: { widthM: 2, depthM: 1 } },
  );
  expect(moved).toMatchObject({ centerXM: 1.061, centerYM: 1.061 });
});
```

(První nový test patří do `describe("moveBlockTo")`, druhé dva taky.)

V `src/domain/stageplan/layout/rescaleForStage.test.ts`:
- Všem dosavadním voláním přidej třetí argument `{}`. „keeps zone sizes — a drummer needs the same space on any stage" → „leaves the stored zone untouched" (aserce beze změny).
- Nové:

```ts
it("keeps the whole box on the new stage", () => {
  const rescaled = rescaleForStage(
    NOMINAL_LAYOUT,
    { widthM: 6, depthM: 4 },
    { drums: { widthM: 2, depthM: 1.6 } },
  );

  // Střed 1,2 m × 0,5 = 0,6 m, ale box vysoký 1,6 m potřebuje 0,8 m.
  expect(rescaled.blocks[0]).toMatchObject({ centerXM: 3, centerYM: 0.8 });
});

it("clamps only the centre for a block without a box size", () => {
  const cornered: StageplanLayout = {
    stage: null,
    blocks: [{ ...NOMINAL_LAYOUT.blocks[0], centerXM: 0.2, centerYM: 0.2 }],
  };

  expect(
    rescaleForStage(cornered, { widthM: 12, depthM: 8 }, {}).blocks[0],
  ).toMatchObject({ centerXM: 0.2, centerYM: 0.2 });
});
```

(Root ani desktop tsconfig nemají `noUncheckedIndexedAccess`, takže `NOMINAL_LAYOUT.blocks[0]` je typově `StageplanBlock` a spread projde.)

V `packages/desktop/src/app/components/stageplan/blockPrint.test.ts` přidej `describe("resolveEditorPrintState")`:

```ts
it("returns no scale and no boxes without print geometry", () => {
  expect(
    resolveEditorPrintState({
      layout: { stage: null, blocks: [block()] },
      geometry: null,
    }),
  ).toEqual({ scale: null, boxes: {} });
});

it("sizes boxes at the scale of the stage it is given", () => {
  const blocks = [block({ slot: "guitar" }), block({ slot: "bass" })];
  const nominal = resolveEditorPrintState({
    layout: { stage: null, blocks },
    geometry: geometry([box({ slot: "guitar" })]),
  });
  const small = resolveEditorPrintState({
    layout: { stage: { widthM: 6, depthM: 4 }, blocks },
    geometry: geometry([box({ slot: "guitar" })]),
  });
  const footprintMm = computePrintFootprintMm({ box: box(), typography: TYPOGRAPHY });

  expect(nominal.boxes.guitar?.widthM).toBeCloseTo(
    nominal.scale?.toM(footprintMm.widthMm) ?? Number.NaN,
    6,
  );
  // Menší pódium = větší mm/m, takže tentýž box zabere míň metrů.
  expect(small.boxes.guitar?.widthM ?? 0).toBeLessThan(nominal.boxes.guitar?.widthM ?? 0);
  // Bez tiskového boxu žádný rozměr — a zóna se jako náhrada nepoužije.
  expect(nominal.boxes.bass).toBeUndefined();
});
```

- [ ] **Step 2: Ověř, že testy padají**

Run: `npx vitest run src/domain/stageplan/layout packages/desktop/src/app/components/stageplan/blockPrint.test.ts`
Expected: FAIL mimo jiné „keeps the whole box on the stage, with no overhang" (dnes 1,2 a 0,6 podle tolerance), „keeps only the centre…", „rounds the bounds inward…", „keeps the whole box on the new stage", „clamps only the centre…" a oba testy `resolveEditorPrintState` (funkce neexistuje).

- [ ] **Step 3: Implementuj ohraničení**

`blockOps.ts`: typy a signatury z *Interfaces*, algoritmus nad nimi. Smaž typ `Zone` a `OVERHANG_TOLERANCE_M` (přesun níže). Doc komentáře: `clampToArea` drží opsaný obdélník otočeného **tištěného** boxu uvnitř pódia bez tolerance (spec R2); `box === null` drží jen střed a zónu jako náhradu nepoužívá; `moveBlockTo` — pořadí snap → clamp → zaokrouhlení platí dál. Doc komentář `rotatedHalfExtents`: zóna → box.

`printScale.ts`: přidej `export const OVERHANG_TOLERANCE_M = 0.2;` s komentářem z *Interfaces* a smaž import z `../layout/blockOps.js`. `stageplan.test.ts:5`: `import { OVERHANG_TOLERANCE_M } from "../../../domain/stageplan/print/printScale.js";`.

`rescaleForStage.ts`: třetí parametr `boxes`, volání `clampToArea(…, to, boxes[block.slot] ?? null)`. Doc komentář: zóny se nečtou ani nemění; boxy musí volající spočítat v měřítku **nového** pódia; bez boxu se drží jen střed; je to gesto uživatele, takže přepočet pozic neporušuje „editor nepřepisuje pozice sám".

- [ ] **Step 4: Implementuj `resolveEditorPrintState` a přepni desktop**

- `blockPrint.ts`: `BlockPrint.footprint: BoxSizeM` (import typu z `blockOps`); nová `EditorPrintState` a `resolveEditorPrintState` podle *Interfaces*; import `resolvePrintScale`.
- `useBlockDrag.ts`: `BlockDragArgs` + `boxes: BoxSizesBySlot`; v `onPointerMove` u `moveBlockTo` i `rotateBlockTo` `box: current.boxes[gesture.block.slot] ?? null`. Doc komentář hooku: rozměr boxu dodává stránka, hook nic neměří.
- `StageCanvas.tsx`: prop `boxes: BoxSizesBySlot`, předat do `useBlockDrag`.
- `StagePlanEditorPage.tsx`:
  - v `nudgeSelectedBy` a `rotateSelectedBy` uvnitř updateru `const { boxes } = resolveEditorPrintState({ layout: current.layout, geometry: printGeometry });` a volání `nudgeBlockBy(block, delta, { area, box: boxes[block.slot] ?? null })`, `rotateBlockBy(block, deltaDeg, { area, snap, box: boxes[block.slot] ?? null })`;
  - v `applyStageSize` `const { boxes } = resolveEditorPrintState({ layout: { stage: next, blocks: current.layout.blocks }, geometry: printGeometry });` a `rescaleForStage(current.layout, next, boxes)` (boxy v měřítku **nového** pódia);
  - v renderu `const editorPrint = resolveEditorPrintState({ layout: state.layout, geometry: printGeometry }); const printScale = editorPrint.scale;` místo dosavadního výpočtu `printScale` (import `resolvePrintScale` ze stránky odeber, pokud už není použitý); `<StageCanvas … boxes={editorPrint.boxes} />`.
  - Načtení projektu (`load`, `:75-100`) a příchod geometrie (`:108-121`) **nic nepřepočítávají** — žádný `clampToArea` při načtení (spec R2, „Čeho se vyvarovat").

- [ ] **Step 5: Ověř, že testy procházejí**

Run: `npx vitest run src/domain/stageplan src/infra/pdf/sections packages/desktop/src/app/components/stageplan`
Expected: PASS.

- [ ] **Step 6: Ověř, že tolerance ani zóna v ohraničení nezůstaly**

Run: `grep -rn "OVERHANG_TOLERANCE_M" src packages/desktop/src scripts`
Expected: jen `src/domain/stageplan/print/printScale.ts` (definice + výpočet) a `src/infra/pdf/sections/stageplan.test.ts` (import + test „keeps the print scale width-bound…").
Run: `grep -nE "widthM|depthM" src/domain/stageplan/layout/blockOps.ts src/domain/stageplan/layout/rescaleForStage.ts`
Expected: jen typ `BoxSizeM`, čtení `box.widthM`/`box.depthM` v `rotatedHalfExtents` a `area.widthM`/`area.depthM`, `to.*`/`from.*`; žádné `block.widthM`/`block.depthM`.

- [ ] **Step 7: Plná kontrola**

Run: `npm test` → `Tests  3 failed | 1587 passed (1590)`, `Test Files  3 failed | 191 passed (194)`.
Run: root tsc → exit 0; desktop tsc → 14 baseline chyb.
Lint recept nad upravenými soubory → žádný nový nález.

- [ ] **Step 8: Commit (jen se souhlasem člověka)**

```bash
git add src/domain/stageplan/layout/blockOps.ts src/domain/stageplan/layout/blockOps.test.ts src/domain/stageplan/layout/rescaleForStage.ts src/domain/stageplan/layout/rescaleForStage.test.ts src/domain/stageplan/print/printScale.ts src/infra/pdf/sections/stageplan.test.ts packages/desktop/src/app/components/stageplan/blockPrint.ts packages/desktop/src/app/components/stageplan/blockPrint.test.ts packages/desktop/src/app/components/stageplan/useBlockDrag.ts packages/desktop/src/app/components/stageplan/StageCanvas.tsx packages/desktop/src/app/pages/StagePlanEditorPage.tsx
git commit -m "feat(stageplan): keep the whole printed box on the stage"
```

### Task 6: Editor — karta jen jako box, značka problému, inspektor

Spec R5 (značka překryvu a přesahu, vysvětlení v inspektoru, inspektor bez zóny, sdílená detekce), R2 (bez tiskové geometrie karta jen jako hlavička, zóna se jako náhradní rozměr nepoužije) a rozhodnutí stavitele „Po doražení geometrie se nic samo nepřesouvá". Rulings 6–11.

**Spotřebitelé měněných symbolů** (grep, `a87b925`):

| Symbol | Kde |
|---|---|
| fallback karty na zónu | `packages/desktop/src/app/components/stageplan/StageBlock.tsx:72-73` (`print?.footprint.widthM ?? block.widthM`) |
| `--card-x` / `--card-y` | `StageBlock.tsx:77-78`; `packages/desktop/src/styles/features/stageplan-editor.css:124-125` |
| `formatZone` | `packages/desktop/src/app/components/stageplan/blockContent.ts:21`; `blockContent.test.ts:3,16-19`; `BlockInspector.tsx:5,61,68` |
| `printedZone` | `BlockInspector.tsx:11,20,64-74`; `packages/desktop/src/app/pages/StagePlanEditorPage.tsx:285-291,338` |
| řádek `ZONE` v inspektoru | `BlockInspector.tsx:58-63` |

**Files:**
- Modify: `packages/desktop/src/app/components/stageplan/blockPrint.ts`
- Test: `packages/desktop/src/app/components/stageplan/blockPrint.test.ts` (+3, úprava testu z Tasku 5)
- Modify: `packages/desktop/src/app/components/stageplan/blockContent.ts`
- Test: `packages/desktop/src/app/components/stageplan/blockContent.test.ts` (+3, přejmenování)
- Modify: `packages/desktop/src/app/components/stageplan/StageBlock.tsx`
- Create: `packages/desktop/src/app/components/stageplan/StageBlock.test.tsx` (3 testy)
- Modify: `packages/desktop/src/app/components/stageplan/BlockInspector.tsx`
- Create: `packages/desktop/src/app/components/stageplan/BlockInspector.test.tsx` (2 testy)
- Modify: `packages/desktop/src/app/components/stageplan/StageCanvas.tsx`
- Modify: `packages/desktop/src/app/pages/StagePlanEditorPage.tsx`
- Modify: `packages/desktop/src/styles/features/stageplan-editor.css` (`.stage-block`, nové `.stage-block--problem`, `.stage-inspector__problems`)

**Interfaces:**
- Consumes: `toPrintRect`, `findPrintLayoutProblems`, `PrintLayoutProblems` (Task 4, `src/domain/stageplan/print/printLayout.ts`); `BoxSizeM`, `BoxSizesBySlot` (Task 5, `blockOps.ts`); `resolveEditorPrintState`, `EditorPrintState` (Task 5).
- Produces:

```ts
// blockPrint.ts
export type BlockPrint = {
  readonly box: StageplanPrintBox;
  readonly footprint: BoxSizeM;          // metry, pro kartu a ohraničení
  readonly footprintMm: PrintFootprintMm; // milimetry, pro toPrintRect
};
export type EditorPrintState = {
  readonly scale: PrintScale | null;
  readonly boxes: BoxSizesBySlot;
  readonly problems: PrintLayoutProblems; // bez geometrie { collisions: [], overhangs: [] }
};

// blockContent.ts
export function formatBoxSize(widthM: number, depthM: number): string; // dřív formatZone, výstup beze změny
export function describeBlockProblems(slot: StageplanBlockSlot, problems: PrintLayoutProblems): string[];

// StageBlockProps: + hasProblem: boolean
// BlockInspectorProps: printedZone → selectedPrint: BlockPrint | null; + problems: PrintLayoutProblems
// StageCanvasProps: + problems: PrintLayoutProblems
```

`resolveEditorPrintState.problems`: obdélníky jen pro bloky, kde `resolveBlockPrint` vrátil box (Ruling 7), `toPrintRect({ block, footprint: print.footprintMm, scale })`, pak `findPrintLayoutProblems({ rects, scale })`. **Layout se nemění** — funkce jen čte (spec „Po doražení geometrie se nic samo nepřesouvá").

`describeBlockProblems` vrací přesně tyto texty (Ruling 9), nejdřív kolize v pořadí párů, pak přesah:
- pro každý pár, který obsahuje `slot`: `` `Overlaps ${LABEL_BY_SLOT[other]}. Export will fail until they are moved apart.` ``
- je-li `slot` v `overhangs`: `"Reaches past the stage edge. Move it back onto the stage."`

- [ ] **Step 1: Napiš testy detekce a textů**

`blockPrint.test.ts`: v testu „returns no scale and no boxes without print geometry" (Task 5) změň očekávání na `{ scale: null, boxes: {}, problems: { collisions: [], overhangs: [] } }`. Do `describe("resolveEditorPrintState")` přidej:

```ts
it("reports colliding blocks from the same rectangles the export builds", () => {
  const state = resolveEditorPrintState({
    layout: {
      stage: null,
      blocks: [
        block({ slot: "guitar", centerXM: 6, centerYM: 4 }),
        block({ slot: "bass", centerXM: 6.2, centerYM: 4 }),
      ],
    },
    geometry: geometry([box({ slot: "guitar" }), box({ slot: "bass" })]),
  });

  expect(state.problems.collisions).toEqual([["guitar", "bass"]]);
});

it("flags a stored block that reaches past the stage edge", () => {
  const stored = block({ slot: "guitar", centerXM: 0.1, centerYM: 4 });
  const state = resolveEditorPrintState({
    layout: { stage: null, blocks: [stored] },
    geometry: geometry([box({ slot: "guitar" })]),
  });

  expect(state.problems.overhangs).toEqual(["guitar"]);
  // Jen označit — pozici smí změnit až gesto uživatele.
  expect(stored.centerXM).toBe(0.1);
});

it("skips blocks whose print box has not arrived", () => {
  const state = resolveEditorPrintState({
    layout: {
      stage: null,
      blocks: [
        block({ slot: "guitar", centerXM: 6, centerYM: 4 }),
        block({ slot: "bass", centerXM: 0, centerYM: 4 }),
      ],
    },
    geometry: geometry([box({ slot: "guitar" })]),
  });

  expect(state.problems).toEqual({ collisions: [], overhangs: [] });
});
```

`blockContent.test.ts`: `describe("formatZone")` → `describe("formatBoxSize")`, volání `formatBoxSize(2.8, 1.6)`, očekávání beze změny. Přidej:

```ts
describe("describeBlockProblems", () => {
  it("names the block it overlaps, from either side of the pair", () => {
    const problems = { collisions: [["drums", "bass"]] as const, overhangs: [] };
    expect(describeBlockProblems("bass", problems)).toEqual([
      "Overlaps DRUMS. Export will fail until they are moved apart.",
    ]);
    expect(describeBlockProblems("drums", problems)).toEqual([
      "Overlaps BASS. Export will fail until they are moved apart.",
    ]);
  });

  it("explains a box past the stage edge", () => {
    expect(
      describeBlockProblems("keys", { collisions: [], overhangs: ["keys"] }),
    ).toEqual(["Reaches past the stage edge. Move it back onto the stage."]);
  });

  it("says nothing about a block without a problem", () => {
    expect(
      describeBlockProblems("guitar", {
        collisions: [["drums", "bass"]],
        overhangs: ["keys"],
      }),
    ).toEqual([]);
  });
});
```

(Literál `[["drums", "bass"]] as const` je tu kvůli typu `readonly [slot, slot]`; pokud tsc hlásí nesoulad `readonly` n-tice s `ReadonlyArray<readonly [...]>`, otypuj `problems` jako `PrintLayoutProblems` a `as const` vynech.)

- [ ] **Step 2: Napiš testy komponent**

`packages/desktop/src/app/components/stageplan/StageBlock.test.tsx` (vzor `InputRowInspector.test.tsx:1-4`):

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { StageplanBlock } from "../../../../../../src/domain/model/types";
import { createStageScale } from "../../../../../../src/domain/stageplan/layout/scale";
import { StageBlock } from "./StageBlock";
import type { BlockPrint } from "./blockPrint";

/** 100 px na metr — čísla v markupu jdou přečíst z hlavy. */
const SCALE = createStageScale({ widthM: 12, depthM: 8 }, { widthPx: 1200, heightPx: 800 });

const BLOCK: StageplanBlock = {
  slot: "drums",
  centerXM: 6,
  centerYM: 4,
  widthM: 2.8,
  depthM: 1.6,
  rotationDeg: 0,
};

const PRINT: BlockPrint = {
  box: {
    slot: "drums",
    instrument: "Drums",
    header: "DRUMS",
    hasBandLeaderLine: false,
    inputBullets: ["Kick (1)"],
    monitorBullets: [],
    extraBullets: [],
    hasPowerBadge: false,
    powerBadgeText: "",
  },
  footprint: { widthM: 2, depthM: 1 },
  footprintMm: { widthMm: 26, heightMm: 13 },
};

function render(overrides: Partial<Parameters<typeof StageBlock>[0]> = {}) {
  return renderToStaticMarkup(
    <StageBlock
      block={BLOCK}
      scale={SCALE}
      isSelected
      print={PRINT}
      fontPx={11}
      hasProblem={false}
      onSelect={vi.fn()}
      onStartMove={vi.fn()}
      onStartRotate={vi.fn()}
      {...overrides}
    />,
  );
}

describe("StageBlock", () => {
  it("draws no zone outline and no resize handles, but keeps rotation", () => {
    const html = render();
    expect(html).not.toContain("stage-block__zone");
    expect(html).not.toContain("stage-block__handle");
    expect(html).not.toContain("Resize");
    expect(html).toContain('aria-label="Rotate block"');
    expect(html).toContain("--card-w:200px");
  });

  it("marks a block with a problem", () => {
    expect(render({ hasProblem: true })).toContain("stage-block--problem");
    expect(render({ hasProblem: false })).not.toContain("stage-block--problem");
  });

  it("draws a header-only card while the print box is missing", () => {
    const html = render({ print: null });
    expect(html).toContain("DRUMS");
    expect(html).not.toContain("--card-w");
    expect(html).not.toContain("--card-h");
    // Zóna 2,8 m by při 100 px/m dala 280 px — nesmí se objevit nikde.
    expect(html).not.toContain("280px");
    expect(html).not.toContain("stage-block__body");
  });
});
```

Ověř tvar `StageplanPrintBox` proti `src/domain/pipeline/pdf/buildPdfStageplanPrintModel.ts:23` (vzor literálu je `blockPrint.test.ts:38-51`); kdyby se lišil, uprav literál, ne typ. React serializuje CSS proměnné do `style` jako `--card-w:200px` — kdyby výstup měl mezeru (`--card-w: 200px`), uprav očekávání, ne komponentu.

`packages/desktop/src/app/components/stageplan/BlockInspector.test.tsx`:

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { StageplanBlock } from "../../../../../../src/domain/model/types";
import { BlockInspector } from "./BlockInspector";
import type { BlockPrint } from "./blockPrint";

const GUITAR: StageplanBlock = {
  slot: "guitar",
  centerXM: 2.6,
  centerYM: 5.5,
  widthM: 2.7,
  depthM: 1.4,
  rotationDeg: 0,
};

const PRINT: BlockPrint = { /* tvar jako v StageBlock.test.tsx, slot "guitar" */
  box: { slot: "guitar", instrument: "Guitar", header: "GUITAR", hasBandLeaderLine: false, inputBullets: [], monitorBullets: [], extraBullets: [], hasPowerBadge: false, powerBadgeText: "" },
  footprint: { widthM: 1.9, depthM: 1.2 },
  footprintMm: { widthMm: 25, heightMm: 16 },
};

function render(problems = { collisions: [], overhangs: [] }) {
  return renderToStaticMarkup(
    <BlockInspector
      blocks={[GUITAR]}
      selectedSlot="guitar"
      selectedPrint={PRINT}
      problems={problems}
      onSelect={vi.fn()}
      onRotateBy={vi.fn()}
      onReset={vi.fn()}
    />,
  );
}

describe("BlockInspector", () => {
  it("shows the printed box size and no zone", () => {
    const html = render();
    expect(html).toContain("1.9 m × 1.2 m");
    expect(html).not.toContain("ZONE");
    expect(html).not.toContain("2.7 m");
  });

  it("explains the problem of the selected block", () => {
    expect(
      render({ collisions: [["guitar", "bass"]], overhangs: [] }),
    ).toContain("Overlaps BASS. Export will fail until they are moved apart.");
  });
});
```

(Parametr `render` otypuj jako `PrintLayoutProblems` z `../../../../../../src/domain/stageplan/print/printLayout`, jinak `[]` vyjde jako `never[]` a druhý test neprojde typovou kontrolou.)

- [ ] **Step 3: Ověř, že testy padají**

Run: `npx vitest run packages/desktop/src/app/components/stageplan`
Expected: FAIL — `describeBlockProblems`/`formatBoxSize` neexistují, `problems` v `resolveEditorPrintState` chybí, `StageBlock` nezná `hasProblem` a kreslí `--card-w` i bez printu z zóny (`280px`), `BlockInspector` ukazuje `ZONE`.

- [ ] **Step 4: Implementuj čisté funkce**

- `blockPrint.ts`: `BlockPrint.footprintMm` (v `resolveBlockPrint` vrať i milimetrovou stopu, kterou už počítá), `EditorPrintState.problems` a jejich výpočet podle *Interfaces*. Bez `scale` → `{ collisions: [], overhangs: [] }`.
- `blockContent.ts`: přejmenuj `formatZone` → `formatBoxSize`; přidej `describeBlockProblems` (texty z *Interfaces*, `LABEL_BY_SLOT` pro jméno druhého bloku).

- [ ] **Step 5: Implementuj komponenty a CSS**

- `StageBlock.tsx`: prop `hasProblem: boolean`. Geometrie (Ruling 8): `"--card-cx": \`${scale.toPx(block.centerXM)}px\``, `"--card-cy": \`${scale.toPx(block.centerYM)}px\``, `"--block-rot"`, `"--block-font"` jako dnes; `"--card-w"`/`"--card-h"` **jen** když `print !== null` (`scale.toPx(print.footprint.widthM / depthM)`), jinak klíče vůbec nevzniknou. Žádné čtení `block.widthM`/`block.depthM`. Třída `stage-block--problem` při `hasProblem`. Bez `print` karta ukazuje jen hlavičku (`LABEL_BY_SLOT[block.slot]`) — `stage-block__rotation` se v tom stavu nekreslí (spec R2 „jen jako hlavička"); úchyt rotace u vybraného bloku zůstává. Doc komentář komponenty: karta je tištěný box, umisťuje se středem; bez tiskové geometrie jen hlavička, zóna jako náhradní rozměr ne (spec R2).
- `stageplan-editor.css` (`.stage-block`, `:122-147`): `left: var(--card-cx); top: var(--card-cy); width: var(--card-w, auto); height: var(--card-h, auto); transform: translate(-50%, -50%) rotate(var(--block-rot));` (`transform-origin: center` ponech). Nové:
  - `.stage-block--problem { outline: 2px dashed var(--color-danger-solid); outline-offset: 2px; }` s komentářem: přesně podmínky, na kterých export spadne nebo box vyčnívá (R5).
  - `.stage-inspector__problems { display: grid; gap: var(--sp-2); margin: 0; padding: 0; list-style: none; font: var(--sp-mono-xs); color: var(--sp-danger-dark); }` s komentářem: editor je tmavý v obou tématech, proto přímo tmavý token (`--sp-danger-dark`, `packages/desktop/src/styles/primitives.css:70`), ne `--color-danger-text`, který se ve světlém tématu přepne na tmavou červenou.
- `BlockInspector.tsx`: props z *Interfaces*; smaž řádek `ZONE`; řádek `PRINTED` z `selectedPrint` přes `formatBoxSize` (popisek `PRINTED` beze změny); pod ním, je-li `describeBlockProblems(selected.slot, problems)` neprázdné, `<ul className="stage-inspector__problems">` s `<li>` na každý text (klíč = text; texty jednoho bloku jsou unikátní).
- `StageCanvas.tsx`: prop `problems: PrintLayoutProblems`; `<StageBlock … hasProblem={describeBlockProblems(block.slot, problems).length > 0} />`.
- `StagePlanEditorPage.tsx`: `printedZone` → `selectedPrint` (výpočet beze změny, `resolveBlockPrint`); `<StageCanvas … problems={editorPrint.problems} />`, `<BlockInspector … selectedPrint={selectedPrint} problems={editorPrint.problems} />`.

- [ ] **Step 6: Ověř, že testy procházejí**

Run: `npx vitest run packages/desktop/src/app/components/stageplan`
Expected: PASS.

- [ ] **Step 7: Ověř, že zónu nic nečte**

Run: `grep -rnE "\.(widthM|depthM)\b" src/domain/stageplan src/infra/pdf/sections packages/desktop/src/app/components/stageplan packages/desktop/src/app/pages/StagePlanEditorPage.tsx --include=*.ts --include=*.tsx --exclude=*.test.ts --exclude=*.test.tsx | grep -vE "(stage|area|plan|to|from|box|footprint|raw|NOMINAL_STAGE|\])\.(widthM|depthM)"`
Expected: žádný výstup. Každý řádek, který přesto vyjde, posuď: povolené čtení zóny je **jen** v `normalizeLayout.ts` a `defaultLayout.ts` (Global Constraints); jiné je chyba tohoto plánu a patří do reportu.
Run: `grep -rnE "formatZone|printedZone|--card-[xy]\b" src packages/desktop/src`
Expected: žádný výstup.

- [ ] **Step 8: Plná kontrola**

Run: `npm test` → `Tests  3 failed | 1598 passed (1601)`, `Test Files  3 failed | 193 passed (196)`.
Run: root tsc → exit 0; desktop tsc → 14 baseline chyb.
Lint: recept nad upravenými soubory; nové `StageBlock.test.tsx`, `BlockInspector.test.tsx` čisté.
Run: `cd packages/desktop && npx vite build; cd ../..` → build projde (hlídá CSS a importy, které tsc nevidí).

- [ ] **Step 9: Commit (jen se souhlasem člověka)**

```bash
git add packages/desktop/src/app/components/stageplan/blockPrint.ts packages/desktop/src/app/components/stageplan/blockPrint.test.ts packages/desktop/src/app/components/stageplan/blockContent.ts packages/desktop/src/app/components/stageplan/blockContent.test.ts packages/desktop/src/app/components/stageplan/StageBlock.tsx packages/desktop/src/app/components/stageplan/StageBlock.test.tsx packages/desktop/src/app/components/stageplan/BlockInspector.tsx packages/desktop/src/app/components/stageplan/BlockInspector.test.tsx packages/desktop/src/app/components/stageplan/StageCanvas.tsx packages/desktop/src/app/pages/StagePlanEditorPage.tsx packages/desktop/src/styles/features/stageplan-editor.css
git commit -m "feat(stageplan): mark printed boxes that overlap or leave the stage"
```

### Task 7: Rozvržení stránky editoru

Spec R6. Cíl: při libovolné šířce okna od minimální šířky aplikace (`minWidth: 1120`, `packages/desktop/src-tauri/tauri.conf.json:18`) je pravý panel celý vidět a plocha se zmenší; lišta se zalomí, ale nevyjede z okna. **Příčina je neověřená hypotéza** — tenhle task ji nejdřív potvrdí nebo vyvrátí, teprve pak mění CSS. Výška je mimo cíl (Ruling 15).

**Hypotéza ze specu, převedená na CSS (stav `a87b925`):**
- `.stage-editor__body` má `grid-template-columns: 1fr 296px` (`packages/desktop/src/styles/features/stageplan-editor.css:76-80`). `1fr` znamená `minmax(auto, 1fr)`, takže sloupec plochy nejde užší než min-content `.stage-canvas-frame` = šířka `.stage-canvas` (`width: var(--stage-w)`, `:89-92`) + padding rámu (`:82-87`).
- `.stage-editor` má `overflow: hidden` (`:5-13`), takže co grid vytlačí doprava (inspektor, `:290-296`), se ořízne.
- `useStageViewport` (`packages/desktop/src/app/components/stageplan/useStageViewport.ts:12-29`) měří `contentRect` rámu přes `ResizeObserver`; rám je ale aspoň tak široký jako plocha, kterou z té míry sám spočítal — po zúžení okna se plocha nezmenší (zpětná vazba).
- `.stage-toolbar` (`:24-30`) a `.stage-toolbar__meta` (`:37-45`) jsou flex bez `flex-wrap`, takže meta údaje při úzkém okně vyjedou ven.

**Files:**
- Modify: `packages/desktop/src/styles/features/stageplan-editor.css` (jen pravidla `.stage-toolbar`, `.stage-toolbar__meta`, `.stage-editor__body`, `.stage-canvas-frame`, případně `.stage-editor` — a jen ta, která měření potvrdí)
- Scratch (mimo repo): `$SCRATCH/r6/repro.html`, `$SCRATCH/r6/measure.ts`

**Interfaces:**
- Consumes: hotové Tasky 2–6 (lišta už nemá `NARROWEST ZONE`, karta se umisťuje středem).
- Produces: žádné nové symboly.

- [ ] **Step 1: Postav reprodukci se skutečným CSS**

`$SCRATCH/r6/repro.html`: `<link rel="stylesheet" href="file:///<abs>/packages/desktop/src/styles/app.css">` (soubor importuje celé CSS aplikace, `app.css:1-26`) a kostra DOM s třídami, jaké vykreslí `AppShell.tsx:27-30` a `StagePlanEditorPage.tsx` (`app-window` → `main.app-shell` → `div.stage-editor` → `div.stage-toolbar` s `stage-toolbar__tabs`, `stage-snap`, `stage-toolbar__meta` obsahujícím `SCALE 13.1 mm/m` a `div.stage-size` se dvěma `input.stage-size__input` → `div.stage-editor__body` s `div.stage-canvas-frame > div.stage-canvas` a `aside.stage-inspector` → `div.stage-footer`). `.stage-canvas` dostane inline `--stage-w`/`--stage-h` jako po načtení v širokém okně (např. `1040px` × `693px`, tj. 12 × 8 m při ~86,7 px/m), protože právě ta hodnota se po zúžení nepřepočítá.

`$SCRATCH/r6/measure.ts`: `launchPdfBrowser()` z `src/infra/pdf/pdf.ts:146` (import absolutní cestou `file:///…`), `page.setViewport({ width, height: 720 })` pro šířky **1120, 1400, 1920**, `page.goto(file URL)`, a pro každou šířku vypiš `getBoundingClientRect()` prvků `.stage-editor`, `.stage-canvas-frame`, `.stage-canvas`, `.stage-inspector`, `.stage-toolbar`, `.stage-toolbar__meta`. Spusť `node --import tsx "$SCRATCH/r6/measure.ts"` z kořene repa (skript do souboru, ne do heredocu).

- [ ] **Step 2: Rozhodni o hypotéze (gate)**

Hypotéza je **potvrzená**, když při šířce 1120: `inspector.right > editor.right` (panel uříznutý) **a** `canvasFrame.width ≥ canvas.width` (sloupec drží min-content plochy); pro lištu, když `toolbarMeta.right > toolbar.right`. Do reportu opiš naměřená čísla pro všechny tři šířky.

Jestli se dá spustit aplikace (`npm run tauri:dev` a devtools), je to silnější důkaz — pak stačí screenshot / čísla z devtools při okně 1120 px a reprodukce je jen doplněk. Subagent bez přístupu k oknu použije reprodukci.

**Vyvrátí-li měření hypotézu** (panel se vejde, nebo se uřízne z jiného důvodu), CSS **neměň**: zastav task, do reportu dej čísla a co místo toho vidíš, a čekej na rozhodnutí člověka.

- [ ] **Step 3: Oprav jen to, co měření potvrdilo**

Pro potvrzený panel:
- `.stage-editor__body`: `grid-template-columns: minmax(0, 1fr) 296px;` — sloupec plochy smí jít pod min-content obsahu.
- `.stage-canvas-frame`: `min-width: 0; overflow: hidden;` — rám má šířku podle sloupce, ne podle plochy, takže `useStageViewport` měří dostupné místo a smyčka se přeruší.

Pro potvrzenou lištu:
- `.stage-toolbar`: `flex-wrap: wrap;`
- `.stage-toolbar__meta`: `flex-wrap: wrap; min-width: 0;`

Každé změněné pravidlo dostane krátký komentář s důvodem (vzor komentářů v souboru, např. `:135`, `:142`). `useStageViewport.ts` se nemění, pokud měření po opravě (Step 4) neukáže, že rám dál roste s plochou — pak to napiš do reportu a nech rozhodnout člověka.

- [ ] **Step 4: Ověř opravu stejnou reprodukcí**

Spusť `measure.ts` znovu (repro linkuje živé `app.css`, takže vidí opravu).
Expected pro 1120, 1400 i 1920: `inspector.right ≤ editor.right` a `inspector.width` = 296 px + border; `canvasFrame.right ≤ inspector.left`; `toolbarMeta.right ≤ toolbar.right` (při 1120 se meta smí zalomit na další řádek). Dál při 1120: `canvasFrame.width < canvas.width` — to je očekávané (plocha z širokého okna je v reprodukci zmražená; v aplikaci ji `ResizeObserver` hned přepočítá na šířku rámu).

- [ ] **Step 5: Plná kontrola**

Run: `npm test` → beze změny proti Tasku 6 (`Tests  3 failed | 1598 passed (1601)`).
Run: desktop tsc → 14 baseline chyb; `cd packages/desktop && npx vite build; cd ../..` → projde.
Lint recept nad `stageplan-editor.css` → žádný nový nález.

- [ ] **Step 6: Commit (jen se souhlasem člověka)**

```bash
git add packages/desktop/src/styles/features/stageplan-editor.css
git commit -m "fix(stageplan): keep the editor panel and toolbar inside the window"
```

---

## Ruční ověření (dělá člověk)

Šest kontrol ze specu („Ověření", ruční průchod). Dělá je člověk v běžící aplikaci (`npm run tauri:dev`) po Tasku 7. Výsledek každé zapiš (OK / co se stalo). Žádná kontrola nesmí přepsat data jinak než gestem a uložením, které sám udělá.

1. **Hlavička horního boxu.** Otevři `03 STAGE PLAN` projektu s bicími. Táhni box bicích k horní hraně pódia, co nejvýš to jde. Očekávání: celá hlavička (nástroj, jméno, případně řádek `BANDLEADER`) je vidět; box se zastaví hranou o horní hranu pódia, nevyjede za ni.
2. **Otočený box u hrany.** Vyber box u boční hrany, otoč ho úchytem ↻ nebo tlačítky v inspektoru o 45° a 90°. Očekávání: žádný roh nevyjede za hranu; když by vyjel, box se posune dovnitř.
3. **Bez zóny.** Vyber libovolný box. Očekávání: nikde není přerušovaný obrys zóny ani osm úchytů velikosti; zůstal jen úchyt rotace a údaj ve stupních. Inspektor ukazuje `PRINTED`, neukazuje `ZONE`. Lišta ukazuje `SCALE … mm/m` bez `NARROWEST ZONE`.
4. **Překryv.** Přetáhni dva boxy přes sebe. Očekávání: oba mají výrazný přerušovaný obrys; v inspektoru vybraného je `Overlaps <BLOK>. Export will fail until they are moved apart.` Pokračuj na PDF náhled/export. Očekávání: export selže s hláškou `Stageplan print collision: … Blocks overlap on paper — rearrange them in the editor.` Pak boxy rozdělej, obrys zmizí, export projde.
5. **Panel a lišta.** Zmenši okno na minimální šířku (1120 px), pak ho roztáhni na celou obrazovku. Očekávání: v obou případech je panel SELECTED BLOCK / BLOCKS ON STAGE celý vidět, plocha se zmenší/zvětší a meta údaje v liště (měřítko, rozměr pódia) nejsou uříznuté (smí se zalomit).
6. **Starý projekt s roztaženou zónou.** Vezmi projekt uložený před touto změnou, ideálně takový, kde byla zóna roztažená nebo box u hrany (zálohu JSONu si udělej mimo scratchpad sám). Otevři editor, nic nehýbej, odejdi. Očekávání: editor nehlásí neuložené změny, soubor projektu se nezměnil (`git diff`/porovnání se zálohou), box, který podle starých dat přesahuje hranu, je označený a srovná se prvním pohybem; export projde, pokud se boxy nepřekrývají (přesah do 20 cm export toleruje).

## Self-review (provedeno při psaní plánu, 2026-11-29)

**Pokrytí specu.**
- R1 (pole zůstávají, komentář v typu, zrušit `resizeBlockTo`/`ZoneHandle`/`MIN_ZONE_M`/`narrowestZoneSlot`) → Task 2 (resize, typ), Task 3 (`narrowestZoneSlot`).
- R2 (box uvnitř pódia vč. rotace, rozměr parametrem, box větší než pódium vystředit, bez geometrie jen střed, žádný přepočet při otevření) → Task 5; karta jen jako hlavička → Task 6.
- R3 (měřítko bez zóny, tolerance zůstává, `PrintScaleBlock` bez zóny, toolbar bez `NARROWEST ZONE`) → Task 3 (+ Ruling 1, 2).
- R4 (každý překryv chybou, výjimka mizí, overflow kontrola zůstává, dva testy přepsané) → Task 4 (+ Ruling 14).
- R5 (bez obrysu a úchytů → Task 2; inspektor bez zóny, značka a vysvětlení, sdílená detekce → Task 4 + 6; undo/redo/snap/dirty beze změny, gesto resize pryč → Task 2, 5).
- R6 → Task 7 s gate na ověření hypotézy.
- Rozhodnutí stavitele: tolerance v měřítku (Task 3, 5), značka překryvu (Task 6), editor bez tolerance (Task 5), různé meze (Task 4 `overhangs` vs. union bbox), `rescaleForStage` podle boxu (Task 5), dirty bez zóny (Task 2), nic se samo nepřesouvá (Task 5 Step 4, Task 6 test), sdílená stavba obdélníku (Task 4).
- Ověření: unit testy domény (Task 3–5), PDF testy + smoke (Task 4), delta baseline (Global Constraints, každý task), ruční průchod (sekce výše).

**Konzistence typů.** `BoxSizeM`/`BoxSizesBySlot` (Task 5) → `BlockPrint.footprint`, `EditorPrintState.boxes`, `useBlockDrag`, `StageCanvas`, `rescaleForStage`. `PrintLayoutProblems` (Task 4) → `EditorPrintState.problems`, `describeBlockProblems`, `BlockInspector`, `StageCanvas` (Task 6). `resolvePrintScale({ stage, area })` (Task 3) → `stageplan.ts`, `resolveEditorPrintState` (Task 5), testy. `EditorPrintState` roste v Tasku 6 o `problems`; test z Tasku 5 se v Tasku 6 Step 1 upravuje.

**Mezistavy.** Každý task mění doménovou signaturu spolu se všemi volajícími (tabulky spotřebitelů z grepu), takže po každém tasku je desktop tsc na baseline a `npm test` zelený vůči baseline. Task 2 nechává do Tasku 5 ohraničení nad zónou a do Tasku 6 fallback karty na zónu — obojí je chování z `a87b925`, ne nový stav.

**Ověřeno jen sondou** (skript ve scratchpadu při psaní plánu, ne testem): bez rezervy měřítka a bez výjimky zón se výchozí rozmístění 5 i 6 bloků (nominál 12 × 8 m, plné boxy z `stageplan.regression.test.ts`), 5 bloků na 8 × 5 m a „pushed guitar" (střed 1,15 m) nepřekrývají a nepřesahují pódium. Rozhodne `npm test` v Taskách 3 a 4.

**Co plán neví.** Které reálné projekty v `%APPDATA%/StagePilot/projects` po R4 přestanou jít exportovat (dřív je kryla výjimka zón) — ukáže smoke v Tasku 4, Step 8. Příčina R6 — rozhodne Task 7, Step 2.
