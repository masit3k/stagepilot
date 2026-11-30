# Stage plan bez zóny — box je to, co se tiskne

Datum: 2026-11-29 · Stav: návrh ke schválení

## Proč

Uživatel v editoru stage planu (obrazovka `03 STAGE PLAN`) nahlásil tři věci:

1. Box nejde dotáhnout po celé ploše a nejde ani posunout pódium, aby byl vidět
   kus, který vyjel za hranu.
2. U horních boxů chybí hlavička: nástroj a jméno muzikanta.
3. Roztahování boxů je složité a nic nedělá. Vnitřní přerušovaný obdélník se
   roztahuje, ale vizuálně se nic nemění, a uživatel to vnímá jako nejednoznačné.

Příčina 1 a 2 (ověřeno čtením kódu): posun hlídá jen zónu (`clampToArea` v
`src/domain/stageplan/layout/blockOps.ts:37`), ne kartu. Karta má velikost podle
textu (F7), bývá vyšší než zóna, a u horní hrany proto vyčnívá za pódium. Plocha
má `overflow: hidden` (`packages/desktop/src/styles/features/stageplan-editor.css:99`),
takže se vyčnívající část i s hlavičkou ořízne.

Příčina 3 (ověřeno čtením kódu): zóna (`StageplanBlock.widthM` / `depthM`) se do
PDF netiskne. Ovlivňuje jen dvě neviditelné věci:
- měřítko plánu, protože rezerva pro přesah boxu přes zónu je v
  `src/domain/stageplan/print/printScale.ts` (`reservedMmPerM`, `resolvePrintScale`),
- výjimku z kolize: pár boxů, jehož zóny se taky překrývají, se vytiskne přes
  sebe (`findArtifactCollisions` v `src/infra/pdf/sections/stageplan.ts:168`).

Rozhodnutí uživatele (2026-11-29): na plánu mu stačí **umístění a čitelnost**.
Ukazovat skutečné místo, které muzikant na pódiu zabere, nepotřebuje. Zóna má
pryč.

## Cíle

- Box v editoru je přesně ten box, který se vytiskne: stejný text, stejná
  velikost v měřítku, stejná poloha a rotace. Kromě toho se v editoru nekreslí
  žádný obdélník.
- Uživatel s boxem jen posouvá a otáčí. Velikost si box určuje sám podle textu.
- Box se celý (včetně hlavičky) vždy vejde na pódium, i při otočení.
- Co projde editorem, projde i exportem. Když export kvůli rozmístění selže,
  editor ten stav ukazuje předem.
- Pravý panel editoru (SELECTED BLOCK, BLOCKS ON STAGE) a meta údaje v liště se
  vejdou do okna a nejsou uříznuté.

## Mimo rozsah

- Odstranění `widthM` / `depthM` z uloženého JSONu. Pole **zůstávají** a dál se
  zapisují ve stávajícím tvaru, aby se tvar souborů nezměnil a staré projekty šly
  otevřít. Rozhodl uživatel. Odstranění by byla samostatná migrace.
- Ruční nastavení velikosti boxu jakoukoli jinou cestou (čísla v panelu,
  zvětšení písma apod.).
- Zoom a posouvání (pan) plochy. Plocha se dál přizpůsobuje oknu. Bod 1 vyřeší
  to, že box nevyjede za hranu, takže posouvat pódium není potřeba.
- Změny obsahu boxu, typografie, rotace a snapu.

## Čeho se vyvarovat

- Zóna nesmí přežít jako skrytý vstup: po změně ji nesmí číst žádný kód kromě
  normalizace a zápisu dat.
- Export nesmí tiše vytisknout boxy přes sebe ani box za hranou pódia.
- Editor nesmí při otevření projektu sám přepsat uložené pozice. Uložené
  rozmístění se mění jen gestem uživatele.

## Zvolený přístup

Uživatel vybral **B, úplné zrušení zóny**. Zvažované cesty:

- **A, zrušit zónu jen v editoru:** skrýt obrys a úchyty, posun hlídat podle
  karty, PDF nechat beze změny. Je levná, ale skrytá data by dál řídila měřítko a
  výjimku z kolize. Kdo si dřív zónu roztáhl, neměl by jak ji vrátit. Zamítnuto.
- **B, zrušit zónu v editoru i v PDF (zvoleno):** měřítko, kolize i ohraničení
  počítají jen s tištěným boxem.
