import MetamagicHoverPopup from "@/components/popups/MetamagicHoverPopup";
import { METAMAGIC_SLOT_COUNT } from "./metamagicOptions";

// The Metamagic the character knows. Unfilled slots stay as empty tiles so
// the rail keeps its place beside the action grid.
const MetamagicTray = ({ options }) => (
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
        <MetamagicHoverPopup
          key={option.id}
          metamagic={option}
          positionPreference="horizontal"
        >
          <button
            type="button"
            className="metamagic-tile"
            title={option.name}
            aria-label={option.name}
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
      );
    })}
  </aside>
);

export default MetamagicTray;
