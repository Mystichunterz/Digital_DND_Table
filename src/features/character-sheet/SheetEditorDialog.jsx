import { useState } from "react";
import Dialog from "@/components/dialog/Dialog";
import {
  ABILITY_KEYS,
  ABILITY_NAMES,
  MAX_CHARACTER_LEVEL,
  SCORE_MAX,
  SCORE_MIN,
  abilityModifier,
  formatBonus,
} from "@/lib/rules/core";
import { CLASS_CATALOG, CLASS_IDS, resolveClass } from "@/lib/rules/classes";
import { FIGHTING_STYLES } from "@/lib/rules/fightingStyles";
import { METAMAGIC, metamagicKnownAtLevel } from "@/lib/rules/metamagic";
import { SKILL_GROUPS } from "@/lib/rules/skills";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import DraftField from "./DraftField";
import { isFiniteNumber, parseInteger, parseList } from "./draftParsers";
import "./sheet-dialogs.scss";

const TABS = [
  { id: "basics", label: "Basics" },
  { id: "abilities", label: "Abilities & Skills" },
  { id: "combat", label: "Combat & Proficiencies" },
];

const SKILL_STATES = ["none", "proficient", "expertise"];
const SKILL_STATE_LABELS = {
  none: "Not proficient",
  proficient: "Proficient",
  expertise: "Expertise",
};

const toggleEntry = (list, entry) =>
  list.includes(entry)
    ? list.filter((item) => item !== entry)
    : [...list, entry];

const inRange = (min, max) => (value) =>
  Number.isFinite(value) && value >= min && value <= max;