- **Zónu zviditelnit a tisknout:** dávala by smysl, kdyby uživatel potřeboval
  ukázat skutečné místo na pódiu. Nepotřebuje, zamítnuto.

## Návrh

### R1 — Model a data

- `StageplanBlock.widthM` / `depthM` zůstávají v typu i v JSONu. Při vytvoření
  bloku se zapisují dál (výchozí hodnoty podle role) a stávající hodnoty se
  nemění. Doménový ani PDF kód je nečte k žádnému výpočtu. V typu je označí
  komentář, že jsou zachované jen kvůli tvaru souboru.
- Zruší se funkce a konstanty, které existují jen kvůli zóně: změna velikosti
  (`resizeBlockTo`, `ZoneHandle`, `MIN_ZONE_M`, pokud je nepoužívá nic jiného) a
  `narrowestZoneSlot`. Žádný mrtvý kód nezůstane.

### R2 — Ohraničení podle boxu

- Posun (myší i klávesnicí) a rotace drží **celý tištěný box** uvnitř pódia:
  opsaný obdélník otočeného boxu leží v ploše `stage.widthM × stage.depthM`.
- Rozměr boxu v metrech je tisková stopa (`computePrintFootprintMm`) převedená
  aktuálním tiskovým měřítkem. Je to stejný výpočet, jakým editor dnes kreslí
  kartu (`resolveBlockPrint` v `blockPrint.ts`). Doménová funkce ohraničení
  dostane rozměr boxu jako parametr, sama nic neměří.
- Když se box do pódia nevejde ani celý (box větší než pódium), editor ho
  vystředí v ose, kde přesahuje. Export pak selže s hláškou, která blok
  jmenuje (R4).
- Dokud tisková geometrie nedorazí (editor ji načítá přes IPC), drží ohraničení
  jen střed bloku uvnitř pódia. Karta se v tu chvíli kreslí jen jako hlavička.
  Zónu jako náhradní rozměr **nepoužívat**.
- Při otevření projektu se pozice nepřepočítávají (viz „Čeho se vyvarovat“).
  Box, který podle starých dat přesahuje hranu, se ukáže jako problém (R5) a
  srovná se prvním pohybem.

### R3 — Měřítko tisku

- `resolvePrintScale` počítá měřítko z plochy tiskového zrcadla a rozměru pódia
  s tolerancí `OVERHANG_TOLERANCE_M` na každé straně (tolerance zůstává jako
  bezpečnostní okraj, viz rozhodnutí níže). Rezerva podle zóny (`reservedMmPerM`
  se `zoneM`) zmizí. `PrintScaleBlock` už zónu nenese.
- Jestli rezerva pro box větší než pódium dává po změně smysl, rozhodne
  stavitel. Podmínka: export takového projektu selže s hláškou, která blok
  jmenuje, a nesmí tiše zmenšit celý dokument (past z F4, viz komentář u union
  bboxu v `stageplan.ts`).
- V liště editoru zůstane `SCALE x mm/m`. Údaj `NARROWEST ZONE: …` zmizí.

### R4 — Kolize v PDF

- Každý překryv tištěných boxů je chyba exportu se stávající hláškou
  (`Stageplan print collision: a × b. …`). Výjimka pro páry, které se překrývají
  i zónou (`findArtifactCollisions`, `zoneRects`), zmizí.
- Stávající kontrola přesahu přes rám pódia (union bbox, `findOverflowCulprits`)
  zůstává.
- Testy, které výjimku vynucují (`stageplan.test.ts`: „prints blocks whose zones
  already overlap on a cramped stage“, `stageplan.regression.test.ts`: „throws
  when the zones are apart but the printed boxes overlap“), se přepíšou na nové
  pravidlo. Je to záměrná změna chování.

### R5 — Editor

- Z karty zmizí přerušovaný obrys zóny i osm úchytů velikosti. Zůstane rotace
  (úchyt ↻ a údaj ve stupních).
- Inspektor (`BlockInspector.tsx`) přestane ukazovat rozměr zóny. Ukáže jen
  rozměr tištěného boxu jako informaci, bez možnosti ho měnit.
- Boxy, které se překrývají, nebo box přesahující hranu pódia editor viditelně
  označí: výrazný obrys a krátké vysvětlení v inspektoru. Jsou to přesně
  podmínky, za kterých export selže (R4, R3). Editor a export proto musí sdílet
  jednu doménovou funkci pro detekci, ne dvě implementace.
