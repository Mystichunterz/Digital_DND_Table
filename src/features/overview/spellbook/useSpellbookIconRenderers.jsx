import { useCallback } from "react";
import { TIER_LABELS } from "@/components/popups/spell-hover/assets";
import SpellHoverPopup from "@/components/popups/SpellHoverPopup";
import MetamagicHoverPopup from "@/components/popups/MetamagicHoverPopup";

export const useSpellbookIconRenderers = ({ onDragStart, onDragEnd }) => {
  const renderSpellbookIcons = useCallback(
    (actions, options = {}) => {
      const { onSpellClick, preparedSet, isCapReached } = options;

      if (!actions.length) {
        return (
          <span className="spellbook-row-empty">No spells in this group.</span>
        );
      }

      return actions.map((action) => {
        const isPrepared = preparedSet?.has(action.id) ?? false;
        const isClickable = typeof onSpellClick === "function";
        const isAddDisabled = isClickable && !isPrepared && isCapReached;
        const className = [
          "spellbook-icon",
          isClickable ? "is-clickable" : "",
          isPrepared ? "is-prepared" : "",
          isAddDisabled ? "is-cap-reached" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const titleSuffix = isClickable
          ? isPrepared
            ? " — click to unprepare"
            : isAddDisabled
              ? " — prepared limit reached"
              : " — click to prepare"
          : "";

        const iconButton = (
          <button
            type="button"
            className={className}
            title={`${action.name}${
              action.class !== "common" && TIER_LABELS[action.tier]
                ? ` (${TIER_LABELS[action.tier]})`
                : ""
            }${titleSuffix}`}
            draggable
            onDragStart={(event) => onDragStart(event, action)}
            onDragEnd={onDragEnd}
            onClick={
              isClickable
                ? () => {
                    if (isAddDisabled) {
                      return;
                    }
                    onSpellClick(action);
                  }
                : undefined
            }
          >
            {action.icon ? (
              <img src={action.icon} alt="" draggable={false} />
            ) : (
              <span className="spellbook-icon-text">
                {action.fallbackIconText ?? action.short}
              </span>
            )}
          </button>
        );

        return (
          <SpellHoverPopup
            key={action.id}
            spell={action}
            positionPreference="vertical"
          >
            {iconButton}
          </SpellHoverPopup>
        );
      });
    },
    [onDragStart, onDragEnd],
  );

  const renderMetamagicSpellbookIcons = useCallback((options) => {
    if (!options.length) {
      return (
        <span className="spellbook-row-empty">
          No Metamagic chosen yet. A sorcerer picks two at 3rd level.
        </span>
      );
    }

    return options.map((option) => (
      <MetamagicHoverPopup
        key={option.id}
        metamagic={option}
        positionPreference="vertical"
      >
        <button
          type="button"
          className="spellbook-icon spellbook-icon-metamagic"
          title={option.name}
          aria-label={option.name}
        >
          {option.icon ? (
            <img src={option.icon} alt="" draggable={false} />
          ) : (
            <span className="metamagic-initials" aria-hidden="true">
              {option.short}
            </span>
          )}
        </button>
      </MetamagicHoverPopup>
    ));
  }, []);

  return { renderSpellbookIcons, renderMetamagicSpellbookIcons };
};
