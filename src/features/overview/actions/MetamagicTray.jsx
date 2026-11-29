import { useRef, useState } from "react";
import AnchoredCard from "@/components/AnchoredCard";
import MetamagicHoverPopup from "@/components/popups/MetamagicHoverPopup";
import { metamagicCost } from "@/lib/rules/metamagic";
import { METAMAGIC_SLOT_COUNT } from "./metamagicOptions";

const ORDINALS = [
  "Cantrip",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
];

const pointsText = (points) =>
  `${points} sorcery point${points === 1 ? "" : "s"}`;

// One Metamagic option. Clicking spends its sorcery points; Twinned
// Spell, which costs the spell's level, first asks which level.
const MetamagicTile = ({ option, sorceryPoints, maxSpellLevel, onUse }) => {
  const [isPicking, setIsPicking] = useState(false);
  const anchorRef = useRef(null);
  const isLevelled = option.points === null;
  const cheapest = metamagicCost(option, 0);
  const canAfford = sorceryPoints >= cheapest;
  const title = canAfford
    ? isLevelled
      ? `${option.name} — choose the spell level`
      : `${option.name} — spend ${pointsText(cheapest)}`
    : `${option.name} — not enough sorcery points`;

  const handleClick = () => {
    if (isLevelled) {
      setIsPicking((open) => !open);
      return;
    }
    onUse?.(option, 0);
  };

  const levels = Array.from({ length: maxSpellLevel + 1 }, (_, level) => level);

  return (
    <div className="metamagic-tile-anchor" ref={anchorRef}>
      <MetamagicHoverPopup
        metamagic={option}
        positionPreference="horizontal"
        isSuppressed={isPicking}
      >
        <button
          type="button"
          className={
            canAfford ? "metamagic-tile" : "metamagic-tile is-unaffordable"
          }
          title={title}
          aria-label={title}
          aria-expanded={isLevelled ? isPicking : undefined}
          onClick={handleClick}
        >
          {option.icon ? (
            <img
              src={option.icon}
              alt=""
              className="metamagic-icon"
              draggable={false}
            />
          ) : (
            <span className="metamagic-initials" aria-hidden="true">
              {option.short}
            </span>
          )}
        </button>
      </MetamagicHoverPopup>

      {isPicking && (
        <AnchoredCard
          anchorRef={anchorRef}
          onDismiss={() => setIsPicking(false)}
          className="metamagic-level-card"
          role="dialog"
          aria-label={`${option.name}: spell level`}
        >
          <p className="metamagic-level-title">{option.name}</p>
          <div className="metamagic-level-options">
            {levels.map((level) => {
              const cost = metamagicCost(option, level);
              return (
                <button
                  key={level}
                  type="button"
                  disabled={cost > sorceryPoints}
                  onClick={() => {
                    setIsPicking(false);
                    onUse?.(option, level);
                  }}
                >
                  {ORDINALS[level]} · {cost}
                </button>
              );
            })}
          </div>
          <p className="metamagic-level-hint">
            {sorceryPoints} sorcery point{sorceryPoints === 1 ? "" : "s"} left
          </p>
        </AnchoredCard>
      )}
    </div>
  );
};

// The Metamagic the character knows. Unfilled slots stay as empty tiles so
// the rail keeps its place beside the action grid.
const MetamagicTray = ({
  options,
  sorceryPoints = 0,
  maxSpellLevel = 1,
  onUse,
}) => (
  <aside className="actions-metamagic-rail" aria-label="Metamagic options">
    {Array.from({ length: METAMAGIC_SLOT_COUNT }).map((_, slotIndex) => {
      const option = options[slotIndex];

      if (!option) {
        return (
          <div
            key={`metamagic-empty-${slotIndex}`}
            className="metamagic-tile metamagic-tile-empty"
            aria-hidden="true"
          />
        );
      }

      return (
        <MetamagicTile
          key={option.id}
          option={option}
          sorceryPoints={sorceryPoints}
          maxSpellLevel={maxSpellLevel}
          onUse={onUse}
        />
      );
    })}
  </aside>
);

export default MetamagicTray;