- Undo/redo, snap a dirty-stav fungují jako dnes. Gesto „resize“ zmizí z
  `useBlockDrag`.

### R6 — Rozvržení stránky editoru

- Pravý panel je na screenshotu uživatele uříznutý a meta údaje v liště
  vyjíždějí za okraj. Pravděpodobná příčina (neověřená hypotéza, kterou má
  stavitel potvrdit v běžící aplikaci): `.stage-editor__body` má
  `grid-template-columns: 1fr 296px` a sloupec `1fr` má minimální šířku podle
  obsahu, takže plocha vytlačí panel z okna. Navíc se `useStageViewport` měří z
  rámu, který obsah sám roztahuje.
- Cíl: při libovolné šířce okna od minimální šířky aplikace je panel celý
  vidět a plocha se zmenší, aby se vešla. Lišta se zalomí, ale nevyjede z okna.

## Rozhodnutí stavitele (moje volby, uživatel je může opravit)

- Tolerance `OVERHANG_TOLERANCE_M` zůstává ve výpočtu měřítka, i když editor
  box za hranu nepustí. Staré projekty, kde box mírně přesahuje, se tak
  vytisknou jako dnes a nespadnou na kontrole přesahu.
- Označení překryvu v editoru (R5) je součástí práce, i když ho uživatel
  výslovně nechtěl. Bez něj by zrušení výjimky z kolize (R4) vedlo k exportu,
  který selže bez nápovědy, kde je chyba.

- **Editor drží box přísně uvnitř pódia, bez tolerance.** Dnešní
  `clampAxis` (`blockOps.ts:30-31`) toleranci `OVERHANG_TOLERANCE_M` přičítá.
  Nové ohraničení ji používat nebude. Tolerance zůstane jen ve výpočtu měřítka
  (R3) jako okraj papíru.
- **Značka přesahu a kontrola exportu mají různé meze a je to záměr.** Editor
  označí box, který přesahuje hranu pódia o víc než 0 (s epsilonem na
  zaokrouhlení). U starých projektů je to upozornění, ne chyba. Export dál
  rozhoduje stávající kontrolou union bboxu (`findOverflowCulprits`) a pro box
  větší než pódium nevzniká nový typ chyby. Editor je tedy přísnější než
  export, takže co projde editorem, projde i exportem.
- **Změna rozměru pódia ohraničuje podle boxu.** `rescaleForStage` dnes volá
  `clampToArea` nad zónou. Nově dostane rozměry boxů jako parametr a ohraničí
  podle nich. Bez tiskové geometrie ohraničí jen střed. Změna rozměru pódia je
  gesto uživatele, takže přepočet pozic tady neporušuje pravidlo „editor
  nepřepisuje pozice sám“.
- **Dirty-stav zónu nesleduje.** `widthM` a `depthM` zmizí z porovnání v
  `dirty.ts`, protože se už nemění. `normalizeLayout` a `defaultLayout` dál
  zapisují výchozí zóny podle role, aby se nezměnil tvar souborů.
- **Po doražení geometrie se nic samo nepřesouvá.** Box ohraničený zatím jen
  středem, který po doražení tiskové geometrie přesahuje, editor jen označí
  (R5) a srovná se až pohybem.
- **Detekce sdílí výpočet s exportem.** Editor staví obdélníky ze stejné stopy
  (`computePrintFootprintMm`), stejné rotace a stejného měřítka jako
  `buildStageplanPlan` a volá stejné `findPrintCollisions`. Stavba obdélníku se
  vytáhne do sdílené doménové funkce, aby se zaokrouhlení nemohlo rozejít.

## Ověření

- Unit testy domény: ohraničení podle boxu včetně rotace a boxu většího než
  pódium, měřítko bez zóny a detekce překryvu a přesahu.
- PDF testy přepsané podle R4, `npm run smoke:stageplan-print`.
- Delta proti baseline: `npm test`, `npm run lint`, `npx tsc --noEmit` (root i
  desktop). Plán zapíše aktuální čísla do Global Constraints.
- Ruční průchod v aplikaci:
  1. box dotažený k horní hraně má celou hlavičku vidět,
  2. otočený box nevyjede za hranu,
  3. nikde není obrys zóny ani úchyty velikosti,
  4. dva boxy přes sebe jsou označené a export hlásí kolizi,
  5. panel a lišta jsou celé vidět při úzkém i širokém okně,
  6. starý projekt s roztaženou zónou se otevře bez změny pozic a exportuje se.
