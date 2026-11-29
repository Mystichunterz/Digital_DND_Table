import { useRef, useState } from "react";
import AnchoredCard from "@/components/AnchoredCard";
import SpellSlotIcon from "@/assets/resources/spell_slot.png";
import ShortRestIcon from "@/assets/resources/short_rest.webp";
import LongRestIcon from "@/assets/resources/long_rest.png";
import NewTurnIcon from "@/assets/resources/new_turn.png";
import PreparedSpellsIcon from "@/assets/popups/spellbook/Prepared_Spells_Icon.webp";
import {
  COUNTED_RESOURCES,
  SINGLE_RESOURCES,
  TIER_KEYS,
  TIER_LABELS,
} from "./resource-pips/catalog";
import {
  renderCountedIconBox,
  renderSingleIconBox,
  renderSpellSlotPips,
} from "./resource-pips/PipBoxes";
import ConfigRow from "./resource-pips/ConfigRow";

// The strip of resource pips: action economy, class resources and spell
// slots. Click a pip to spend it, right-click to restore it.
export const ResourceBar = ({ resources, max, onAdjust }) => {
  const tierBoxes = TIER_KEYS.map((tier) => ({
    tier,
    tierMax: max.spellSlots?.[tier] ?? 0,
    tierCurrent: resources.spellSlots?.[tier] ?? 0,
  })).filter((entry) => entry.tierMax > 0);

  return (
    <div className="resource-bar-section">
      <div
        className="resource-bar"
        role="region"
        aria-label="Action resources and spell slots"
      >
        {SINGLE_RESOURCES.filter((entry) => (max[entry.key] ?? 0) > 0).map(
          (resource) =>
            renderSingleIconBox(
              resource,
              resources[resource.key] ?? 0,
              max[resource.key],
              (delta) => onAdjust(resource.key, delta),
            ),
        )}

        {COUNTED_RESOURCES.filter((entry) => (max[entry.key] ?? 0) > 0).map(
          (resource) =>
            renderCountedIconBox(
              resource,
              resources[resource.key] ?? 0,
              max[resource.key],
              (delta) => onAdjust(resource.key, delta),
            ),
        )}

        {tierBoxes.map(({ tier, tierMax, tierCurrent }) => (
          <div key={tier} className="resource-box resource-box-spell-slot">
            <span className="resource-box-label">{TIER_LABELS[tier]}</span>
            <div className="resource-box-body">
              {renderSpellSlotPips(tierCurrent, tierMax, (delta) =>
                onAdjust("spellSlots", delta, tier),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// New turn / short rest / long rest, plus the gear that opens the
// resource-maximum editor.
export const RestControls = ({
  max,
  onNewTurn,
  onShortRest,
  onLongRest,
  onUpdateMax,
  onResetDefaults,
  preparedLimitsByClass,
  preparedClassLabels,
  onUpdatePreparedLimit,
  onExportLayout,
  onImportLayout,
}) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const configWrapperRef = useRef(null);
  // Caches the last non-zero max per key so the eye toggle can restore the
  // resource to its prior value rather than always defaulting to 1.
  const lastVisibleMaxRef = useRef({ spellSlots: {} });

  const closeConfig = () => {
    setIsConfigOpen(false);
    setIsConfirmingReset(false);
  };

  const handleResetDefaults = () => {
    if (!isConfirmingReset) {
      setIsConfirmingReset(true);
      return;
    }
    setIsConfirmingReset(false);
    onResetDefaults?.();
  };

  const toggleResourceVisible = (resourceKey, currentValue) => {
    if (currentValue > 0) {
      lastVisibleMaxRef.current[resourceKey] = currentValue;
      onUpdateMax(resourceKey, 0);
    } else {
      const remembered = lastVisibleMaxRef.current[resourceKey];
      onUpdateMax(resourceKey, remembered > 0 ? remembered : 1);
    }
  };

  const toggleSpellSlotVisible = (tier, currentValue) => {
    if (currentValue > 0) {
      lastVisibleMaxRef.current.spellSlots[tier] = currentValue;
      onUpdateMax("spellSlots", 0, tier);
    } else {
      const remembered = lastVisibleMaxRef.current.spellSlots[tier];
      onUpdateMax("spellSlots", remembered > 0 ? remembered : 1, tier);
    }
  };

  return (
    <div
      className="resource-bar-actions"
      role="group"
      aria-label="Rest and configuration"
    >
      <button
        type="button"
        className="resource-rest resource-rest-new-turn"
        onClick={onNewTurn}
        title="New turn — restores Action, Bonus Action and Reaction, and ticks condition timers"
        aria-label="New turn"
      >
        <img src={NewTurnIcon} alt="" draggable={false} />
      </button>

      <button
        type="button"
        className="resource-rest resource-rest-short"
        onClick={onShortRest}
        title="Short rest — spend Hit Dice to heal, then restore the action economy, Channel Oath and Favoured by the Gods"
        aria-label="Short rest"
      >
        <img src={ShortRestIcon} alt="" draggable={false} />
      </button>

      <button
        type="button"
        className="resource-rest resource-rest-long"
        onClick={onLongRest}
        title="Long rest — restores every resource, all hit points and half your Hit Dice, and removes a level of exhaustion"
        aria-label="Long rest"
      >
        <img src={LongRestIcon} alt="" draggable={false} />
      </button>

      <div className="resource-config-wrapper" ref={configWrapperRef}>
        <button
          type="button"
          className={
            isConfigOpen
              ? "resource-config-toggle is-active"
              : "resource-config-toggle"
          }
          onClick={() => setIsConfigOpen((current) => !current)}
          title="Configure resource maximums"
          aria-label="Configure resources"
          aria-expanded={isConfigOpen}
        >
          ⚙
        </button>

        {isConfigOpen && (
          <AnchoredCard
            anchorRef={configWrapperRef}
            onDismiss={closeConfig}
            className="resource-config-card"
            role="dialog"
            aria-label="Configure resource maximums"
          >
            <div className="resource-config-header">
              <span>Resource Maximums</span>
              <div className="resource-config-header-actions">
                <button
                  type="button"
                  className={
                    isConfirmingReset
                      ? "resource-config-reset is-confirming"
                      : "resource-config-reset"
                  }
                  onClick={handleResetDefaults}
                  onBlur={() => setIsConfirmingReset(false)}
                  title="Reset all maximums and current values to the character defaults"
                >
                  {isConfirmingReset
                    ? "Click again to reset"
                    : "Reset Defaults"}
                </button>
                <button type="button" onClick={closeConfig}>
                  Close
                </button>
              </div>
            </div>

            <section className="resource-config-section">
              <h3 className="resource-config-section-title">Resources</h3>
              <div className="resource-config-grid">
                {[...SINGLE_RESOURCES, ...COUNTED_RESOURCES].map((resource) => {
                  const value = max[resource.key] ?? 0;
                  return (
                    <ConfigRow
                      key={resource.key}
                      iconSrc={resource.iconSrc}
                      label={resource.label}
                      value={value}
                      onChange={(nextValue) =>
                        onUpdateMax(resource.key, nextValue)
                      }
                      onToggleVisible={() =>
                        toggleResourceVisible(resource.key, value)
                      }
                    />
                  );
                })}
              </div>
            </section>

            <section className="resource-config-section">
              <h3 className="resource-config-section-title">Spell Slots</h3>
              <div className="resource-config-grid">
                {TIER_KEYS.map((tier) => {
                  const value = max.spellSlots?.[tier] ?? 0;
                  return (
                    <ConfigRow
                      key={`tier-${tier}`}
                      iconSrc={SpellSlotIcon}
                      label={`Level ${TIER_LABELS[tier]}`}
                      value={value}
                      onChange={(nextValue) =>
                        onUpdateMax("spellSlots", nextValue, tier)
                      }
                      onToggleVisible={() =>
                        toggleSpellSlotVisible(tier, value)
                      }
                    />
                  );
                })}
              </div>
            </section>

            {preparedLimitsByClass &&
              Object.keys(preparedLimitsByClass).length > 0 && (
                <section className="resource-config-section">
                  <h3 className="resource-config-section-title">
                    Prepared Spells
                  </h3>
                  <div className="resource-config-grid">
                    {Object.entries(preparedLimitsByClass).map(
                      ([classId, value]) => (
                        <ConfigRow
                          key={`prepared-${classId}`}
                          iconSrc={PreparedSpellsIcon}
                          label={preparedClassLabels?.[classId] ?? classId}
                          value={value ?? 0}
                          onChange={(nextValue) =>
                            onUpdatePreparedLimit?.(classId, nextValue)
                          }
                        />
                      ),
                    )}
                  </div>
                </section>
              )}

            {(onExportLayout || onImportLayout) && (
              <section className="resource-config-section">
                <h3 className="resource-config-section-title">
                  Action Bar Layout
                </h3>
                <div className="resource-config-layout">
                  <button
                    type="button"
                    onClick={onExportLayout}
                    aria-label="Export Layout"
                    title="Save the action-bar layout as a JSON file"
                  >
                    Export…
                  </button>
                  <button
                    type="button"
                    onClick={onImportLayout}
                    aria-label="Import Layout"
                    title="Load an action-bar layout from a JSON file"
                  >
                    Import…
                  </button>
                </div>
              </section>
            )}

            <p className="resource-config-hint">
              Click the eye to hide a resource; click again to restore. Click
              pips to spend, right-click to restore.
            </p>
          </AnchoredCard>
        )}
      </div>
    </div>
  );
};
