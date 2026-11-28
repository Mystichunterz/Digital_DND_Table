import SpellSlotIcon from "@/assets/resources/spell_slot.png";

const handleContextRestore = (event, onAdjust) => {
  event.preventDefault();
  onAdjust(1);
};

// Up to four pips are drawn; beyond that the slot count is shown as a
// number next to a single pip so the box keeps its size.
const MAX_DRAWN_PIPS = 4;

export const renderSpellSlotPips = (current, max, onAdjust) => {
  if (max > MAX_DRAWN_PIPS) {
    const isAvailable = current > 0;
    return (
      <button
        type="button"
        className={
          isAvailable
            ? "resource-pip resource-pip-spell-slot is-counted is-available is-clickable"
            : "resource-pip resource-pip-spell-slot is-counted is-spent is-clickable"
        }
        aria-label={`Spell slots: ${current} of ${max}`}
        title="Click to spend, right-click to restore"
        onClick={() => onAdjust(-1)}
        onContextMenu={(event) => handleContextRestore(event, onAdjust)}
      >
        <img src={SpellSlotIcon} alt="" draggable={false} />
        <span className="resource-pip-count-badge">{current}</span>
      </button>
    );
  }

  const safeMax = Math.max(1, max);
  const pips = Array.from({ length: safeMax }, (_, index) => {
    const isAvailable = index < current;
    const className = isAvailable
      ? "resource-pip resource-pip-spell-slot is-available is-clickable"
      : "resource-pip resource-pip-spell-slot is-spent is-clickable";

    return (
      <button
        key={index}
        type="button"
        className={className}
        aria-label={isAvailable ? "Spell slot available" : "Spell slot spent"}
        title="Click to spend, right-click to restore"
        onClick={() => onAdjust(-1)}
        onContextMenu={(event) => handleContextRestore(event, onAdjust)}
      >
        <img src={SpellSlotIcon} alt="" draggable={false} />
      </button>
    );
  });

  return <div className={`resource-pip-grid is-count-${safeMax}`}>{pips}</div>;
};

export const renderSingleIconBox = (
  { key, iconSrc, kind, label },
  current,
  resourceMax,
  onAdjust,
) => {
  const isAvailable = current > 0;
  const pipClass = isAvailable
    ? `resource-pip resource-pip-${kind} is-available is-clickable`
    : `resource-pip resource-pip-${kind} is-spent is-clickable`;
  // A second use (Haste's extra action, two Divinity charges) needs a
  // number; a plain one-use resource reads better without it.
  const showCount = resourceMax > 1 || current > 1;

  return (
    <div key={key} className={`resource-box resource-box-${kind}`}>
      <div className="resource-box-body">
        <button
          type="button"
          className={pipClass}
          aria-label={
            showCount
              ? `${label} ${current} of ${resourceMax}`
              : `${label} ${isAvailable ? "available" : "spent"}`
          }
          title={`${label} — click to spend, right-click to restore`}
          onClick={() => onAdjust(-1)}
          onContextMenu={(event) => handleContextRestore(event, onAdjust)}
        >
          <img src={iconSrc} alt="" draggable={false} />
          {showCount && (
            <span className="resource-pip-count-badge">{current}</span>
          )}
        </button>
      </div>
    </div>
  );
};

export const renderCountedIconBox = (
  { key, iconSrc, kind, label },
  current,
  resourceMax,
  onAdjust,
) => {
  const isAvailable = current > 0;
  const pipClass = isAvailable
    ? `resource-pip resource-pip-${kind} is-counted is-available is-clickable`
    : `resource-pip resource-pip-${kind} is-counted is-spent is-clickable`;

  return (
    <div key={key} className={`resource-box resource-box-${kind}`}>
      <div className="resource-box-body">
        <button
          type="button"
          className={pipClass}
          aria-label={`${label} ${current} of ${resourceMax}`}
          title={`${label} (${current} / ${resourceMax}) — click to spend, right-click to restore`}
          onClick={() => onAdjust(-1)}
          onContextMenu={(event) => handleContextRestore(event, onAdjust)}
        >
          <img src={iconSrc} alt="" draggable={false} />
          <span className="resource-pip-count-badge">{current}</span>
        </button>
      </div>
    </div>
  );
};
