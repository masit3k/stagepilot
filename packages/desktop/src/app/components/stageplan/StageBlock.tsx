import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { STAGEPLAN_BAND_LEADER_LINE } from "../../../../../../src/domain/formatters/stageplan";
import type { StageplanBlock } from "../../../../../../src/domain/model/types";
import type { StageScale } from "../../../../../../src/domain/stageplan/layout/scale";
import { LABEL_BY_SLOT } from "./blockContent";
import type { BlockPrint } from "./blockPrint";

type StageBlockProps = {
  block: StageplanBlock;
  scale: StageScale;
  isSelected: boolean;
  print: BlockPrint | null;
  /** null = písmo by bylo nečitelné, ukaž jen hlavičku (R5). */
  fontPx: number | null;
  /** Překryv s jiným boxem nebo přesah za pódium (R5). */
  hasProblem: boolean;
  onSelect: (slot: StageplanBlock["slot"]) => void;
  onStartMove: (event: ReactPointerEvent, block: StageplanBlock) => void;
  onStartRotate: (event: ReactPointerEvent, block: StageplanBlock) => void;
};

function BulletGroup({ bullets }: { bullets: readonly string[] }) {
  return (
    <>
      {/* Index, ne text: monitor odrážky se můžou opakovat doslovně (dodatečný
          wedge se stejným počtem), text by pak jako klíč nebyl unikátní. */}
      {bullets.map((bullet, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: statický seznam textů ve stálém pořadí, ne přeskupovaný ani filtrovaný za běhu.
        <div key={index} className="stage-block__line">
          {bullet}
        </div>
      ))}
    </>
  );
}

/**
 * Karta je tištěný box a nic jiného se v ní nekreslí (R5). Po F7 ji měří
 * **jen text**, takže zvětšení nebo zmenšení obsahu je na první pohled vidět.
 * Umisťuje se středem; bez tiskové geometrie je to jen hlavička a zóna se jako
 * náhradní rozměr nepoužije (spec R2).
 *
 * Geometrie jde do `style` jako CSS proměnné, ne jako hotové deklarace —
 * vzhled zůstává v CSS, v komponentě je jen spočítané umístění.
 */
export function StageBlock({
  block,
  scale,
  isSelected,
  print,
  fontPx,
  hasProblem,
  onSelect,
  onStartMove,
  onStartRotate,
}: StageBlockProps) {
  const geometry = {
    "--card-cx": `${scale.toPx(block.centerXM)}px`,
    "--card-cy": `${scale.toPx(block.centerYM)}px`,
    "--card-w": print ? `${scale.toPx(print.footprint.widthM)}px` : undefined,
    "--card-h": print ? `${scale.toPx(print.footprint.depthM)}px` : undefined,
    "--block-rot": `${block.rotationDeg}deg`,
    "--block-font": fontPx === null ? undefined : `${fontPx}px`,
  } as CSSProperties;

  const box = print?.box ?? null;
  const showBullets = box !== null && fontPx !== null;
  const className = [
    "stage-block",
    isSelected ? "stage-block--selected" : "",
    hasProblem ? "stage-block--problem" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={className}
      style={geometry}
      onPointerDown={(event) => {
        onSelect(block.slot);
        onStartMove(event, block);
      }}
    >
      <div className="stage-block__label">
        {box ? box.header : LABEL_BY_SLOT[block.slot]}
      </div>
      {box?.hasBandLeaderLine ? (
        <div className="stage-block__role">{STAGEPLAN_BAND_LEADER_LINE}</div>
      ) : null}
      {showBullets && box ? (
        <div className="stage-block__body">
          <BulletGroup bullets={box.inputBullets} />
          {box.monitorBullets.length > 0 && box.inputBullets.length > 0 ? (
            <div className="stage-block__gap" />
          ) : null}
          <BulletGroup bullets={box.monitorBullets} />
          {box.extraBullets.length > 0 &&
          (box.monitorBullets.length > 0 || box.inputBullets.length > 0) ? (
            <div className="stage-block__gap" />
          ) : null}
          <BulletGroup bullets={box.extraBullets} />
          {box.hasPowerBadge ? (
            <>
              <div className="stage-block__gap" />
              <div className="stage-block__power">{box.powerBadgeText}</div>
            </>
          ) : null}
        </div>
      ) : null}
      {box ? (
        <div className="stage-block__rotation">{block.rotationDeg}°</div>
      ) : null}
      {isSelected ? (
        <button
          type="button"
          className="stage-block__rotate"
          aria-label="Rotate block"
          onPointerDown={(event) => onStartRotate(event, block)}
        >
          ↻
        </button>
      ) : null}
    </div>
  );
}