const SheetEditorDialog = ({ onClose }) => {
  const {
    sheet,
    updateSheet,
    totalLevel,
    rulesProficiencyBonus,
    proficiencyBonus,
    skills,
    saves,
  } = useCharacterStats();
  const [activeTab, setActiveTab] = useState("basics");

  const setField = (key) => (value) => updateSheet({ [key]: value });

  const sorcererLevel =
    sheet.classes.find((entry) => entry.id === "sorcerer")?.level ?? 0;
  const metamagicAllowance = metamagicKnownAtLevel(sorcererLevel);

  const updateClass = (index, patch) =>
    updateSheet((current) => ({
      ...current,
      classes: current.classes.map((entry, i) =>
        i === index ? { ...entry, ...patch } : entry,
      ),
    }));

  const removeClass = (index) =>
    updateSheet((current) => ({
      ...current,
      classes: current.classes.filter((_, i) => i !== index),
    }));

  const addClass = (classId) => {
    if (!classId) return;
    updateSheet((current) => ({
      ...current,
      classes: [...current.classes, { id: classId, level: 1, subclass: "" }],
    }));
  };

  const setScore = (ability) => (value) =>
    updateSheet((current) => ({
      ...current,
      abilityScores: { ...current.abilityScores, [ability]: value },
    }));

  const toggleSave = (ability) =>
    updateSheet((current) => ({
      ...current,
      saveProficiencies: current.saveProficiencies.includes(ability)
        ? current.saveProficiencies.filter((key) => key !== ability)
        : [...current.saveProficiencies, ability],
    }));

  const skillState = (name) =>
    sheet.skillExpertise.includes(name)
      ? "expertise"
      : sheet.skillProficiencies.includes(name)
        ? "proficient"
        : "none";

  const cycleSkill = (name) => {
    const next =
      SKILL_STATES[
        (SKILL_STATES.indexOf(skillState(name)) + 1) % SKILL_STATES.length
      ];
    updateSheet((current) => {
      const without = (list) => list.filter((entry) => entry !== name);
      return {
        ...current,
        skillProficiencies:
          next === "none"
            ? without(current.skillProficiencies)
            : [...without(current.skillProficiencies), name],
        skillExpertise:
          next === "expertise"
            ? [...without(current.skillExpertise), name]
            : without(current.skillExpertise),
      };
    });
  };

  const setProficiencyList = (key) => (list) =>
    updateSheet((current) => ({
      ...current,
      proficiencies: { ...current.proficiencies, [key]: list },
    }));

  const availableClassIds = CLASS_IDS.filter(
    (id) => !sheet.classes.some((entry) => entry.id === id),
  );
  const isOverridden = sheet.proficiencyBonusOverride !== null;

  return (
    <Dialog
      title="Edit Sheet"
      subtitle="Changes are saved as you make them."
      onClose={onClose}
      size="large"
      className="sheet-editor-dialog"
      footer={
        <button
          type="button"
          className="dialog-button is-primary"
          onClick={onClose}
        >
          Done
        </button>
      }
    >
      <div
        className="sheet-editor-tabs"
        role="tablist"
        aria-label="Sheet sections"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? "is-active" : ""}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "basics" && (
        <div className="sheet-editor-pane">
          <div className="sheet-editor-grid">
            <label className="sheet-editor-field">
              <span>Name</span>
              <DraftField
                value={sheet.name}
                onCommit={setField("name")}
                isValid={(text) => text.trim() !== ""}
                maxLength={80}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Race</span>
              <DraftField
                value={sheet.race}
                onCommit={setField("race")}
                maxLength={80}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Background</span>
              <DraftField
                value={sheet.background}
                onCommit={setField("background")}
                maxLength={80}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Primary ability</span>
              <select
                value={sheet.primaryAbility}
                onChange={(event) =>
                  setField("primaryAbility")(event.target.value)
                }
              >
                {ABILITY_KEYS.map((ability) => (
                  <option key={ability} value={ability}>
                    {ABILITY_NAMES[ability]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="sheet-editor-field">
            <span>Race description</span>
            <textarea
              rows={2}
              value={sheet.raceDescription}
              onChange={(event) =>
                setField("raceDescription")(event.target.value)
              }
              maxLength={600}
            />
          </label>

          <h3 className="sheet-editor-heading">
            Classes
            <span>Character level {totalLevel}</span>
          </h3>
          <ul className="sheet-editor-classes">
            {sheet.classes.map((entry, index) => {
              const definition = resolveClass(entry);
              return (
                <li key={entry.id}>
                  <span className="sheet-editor-class-name">
                    {definition.name}
                  </span>
                  <label>
                    <span className="visually-hidden">
                      {definition.name} level
                    </span>
                    <DraftField
                      type="number"
                      min="1"
                      max={MAX_CHARACTER_LEVEL}
                      value={entry.level}
                      parse={parseInteger}
                      isValid={inRange(1, MAX_CHARACTER_LEVEL)}
                      onCommit={(level) => updateClass(index, { level })}
                      aria-label={`${definition.name} level`}
                    />
                  </label>
                  <DraftField
                    value={entry.subclass}
                    onCommit={(subclass) => updateClass(index, { subclass })}
                    placeholder={definition.subclassLabel}
                    aria-label={`${definition.name} ${definition.subclassLabel}`}
                    maxLength={80}
                  />
                  <button
                    type="button"
                    className="sheet-editor-remove"
                    onClick={() => removeClass(index)}
                    disabled={sheet.classes.length === 1}
                    aria-label={`Remove ${definition.name}`}
                    title={
                      sheet.classes.length === 1
                        ? "A character needs at least one class"
                        : `Remove ${definition.name}`
                    }
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
          {availableClassIds.length > 0 && (
            <label className="sheet-editor-field is-inline">
              <span>Add a class</span>
              <select
                value=""
                onChange={(event) => addClass(event.target.value)}
              >
                <option value="">Choose…</option>
                {availableClassIds.map((id) => (
                  <option key={id} value={id}>
                    {CLASS_CATALOG[id].name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="sheet-editor-note">
            Editing a level here changes the sheet only. To gain a level with
            its hit points, spell slots and features, use Level Up.
          </p>
        </div>
      )}

      {activeTab === "abilities" && (
        <div className="sheet-editor-pane">
          <h3 className="sheet-editor-heading">
            Ability scores
            <span>Tick an ability for saving-throw proficiency</span>
          </h3>
          <ul className="sheet-editor-abilities">
            {ABILITY_KEYS.map((ability) => (
              <li key={ability}>
                <label>
                  <span className="sheet-editor-ability-name">
                    {ABILITY_NAMES[ability]}
                  </span>
                  <DraftField
                    type="number"
                    min={SCORE_MIN}
                    max={SCORE_MAX}
                    value={sheet.abilityScores[ability]}
                    parse={parseInteger}
                    isValid={inRange(SCORE_MIN, SCORE_MAX)}
                    onCommit={setScore(ability)}
                  />
                </label>
                <span className="sheet-editor-ability-mod">
                  {formatBonus(abilityModifier(sheet.abilityScores[ability]))}
                </span>
                <label className="sheet-editor-save">
                  <input
                    type="checkbox"
                    checked={sheet.saveProficiencies.includes(ability)}
                    onChange={() => toggleSave(ability)}
                  />
                  <span>Save {formatBonus(saves[ability].bonus)}</span>
                </label>
              </li>
            ))}
          </ul>

          <h3 className="sheet-editor-heading">
            Skills
            <span>Click to cycle: none → proficient → expertise</span>
          </h3>
          <div className="sheet-editor-skills">
            {SKILL_GROUPS.map((group) => (
              <section key={group.ability}>
                <h4>{ABILITY_NAMES[group.ability]}</h4>
                {group.skills.map((name) => {
                  const state = skillState(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`sheet-editor-skill is-${state}`}
                      onClick={() => cycleSkill(name)}
                      aria-label={`${name}: ${SKILL_STATE_LABELS[state]}`}
                      title={SKILL_STATE_LABELS[state]}
                    >
                      <span
                        className="sheet-editor-skill-mark"
                        aria-hidden="true"
                      >
                        {state === "expertise"
                          ? "★★"
                          : state === "proficient"
                            ? "★"
                            : "·"}
                      </span>
                      <span className="sheet-editor-skill-name">{name}</span>
                      <span className="sheet-editor-skill-bonus">
                        {formatBonus(skills[name].bonus)}
                      </span>
                    </button>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
      )}

      {activeTab === "combat" && (
        <div className="sheet-editor-pane">
          <div className="sheet-editor-grid is-four">
            <label className="sheet-editor-field">
              <span>Armour Class</span>
              <DraftField
                type="number"
                min="0"
                max="40"
                value={sheet.armorClass}
                parse={parseInteger}
                isValid={inRange(0, 40)}
                onCommit={setField("armorClass")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Speed (ft)</span>
              <DraftField
                type="number"
                min="0"
                max="300"
                step="5"
                value={sheet.speed}
                parse={parseInteger}
                isValid={inRange(0, 300)}
                onCommit={setField("speed")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Initiative bonus</span>
              <DraftField
                type="number"
                min="-20"
                max="20"
                value={sheet.initiativeBonus}
                parse={parseInteger}
                isValid={inRange(-20, 20)}
                onCommit={setField("initiativeBonus")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Darkvision (ft)</span>
              <DraftField
                type="number"
                min="0"
                max="600"
                step="5"
                value={sheet.darkvision}
                parse={parseInteger}
                isValid={inRange(0, 600)}
                onCommit={setField("darkvision")}
              />
            </label>
          </div>

          <h3 className="sheet-editor-heading">
            Proficiency bonus
            <span>Currently {formatBonus(proficiencyBonus)}</span>
          </h3>
          <div className="sheet-editor-proficiency">
            <label className="level-up-radio">
              <input
                type="radio"
                name="sheet-proficiency"
                checked={!isOverridden}
                onChange={() => setField("proficiencyBonusOverride")(null)}
              />
              <span>
                By the rules — {formatBonus(rulesProficiencyBonus)} at level{" "}
                {totalLevel}
              </span>
            </label>
            <label className="level-up-radio">
              <input
                type="radio"
                name="sheet-proficiency"
                checked={isOverridden}
                onChange={() =>
                  setField("proficiencyBonusOverride")(proficiencyBonus)
                }
              />
              <span>Fixed at</span>
              <DraftField
                type="number"
                className="level-up-manual"
                min="0"
                max="10"
                value={sheet.proficiencyBonusOverride ?? proficiencyBonus}
                parse={parseInteger}
                isValid={(value) =>
                  isFiniteNumber(value) && value >= 0 && value <= 10
                }
                onCommit={setField("proficiencyBonusOverride")}
                disabled={!isOverridden}
                aria-label="Fixed proficiency bonus"
              />
            </label>
          </div>

          <h3 className="sheet-editor-heading">
            Proficiencies
            <span>Separate entries with commas</span>
          </h3>
          <div className="sheet-editor-grid">
            <label className="sheet-editor-field">
              <span>Armour</span>
              <DraftField
                value={sheet.proficiencies.armour.join(", ")}
                parse={parseList}
                onCommit={setProficiencyList("armour")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Weapons</span>
              <DraftField
                value={sheet.proficiencies.weapons.join(", ")}
                parse={parseList}
                onCommit={setProficiencyList("weapons")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Tools</span>
              <DraftField
                value={sheet.proficiencies.tools.join(", ")}
                parse={parseList}
                onCommit={setProficiencyList("tools")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Feats</span>
              <DraftField
                value={sheet.feats.join(", ")}
                parse={parseList}
                onCommit={setField("feats")}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Creature type</span>
              <DraftField
                value={sheet.creatureType}
                onCommit={setField("creatureType")}
                maxLength={40}
              />
            </label>
            <label className="sheet-editor-field">
              <span>Size</span>
              <DraftField
                value={sheet.size}
                onCommit={setField("size")}
                maxLength={40}
              />
            </label>
          </div>

          <h3 className="sheet-editor-heading">
            Fighting styles
            <span>Chosen at Fighter 1, Paladin 2 or Ranger 2</span>
          </h3>
          <div className="sheet-editor-chips">
            {FIGHTING_STYLES.map((style) => {
              const isOn = sheet.fightingStyles.includes(style.id);
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={isOn}
                  title={style.summary}
                  className={
                    isOn ? "sheet-editor-chip is-on" : "sheet-editor-chip"
                  }
                  onClick={() =>
                    setField("fightingStyles")(
                      toggleEntry(sheet.fightingStyles, style.id),
                    )
                  }
                >
                  {style.name}
                </button>
              );
            })}
          </div>

          {(sorcererLevel > 0 || sheet.metamagic.length > 0) && (
            <>
              <h3 className="sheet-editor-heading">
                Metamagic
                <span>
                  {sheet.metamagic.length} chosen · a level {sorcererLevel}{" "}
                  sorcerer knows {metamagicAllowance}
                </span>
              </h3>
              <div className="sheet-editor-chips">
                {METAMAGIC.map((option) => {
                  const isOn = sheet.metamagic.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isOn}
                      title={option.summary}
                      className={
                        isOn ? "sheet-editor-chip is-on" : "sheet-editor-chip"
                      }
                      onClick={() =>
                        setField("metamagic")(
                          toggleEntry(sheet.metamagic, option.id),
                        )
                      }
                    >
                      {option.name}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <label className="sheet-editor-field">
            <span>Tags</span>
            <DraftField
              value={sheet.tags.join(", ")}
              parse={parseList}
              onCommit={setField("tags")}
            />
          </label>
        </div>
      )}
    </Dialog>
  );
};

export default SheetEditorDialog;
