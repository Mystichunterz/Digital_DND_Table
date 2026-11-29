import { useMemo, useState } from "react";
import "./character-sidebar.scss";
import Sariel_PFP from "@/assets/layout/left_display/sariel_pfp.webp";
import Vengeance_Paladin_Icon from "@/assets/layout/left_display/Class_Paladin_Badge_Icon.png";
import AC_Icon from "@/assets/layout/left_display/AC_Icon.png";
import Gold_Icon from "@/assets/layout/left_display/gold_icon.png";

import Star_Icon from "@/assets/layout/left_display/Gold_Star_Icon.webp";
import Dice_Icon from "@/assets/layout/left_display/Ability_Score_Proficiency_Icon.png";

import resistanceData from "@/data/character/resistances";

import Left_Curlicue_Icon from "@/assets/layout/left_display/gold_curl_curlicue_left.svg";
import Right_Curlicue_Icon from "@/assets/layout/left_display/gold_curl_curlicue_right.svg";

import AbilityScorePopup from "@/components/popups/AbilityScorePopup";
import FeaturePopup from "@/components/popups/FeaturePopup";
import ConditionPopup from "@/components/popups/ConditionPopup";
import InformationPopup from "@/components/popups/InformationPopup";
import ResistancePopup from "@/components/popups/ResistancePopup";

import featuresData from "@/data/character/features";
import { CLASS_BLURBS, SUBCLASS_BLURBS } from "@/data/character/sheet";
import { CONDITIONS, resolveConditionText } from "@/data/conditionsCatalog";
import { useConditions } from "@/state/ConditionsContext";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useAbilityRows } from "@/state/useAbilityRows";
import { useSlice } from "@/state/characterStore";
import { IS_BUILT_IN_CHARACTER, identitySlice } from "@/state/slices";
import SheetControls from "@/features/character-sheet/SheetControls";
import CharacterMenu from "@/features/character-menu/CharacterMenu";

// Sariel's portrait, feature list and resistances ship with the app; a
// character created later starts without them.
const PORTRAIT = IS_BUILT_IN_CHARACTER ? Sariel_PFP : null;
const FEATURES = IS_BUILT_IN_CHARACTER ? featuresData : [];
const RESISTANCES = IS_BUILT_IN_CHARACTER ? resistanceData : [];
const CLASS_BADGES = { paladin: Vengeance_Paladin_Icon };

// A condition's art, or its initials for the Player's Handbook ones,
// which have none.
const ConditionIcon = ({ condition, className }) =>
  condition.icon ? (
    <img src={condition.icon} alt="" className={className} />
  ) : (
    <span className={`${className} condition-initials`} aria-hidden="true">
      {condition.short ?? condition.title.slice(0, 2)}
    </span>
  );

const PICKER_GROUPS = [
  { id: "effect", label: "Spells and effects" },
  { id: "standard", label: "Conditions" },
];

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "?";

