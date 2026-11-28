---
type: Design
title: "Odebrání z vokálních overlays na 01 LINEUP"
description: "Oprava dvou chyb vokálních overlays projektu: vyřazená lead vokalistka ze sekce vocs zůstává v sestavě a padá do BACK VOCS, a zpívajícího člena sestavy nejde z BACK VOCS odebrat."
tags: [lineup, overlays, vocals, project]
generated:
  by: claude/opus-5-5
  at: 2026-11-27T00:00:00+01:00
status: draft
audience: [developers, agents]
---
# Odebrání z vokálních overlays na 01 LINEUP

**Datum:** 2026-11-27
**Předchůdce:** commit `4aaa8ae` (back vokály jako derivace z capability)
**Stav:** rozhodnutí uživatele zapsána 27. 11. 2026, spec jde do plánu. Samostatná oprava
na vlastní větvi z `main`, nezávislá na editoru muzikanta.

## Rozhodnutí uživatele (27. 11. 2026)

1. **R1 platí i na obrazovce `02 INPUTS`: ano.** Jedna sdílená funkce pro 01 i 02. Kód na 02
   dnes výslovně drží opak: „Odebraný vokalista ze sestavy nemizí"
   (`inputsOverlayEditor.ts:177-181`), přibíjí to test `applyVocalOverlaySelection > leaves
   the lineup slot in place when a vocalist is removed from the overlay`
   (`inputsOverlayEditor.test.ts:196`) a kontrakt v `uiDocumentContract.test.ts:646-686`.
   Tohle pravidlo, jeho komentář i oba testy se touto opravou záměrně přepisují. Důvod: jinak
   02 vyrobí slot `vocs`, který 01 nezobrazí (filtr `ProjectSetupPage.tsx:988`) a PDF
   nevytiskne, tedy neviditelného člena sestavy.