const CharacterSidebar = () => {
  const {
    activeConditions,
    applyCondition,
    adjustConditionLevel,
    removeCondition,
  } = useConditions();
  const { sheet, classes, modifiers, armorClass, adjustBaseScore } =
    useCharacterStats();
  const attributeRows = useAbilityRows();
  const [identity] = useSlice(identitySlice);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const gold = identity.coins.find((coin) => coin.code === "GP")?.value ?? 0;
  const goldLabel = gold.toLocaleString("en-US");
  const classBadge = CLASS_BADGES[classes[0]?.id] ?? null;

  const conditionEntries = activeConditions
    .map((entry) => {
      const definition = CONDITIONS[entry.id];

      if (!definition) {
        return null;
      }

      const text = resolveConditionText(definition, {
        modifiers,
        level: entry.level,
      });

      return {
        ...definition,
        text,
        remainingTurns: entry.remainingTurns,
        level: entry.level ?? null,
      };
    })
    .filter(Boolean);

  const activeIds = useMemo(
    () => new Set(activeConditions.map((entry) => entry.id)),
    [activeConditions],
  );

  const pickerGroups = useMemo(
    () =>
      PICKER_GROUPS.map((group) => ({
        ...group,
        conditions: Object.values(CONDITIONS).filter(
          (condition) =>
            !condition.permanent &&
            !activeIds.has(condition.id) &&
            (condition.group ?? "effect") === group.id,
        ),
      })).filter((group) => group.conditions.length > 0),
    [activeIds],
  );

  const handleApplyFromPicker = (id) => {
    applyCondition(id, CONDITIONS[id]?.defaultDurationTurns);
    setIsPickerOpen(false);
  };

  return (
    <div className="left-display-content">
      <div className="left-display-header shared-margin">
        <CharacterMenu />
        <h5 className="character-name">{sheet.name}</h5>
        <div className="currency" title={`${goldLabel} gold`}>
          <p>{goldLabel}</p>
          <img src={Gold_Icon} alt="GP" className="currency-icon" />
        </div>
      </div>
      <div className="image-container shared-margin">
        {PORTRAIT ? (
          <img src={PORTRAIT} alt="" className="character-image" />
        ) : (
          <div className="character-image is-placeholder" aria-hidden="true">
            {initialsOf(sheet.name)}
          </div>
        )}
      </div>
      <div className="image-container shared-margin">
        <img src={AC_Icon} alt="Armour Class" className="overlay-image" />
        <p className="overlay-text">{armorClass}</p>
      </div>
      {sheet.race &&
        (sheet.raceDescription ? (
          <InformationPopup title={sheet.race} subtitle={sheet.raceDescription}>
            <p className="race shared-margin">{sheet.race}</p>
          </InformationPopup>
        ) : (
          <p className="race shared-margin">{sheet.race}</p>
        ))}
      {classBadge && (
        <div className="image-container shared-margin">
          <img src={classBadge} alt="" className="class-image" />
        </div>
      )}
      <div className="class-info shared-margin">
        {classes.map((entry) => (
          <InformationPopup
            key={entry.id}
            title={
              entry.subclass ? `${entry.name} (${entry.subclass})` : entry.name
            }
            subtitle={
              SUBCLASS_BLURBS[entry.subclass] ??
              CLASS_BLURBS[entry.id] ??
              `Level ${entry.level} ${entry.name}.`
            }
          >
            <p className="class-level">
              Level {entry.level} {entry.name}
            </p>
          </InformationPopup>
        ))}
      </div>
      <SheetControls />
      <div className="attributes">
        {attributeRows.map((attr) => (
          <div key={attr.label} className="attribute-wrapper">
            {attr.isPrimary && (
              <InformationPopup
                title="Primary Ability"
                subtitle="This is your primary ability."
              >
                <div className="primary-icon-container">
                  <img
                    src={Star_Icon}
                    alt="Primary Ability"
                    className="primary-icon"
                  />
                </div>
              </InformationPopup>
            )}
            <AbilityScorePopup
              icon={attr.icon}
              title={attr.title}
              subtitle="Ability"
              text={attr.description}
              value={attr.value}
              baseValue={attr.base}
              modifierDelta={attr.delta}
              onAdjust={(step) => adjustBaseScore(attr.label, step)}
              isPrimary={attr.isPrimary}
              isProficient={attr.isProficient}
              savingThrows={attr.savingThrows}
              saveNotes={attr.saveNotes}
              checkNotes={attr.checkNotes}
              sources={attr.sources}
            >
              <div className="attribute">
                <p>{attr.label}</p>
                <div className="attribute-value-container">
                  {attr.isProficient && (
                    <img
                      src={Dice_Icon}
                      alt="Proficient saving throw"
                      className="proficient-icon"
                    />
                  )}
                  <p className="attribute-value">{attr.value}</p>
                </div>
              </div>
            </AbilityScorePopup>
          </div>
        ))}
      </div>

      <p className="shared-margin subheading">
        <img src={Left_Curlicue_Icon} alt="" className="curlicue" />
        Conditions
        <img src={Right_Curlicue_Icon} alt="" className="curlicue" />
      </p>

      <div className="conditions shared-margin">
        {conditionEntries.length === 0 && (
          <p className="conditions-empty">No active conditions.</p>
        )}
        {conditionEntries.map((condition) => {
          const isPermanent = !!condition.permanent;
          const isUntilRemoved =
            !isPermanent && !Number.isFinite(condition.remainingTurns);
          const level = condition.level;
          let durationLabel;
          if (isPermanent) {
            durationLabel = "Always active";
          } else if (level) {
            durationLabel = `Level ${level} of ${condition.levels} · until removed`;
          } else if (isUntilRemoved) {
            durationLabel = "Until removed";
          } else {
            durationLabel = `${condition.remainingTurns} turn${condition.remainingTurns === 1 ? "" : "s"} remaining`;
          }

          return (
            <ConditionPopup
              key={condition.id}
              icon={condition.icon}
              title={condition.title}
              subtitle={condition.subtitle}
              text={condition.text}
              duration={durationLabel}
            >
              <div
                className="condition-content"
                onContextMenu={(event) => {
                  if (isPermanent) {
                    return;
                  }
                  event.preventDefault();
                  removeCondition(condition.id);
                }}
                title={isPermanent ? "Always active" : "Right-click to remove"}
              >
                <div className="condition-image-container">
                  <ConditionIcon
                    condition={condition}
                    className="condition-icon"
                  />
                  <p className="condition-duration">
                    {level
                      ? level
                      : isPermanent || isUntilRemoved
                        ? "∞"
                        : condition.remainingTurns}
                  </p>
                </div>
                <p>{level ? `${condition.title} ${level}` : condition.title}</p>
                {level && (
                  <span className="condition-level-steps">
                    <button
                      type="button"
                      className="condition-level-step"
                      onClick={() => adjustConditionLevel(condition.id, -1)}
                      aria-label={`Lower ${condition.title} to level ${level - 1}`}
                      title={level > 1 ? "One level less" : "Remove"}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="condition-level-step"
                      onClick={() => adjustConditionLevel(condition.id, 1)}
                      disabled={level >= condition.levels}
                      aria-label={`Raise ${condition.title} to level ${level + 1}`}
                      title="One level more"
                    >
                      +
                    </button>
                  </span>
                )}
                {!isPermanent && (
                  <button
                    type="button"
                    className="condition-remove"
                    onClick={() => removeCondition(condition.id)}
                    aria-label={`Remove ${condition.title}`}
                    title="Remove"
                  >
                    ×
                  </button>
                )}
              </div>
            </ConditionPopup>
          );
        })}

        {pickerGroups.length > 0 && (
          <div className="condition-picker">
            <button
              type="button"
              className="condition-picker-toggle"
              onClick={() => setIsPickerOpen((open) => !open)}
            >
              {isPickerOpen ? "− Cancel" : "+ Apply condition"}
            </button>
            {isPickerOpen &&
              pickerGroups.map((group) => (
                <div key={group.id} className="condition-picker-group">
                  <p className="condition-picker-heading">{group.label}</p>
                  <ul
                    className="condition-picker-list"
                    aria-label={group.label}
                  >
                    {group.conditions.map((condition) => (
                      <li key={condition.id}>
                        <button
                          type="button"
                          className="condition-picker-item"
                          onClick={() => handleApplyFromPicker(condition.id)}
                        >
                          <ConditionIcon
                            condition={condition}
                            className="condition-picker-icon"
                          />
                          <span>{condition.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        )}
      </div>

      {RESISTANCES.length > 0 && (
        <>
          <p className="shared-margin subheading">
            <img src={Left_Curlicue_Icon} alt="" className="curlicue" />
            Resistances
            <img src={Right_Curlicue_Icon} alt="" className="curlicue" />
          </p>
          <div className="resistances shared-margin-small">
            {RESISTANCES.map((resistance) => (
              <ResistancePopup
                key={resistance.id}
                title={resistance.title}
                rules={resistance.rules}
                positionPreference="vertical"
              >
                <img
                  src={resistance.icon}
                  alt={resistance.label}
                  className="resistance-icon"
                />
              </ResistancePopup>
            ))}
          </div>
        </>
      )}

      {FEATURES.length > 0 && (
        <>
          <p className="shared-margin subheading">
            <img src={Left_Curlicue_Icon} alt="" className="curlicue" />
            Notable Features
            <img src={Right_Curlicue_Icon} alt="" className="curlicue" />
          </p>
          <div className="features shared-margin">
            {FEATURES.map((feature, index) => (
              <FeaturePopup
                key={index}
                icon={feature.icon}
                title={feature.title}
                subtitle={feature.subtitle}
                text={feature.text}
              >
                <div className="feature-content">
                  <img
                    src={feature.icon}
                    alt={feature.title}
                    className="hover-icon"
                  />
                  <p>{feature.title}</p>
                </div>
              </FeaturePopup>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default CharacterSidebar;