2. **Varianta B** (viz „Přístupy"). Přijatá cena: projekt, jehož uložené `backVocals`
   neobsahuje některého zpívajícího člena sestavy, se při otevření už sám nedoplní.
3. **Necommitnutá změna `deriveVocalOverlaysFromLineup`** (zachování pořadí předchozího
   výběru, `git diff` téže funkce a dvou testů) se samostatně necommituje a vejde do této
   opravy. Tím je potvrzeno i přepsání původního pravidla „pořadí sestavy": tvar „ponechaný
   výběr v uloženém pořadí + připojení nových za něj" zůstane, změní se jen to, kdo je
   „nový" (R4). Změna leží v pracovním stromu větve `feat/musician-editor`; plán musí říct,
   jak se dostane na větev opravy.

### Dodatek po přečtení plánu (27. 11. 2026)

4. **Přesun necommitnuté změny na větev `fix/vocal-overlay-removal` (plán, Task 1 Step 2):
   potvrzeno.** Provede se při exekuci, ne dřív.
5. **Spec a plán se commitnou na větev opravy** samostatným commitem po posledním tasku.
   `docs/superpowers/specs/index.md` do něj nepatří (nese řádek editoru muzikanta).
6. **Odebrání z BACK VOCS vyřadí vokalistku i ze slotu `vocs`:** nové pravidlo R9. Důvod:
   bez něj oprava nechá otevřenou sousední cestu k neviditelnému členovi sestavy (plán,
   „Rozpory se specem", bod 2).
7. **R4, věta „Odchod ze sestavy dál maže z lead i back": potvrzeno jako změna chování.**
   Na 01 se dnes lead odebraný z nástrojového slotu při uložení do sestavy vrátí (plán,
   „Rozpory se specem", bod 1). Po opravě z lead vypadne.

8. **Kapelník a talkback odebrané vokalistky se přepočítají na 01 i 02, talkback spadne na
   kapelníka:** R7 přepsáno. Důvod: 02 dosud ze sestavy nikoho neodebírala a `bandLeaderId`
   ani `overlays.talkback` nezapisuje, takže by po R1/R9 zůstaly ukazovat mimo sestavu a PDF
   by tiše ztratilo řádek BANDLEADER i talkback řádek.

## Kontext — ověřeno 27. 11. 2026 čtením kódu

- Back vokály na 01 se počítají při každém renderu: `applyDerivedVocalOverlays` v `useMemo`
  (`ProjectSetupPage.tsx:624-638`) → `deriveVocalOverlaysFromLineup`, kde je způsobilý každý
  člen sestavy, který umí zpívat a není lead (`deriveVocalOverlaysFromLineup.ts:52-64`).
  Uložený výběr tedy nic nevyřadí. Komentář `resolveMusicianHasVocalCapability.ts:14-19`
  to říká přímo: ruční výběr v `Change back vocals` derivaci na 01 nepřežije.
- Ruční výběr neprojde ani opačným směrem: nezpívající člen přidaný v modálu (back kandidáti
  zahrnují i nezpívající členy sestavy, `resolveVocalOverlayEditorModel.ts:131-133`)
  z derivace vypadne na `canSing`.
- Uložení v modálu LEAD i BACK volá `ensureMusiciansInLineup` (`ProjectSetupPage.tsx:1394-1403`,
  `1433-1442`), které jen přidává (`ensureMusiciansInLineup.ts:38-55`). Eliška tak po vyřazení
  z lead zůstane ve slotu `vocs`, umí zpívat, a derivace ji zařadí do back.
- **Zablokovaný stav:** modál LEAD dostává `disabledSelectedIds={selectedBackVocalIds}`
  (`ProjectSetupPage.tsx:1386`) a zakázaného kandidáta nejde zaškrtnout
  (`ChangeLeadVocsModal.tsx:74`). Protože derivace dá do back každého zpívajícího ne-leada,
  nejde na 01 povýšit na lead žádného zpívajícího člena sestavy. Eliška se nevrátí ani do
  lead. Oprava bodu 2 tohle odblokuje.
- Baseline dirty-trackingu se staví z derivovaného stavu (`ProjectSetupPage.tsx:462-477`),
  takže otevření projektu neoznačí jako neuložený, i když se uložený a zobrazený výběr liší.
- **Obrazovka 02 derivaci nepoužívá.** Ukládá výběr z modálu přímo
  (`inputsOverlayEditor.ts:183-208`, volání `ProjectInputsPage.tsx:1288-1306`). Odebrání
  z back na 02 se tedy uloží, ale 01 dotyčného při otevření znovu ukáže a při nejbližším
  uložení z 01 zapíše zpět.
- **PDF čte uložený stav, ne derivaci:** `resolveCanonicalOverlayAssignments` bere
  `project.overlays[role]` průnikem se sestavou (`resolveProjectAudioAssignments.ts:73-82`,
  volá `resolveEffectiveProjectState.ts:141-150`). Dnes tedy 01 může ukazovat jiné back
  vokály, než vytiskne PDF, dokud uživatel na 01 neuloží.
- Editor kapely odebrání z back vocs **už umí**: `removeBackVocal` nastaví
  `backVocalsTouched` (`bandFormModel.ts:257-267`) a derivace slouží jen k předvyplnění
  bez předchozího výběru (`bandFormModel.ts:166-176`). Nový projekt dostane back vokály
  kapely tak, jak jsou uložené (`canonicalProject.ts:21-35`). Na 01 je pak derivace přepíše.
- Rust tvar projektu nezná: `save_project` JSON jen parsuje kvůli jménu souboru a zapíše
  řetězec beze změny (`lib.rs:1429-1442`), `read_project` vrací surový text
  (`lib.rs:1403-1417`). `normalize_default_overlays` (`lib.rs:117-196`) se týká jen kapely.

## Cíl

Na 01 jde z BACK VOCS odebrat kohokoli a odebrání přežije uložení i otevření. Vyřazená lead
vokalistka ze sekce `vocs` zmizí ze sestavy. Nově přidaný zpívající člen sestavy se do
BACK VOCS dostane sám. Tvar uloženého projektu se nemění.

### Mimo rozsah

- Editor kapely a tvar souboru kapely (odebrání tam funguje, viz Kontext).
- PDF pipeline, CLI a Rust: čtou uložené `overlays`, nic se u nich nemění.
- Pořadí vokálů v PDF (`vocalOrderRank` v `buildDocument`).
- Zachování `presetOverride` vyřazené vokalistky pro případ návratu (slot zaniká celý).

### Čemu se vyhnout

- Druhý seznam, který musí 01 i 02 držet v souladu s `backVocals` (proto ne varianta A).
- Derivace při renderu nebo při otevření projektu, která mění uložený výběr.
- Zápis `presetOverride` na vokální slot (`inputsOverlayEditor.ts:169-175`).

## Přístupy

**B. Uložené `backVocals` je zdroj pravdy, doplňuje se jen při události (zvoleno uživatelem).**
Render ani otevření projektu back vokály nepřepočítávají, jen je protnou se sestavou a odečtou
lead. Zpívající člen se do back připojí ve chvíli, kdy do sestavy přibude, nebo když přestane
být lead a v sestavě zůstane. Tvar JSON beze změny. Projekty uložené dnes se načtou stejně,
jen bez „samoopravy" při otevření (rozhodnutí 2). Sjednotí to 01 se 02 i s editorem kapely, které
uložený výběr už respektují.

**A. Seznam vyřazených vedle overlays (zamítnuto).** Například
`overlays.backVocalsExcluded: string[]`, derivace = způsobilí minus vyřazení. **Mění tvar
uloženého projektu** (aditivně; starý soubor bez klíče = prázdný seznam). Cena: dva seznamy,
které musí udržovat 01 i 02; `buildCanonicalProjectFromSetupState` skládá `overlays` znovu
jen z lead, back a talkback (`canonicalProject.ts:120-134`), takže by nový klíč při každém
uložení z 01 smazal, dokud se tam nepřidá. Doména ho při normalizaci zahodí
(`normalizeProject.ts:183-187`), což je správně, ale je to další místo, které o klíči musí
„nevědět" záměrně. Nezpívající člen přidaný ručně by dál z derivace vypadával.

**C. Zrušit derivaci úplně (zamítnuto).** Nově přidaný zpívající člen by do back nepřibyl,
porušuje požadavek (a).

## Pravidla

### R1 — Vyřazená lead ze sekce `vocs` opouští sestavu *(uživatel)*

Při uložení LEAD VOCS: kdo byl lead a už není, a v sestavě sedí na slotu role `vocs`, se z
`lineup.vocs` odebere. Do back se nepřidá. Jestli ho uživatel chce jako back, vybere ho v BACK
VOCS; tam je kandidátem jako zpěvák z katalogu (*neověřeno*, viz níže) a `ensureMusiciansInLineup`
ho vrátí do `vocs`.

### R2 — Vyřazená lead na nástrojovém slotu zůstává *(návrh)*

Kdo byl lead a sedí na slotu jiné role (hraje), v sestavě zůstane. Když umí zpívat, připojí se
na konec back vokálů (zachovává dnešní výsledek). Odebrat ho jde podle R3.

### R3 — Odebrání z BACK VOCS přežije *(uživatel)*

Výběr uložený z modálu BACK VOCS na 01 je konečný: render ani otevření projektu do něj
nikoho nevrátí. Platí pro zpívající i nezpívající členy.

### R4 — Kdy se do back připojuje automaticky *(návrh)*

Jen při změně sestavy na 01: zpívající muzikanti, kteří v sestavě před změnou nebyli a nejsou
lead, se připojí za stávající výběr v pořadí sestavy (tvar z necommitnuté změny). Plus R2.
Odchod ze sestavy dál maže z lead i back. Funkce zůstává čistá v `src/domain/project/` a dostane
předchozí i novou sestavu; volají ji všechny cesty, které na 01 mění sestavu (`setRoleSlots`,
`ProjectSetupPage.tsx:851-861`; úplný výčet viz Tvrzení k ověření).

### R5 — Otevření projektu *(návrh)*

Uložené `backVocals` ∩ sestava − lead, v uloženém pořadí. Projekt bez klíče
`overlays.backVocals` (`parsedHasBackOverlay`, `ProjectSetupPage.tsx:303`) dostane jednorázově
plnou derivaci jako dnes. Baseline se staví stejnou funkcí, takže otevření nic neoznačí jako
neuložené.

### R6 — Reset to defaults *(návrh)*

Zůstává `lineup`, lead a back podle kapely (`ProjectSetupPage.tsx:1353-1362`). Nově se back
z kapely už nepřepíše derivací, takže reset dá přesně výběr kapely. Sestava kapely má v `vocs`
právě lead vokály (`buildBandFromDraft.ts:77-78, 113`), R1 se tu neuplatní.

### R7 — Kapelník a vlastník talkbacku *(uživatel, přepsáno 27. 11. 2026, rozhodnutí 8)*

Když odebrání podle R1 nebo R9 vyřadí ze sestavy kapelníka nebo vlastníka talkbacku
(po odebrání už nesedí na žádném slotu), přepočítají se oba, na 01 i 02 stejnou sdílenou
funkcí. Bez blokace a bez varování.

- **Kapelník** se vrátí na kapelního, kontakt nebo prvního člena sestavy
  (`resolveBandLeaderId`, `projectRules.ts:464-486`). Na 02 to znamená, že uložení nově
  zapisuje i `project.bandLeaderId`; pole v JSON projektu už existuje, tvar se nemění.
- **Talkback** spadne na nově určeného kapelníka, i když ho uživatel dřív vybral výslovně
  (`overlays.talkback` v režimu `assigned`). Zůstane výslovně přiřazený, jen jinému
  vlastníkovi. Když v sestavě nezbude nikdo, je to `none`.
- Kdo vypadl z vokálů, ale dál sedí na nástrojovém slotu, v sestavě zůstává a kapelníkem
  i vlastníkem talkbacku je dál.
- Spouští to jen událost uložení výběru, stejně jako R9. Render ani otevření projektu
  uložené hodnoty nepřepisují.

Ověřeno 27. 11. 2026 na `main`: dnes na 01 `applyState` kapelníka přepočítá, ale talkback
s výslovným výběrem nechá beze změny (`ProjectSetupPage.tsx:248-250`); 02 nezapisuje ani
jedno (`ProjectInputsPage.tsx:171-182`). Doména vlastníka mimo sestavu bere jako žádný
talkback (`resolveProjectAudioAssignments.ts:123-131`) a kapelníka mimo sestavu jako
žádný řádek BANDLEADER (`buildPdfStageplan.ts:36`). Odebrání slotu v editoru přiřazení na
01 (mimo R1/R9) se touto opravou nemění.

### R8 — Obrazovka 02 *(uživatel)*

`applyVocalOverlaySelection` volá totéž odebrání jako R1, stejnou sdílenou funkcí jako 01.
02 jinak derivaci nepotřebuje, R3 tam platí už dnes.

### R9 — Vokalistka odebraná z BACK VOCS opouští slot `vocs` *(uživatel, dodatek 27. 11. 2026)*

Při uložení BACK VOCS: kdo byl v back a už není, není ani v novém lead, a v sestavě sedí na
slotu role `vocs`, se z `lineup.vocs` odebere. Zrcadlí R1 a platí na 01 i 02 stejnou sdílenou
funkcí (R8). Nástrojový slot téhož muzikanta zůstává; odebrání z back u člena, který jen
hraje, sestavu nemění (R3).

- Spouští ho jen událost uložení výběru. Render ani otevření projektu sloty `vocs` nečistí,
  takže projekt, který už dnes má ve `vocs` někoho mimo lead i back, se sám nezmění.
- Kdo se v témže uložení přesune z back do lead (na 02 jde lead i back jedním uložením),
  slot si nechá. Stejně jako u R1 rozhoduje výsledný stav: mimo lead i mimo back.
- Kapelník a vlastník talkbacku podle R7.
- Návrat: vybrat ji znovu v BACK VOCS nebo LEAD VOCS, `ensureMusiciansInLineup` ji vrátí.

## Testy, které dnešní pravidlo přibíjejí

- `src/domain/project/deriveVocalOverlaysFromLineup.test.ts`: `puts every singing lineup member
  into back vocals` (:21), `reports didChange when the previous back vocals differ from the
  derived set` (:93), `appends newly eligible singers in lineup order after the kept
  selection` (:121, necommitnutý), `is idempotent…` (:68) podle nového podpisu.
- `packages/desktop/src/app/domain/roles/applyDerivedVocalOverlays.test.ts`: :71, :90, :109.
- `packages/desktop/src/app/domain/roles/resolveDerivedBackVocalsForLineupMap.test.ts`:
  :59, :67, :84, :88.
- Podle rozhodnutí 1: `inputsOverlayEditor.test.ts:196` a `uiDocumentContract.test.ts:646-686`.
- Komentáře, které pravidlo popisují: `deriveVocalOverlaysFromLineup.ts:8-36`,
  `resolveMusicianHasVocalCapability.ts:14-19`, `ProjectSetupPage.tsx:607-623` a `462-470`,
  `resolveDerivedBackVocalsForLineupMap.ts:15-31`.

## Tvrzení k ověření v plánu

- Úplný výčet cest na 01, které mění sestavu (editor přiřazení, výběr muzikanta), nečteno.
- Zda může muzikant ze sekce `vocs` sedět na nástrojovém slotu: nabídka slotu bere
  `setupData.members[role]` (`ProjectSetupPage.tsx:961`), plnění v Rustu nečteno.
- Zda modál BACK VOCS nabízí zpěváka z katalogu mimo sestavu (odvozeno z názvu testu
  `resolveVocalOverlayEditorModel.test.ts:111`, `resolveLineupVocalCandidates` nečteno).
- CLI čte projekt přes `normalizeProject` (neověřeno, `src/cli/index.ts` nečteno celé).
- Kolik projektů v `%APPDATA%/StagePilot/projects` má uložené `backVocals` odlišné od dnešní
  derivace. To je přesně množina, které se varianta B dotkne (rozhodnutí 2). Neměřeno.

## Ověření

Automatické: testy čisté funkce R4 (přírůstek sestavy, odchod, degradovaný lead podle R2,
ruční odebrání přežije, nezpívající ručně přidaný zůstane), test odebrání podle R1 (slot `vocs`
zmizí, nástrojový slot zůstane), test odebrání podle R9 (odebraná z back opustí `vocs`,
přesunutá do lead zůstane, hrající člen odebraný z back v sestavě zůstane), test R7 (odebraná
kapelnice a vlastnice talkbacku: kapelník se přepočítá, talkback spadne na něj i při výslovném
výběru; kdo dál hraje, zůstává kapelníkem i vlastníkem; prázdná sestava dá `none`), test otevření (R5: bez klíče plná derivace, s klíčem beze
změny, `didChange: false`).

Ruční průchod:

1. Projekt s lead Eliškou: LEAD VOCS → odškrtnout Elišku, vybrat Magdu, uložit. Eliška není
   v LEAD ani BACK; v uloženém `lineup.vocs` chybí.
2. BACK VOCS → odebrat bubeníka se zpěvovým presetem, uložit projekt, zavřít, otevřít.
   Bubeník v back chybí, projekt není označen jako neuložený, PDF nemá jeho back řádek.
3. Přidat do sestavy zpívajícího kytaristu: objeví se v BACK VOCS sám.
4. LEAD VOCS: zpívající člen sestavy, který není v back, jde vybrat jako lead.
5. Otevřít projekt uložený před opravou: žádná změna, žádný dirty stav.
6. Projekt, kde vokalistka sedí na slotu `vocs` a je jen v back (dnes
   `COS_…_04-12-2026_…`, `krecmerova_eliska`): BACK VOCS → odebrat ji, uložit. V uloženém
   `lineup.vocs` chybí, lead vokalistka zůstala. Totéž na 02.
7. Vokalistku na slotu `vocs` nastavit na 01 jako kapelníka i vlastníka talkbacku, uložit.
   Pak ji odebrat z vokálů (jednou na 01, jednou na 02) a uložit: v uloženém projektu je
   `bandLeaderId` člen sestavy, `overlays.talkback.ownerId` je týž člověk, PDF má řádek
   BANDLEADER i talkback řádek.

Baseline: `npm test`, `npm run lint` a `npx tsc --noEmit` mají známé předexistující chyby.
Plán je změří před první změnou a měří rozdíl.
