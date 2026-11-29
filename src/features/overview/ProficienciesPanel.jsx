import { useState } from "react";
import Gold_Star_Icon from "@/assets/layout/left_display/Gold_Star_Icon.webp";
import Left_Curlicue_Icon from "@/assets/layout/left_display/gold_curl_curlicue_left.svg";
import Right_Curlicue_Icon from "@/assets/layout/left_display/gold_curl_curlicue_right.svg";
import AbilityScorePopup from "@/components/popups/AbilityScorePopup";
import SkillPopup from "@/components/popups/SkillPopup";
import skillsData from "@/data/character/skills";
import { ABILITY_NAMES, formatBonus } from "@/lib/rules/core";
import { SKILL_GROUPS } from "@/lib/rules/skills";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useAbilityRows } from "@/state/useAbilityRows";
import { useHitDice } from "@/state/useHitDice";
import { useSlice } from "@/state/characterStore";
import { healthSlice, identitySlice } from "@/state/slices";

// The corner mark on a saving throw a condition changes.
const SAVE_FLAGS = { fail: "Fail", disadvantage: "Dis", advantage: "Adv" };

const formatModifier = (value) => (value === 0 ? "0" : formatBonus(value));

const renderDivider = (title) => (
  <h3 className="detailed-divider">
    <img src={Left_Curlicue_Icon} alt="" aria-hidden="true" />
    <span>{title}</span>
    <img src={Right_Curlicue_Icon} alt="" aria-hidden="true" />
  </h3>
);

const describeList = (items, emptyLabel) =>
  items.length > 0 ? items.join(", ") : emptyLabel;

const ProficienciesPanel = () => {
  const [viewMode, setViewMode] = useState("scroll");
  const {
    sheet,
    classes,
    totalLevel,
    modifiers,
    skills,
    proficiencyBonus,
    armorClass,
    initiative,
    passivePerception,
    carryingCapacity,
    speed,
    speedSources,
    checkDisadvantageFrom,
  } = useCharacterStats();
  const hitDice = useHitDice();
  const checkNotes =
    checkDisadvantageFrom.length > 0
      ? [`Disadvantage on checks (${checkDisadvantageFrom.join(", ")})`]
      : [];
  const abilityRows = useAbilityRows();
  const [health] = useSlice(healthSlice);
  const [identity] = useSlice(identitySlice);

  const isScrollView = viewMode === "scroll";
  const proficiencyLabel = `Proficiency Bonus (${formatBonus(proficiencyBonus)})`;

  const skillGroups = SKILL_GROUPS.map((group) => ({
    ability: group.ability,
    heading: `${ABILITY_NAMES[group.ability]} (${formatModifier(modifiers[group.ability])})`,
    skills: group.skills.map((name) => ({
      name,
      ...skills[name],
      modifier: formatModifier(skills[name].bonus),
    })),
  }));

  const identityRows = [
    {
      label: "Hit Points",
      value: `${health.currentHp} / ${health.maxHp}`,
      detail: health.tempHp > 0 ? `+${health.tempHp} temporary` : null,
    },
    { label: "Armour Class", value: String(armorClass) },
    ...classes.map((entry) => ({
      label: "Class",
      value: `Lv ${entry.level} ${entry.name}`,
      detail: entry.subclass || null,
    })),
    ...(classes.length > 1
      ? [{ label: "Character Level", value: String(totalLevel) }]
      : []),
    { label: "Race", value: sheet.race || "—" },
    { label: "Background", value: sheet.background || "—" },
  ];

  const attributeRows = [
    { label: "Initiative", value: formatBonus(initiative) },
    {
      label: "Movement Speed",
      value: `${speed}ft`,
      detail: speedSources.length > 0 ? speedSources.join(", ") : null,
    },
    ...(sheet.darkvision > 0
      ? [{ label: "Darkvision Range", value: `${sheet.darkvision}ft` }]
      : []),
    { label: "Passive Perception", value: String(passivePerception) },
    {
      label: "Hit Dice",
      value: hitDice.isAnySpent ? hitDice.remainingText : hitDice.totalText,
      detail: hitDice.isAnySpent ? `of ${hitDice.totalText}` : null,
    },
    { label: "Type", value: sheet.creatureType },
    { label: "Size", value: sheet.size },
    ...(identity.persona.weight
      ? [{ label: "Weight", value: identity.persona.weight }]
      : []),
    { label: "Carrying Capacity", value: `${carryingCapacity}lb` },
  ];

  const proficiencyRows = [
    {
      label: "Armour",
      value: describeList(sheet.proficiencies.armour, "None"),
    },
    {
      label: "Weapons",
      value: describeList(sheet.proficiencies.weapons, "None"),
    },
    { label: "Tools", value: describeList(sheet.proficiencies.tools, "None") },
    { label: "Languages", value: describeList(identity.languages, "None") },
    ...(sheet.feats.length > 0
      ? [{ label: "Feats", value: sheet.feats.join(", ") }]
      : []),
  ];

  const tags = [
    ...sheet.tags,
    ...classes.map((entry) => entry.name),
    ...classes.map((entry) => entry.subclass).filter(Boolean),
  ];

  return (
    <article className="panel proficiencies-panel">
      <header className="panel-header proficiencies-header">
        <h2 className="visually-hidden">Proficiencies</h2>

        <div
          className="proficiency-view-toggle"
          role="tablist"
          aria-label="Proficiency panel mode"
        >
          <button
            type="button"
            className={isScrollView ? "is-active" : ""}
            role="tab"
            aria-selected={isScrollView}
            onClick={() => setViewMode("scroll")}
          >
            Skills
          </button>
          <button
            type="button"
            className={!isScrollView ? "is-active" : ""}
            role="tab"
            aria-selected={!isScrollView}
            onClick={() => setViewMode("detailed")}
          >
            Character
          </button>
        </div>

        <p className="proficiency-bonus" title={proficiencyLabel}>
          <img src={Gold_Star_Icon} alt="" aria-hidden="true" />
          <span className="proficiency-bonus-label">Proficiency</span>
          <strong>{formatBonus(proficiencyBonus)}</strong>
        </p>
      </header>

      {isScrollView ? (
        <div className="proficiencies-scroll">
          {skillGroups.map((group) => (
            <section key={group.ability} className="proficiency-group">
              <h3>{group.heading}</h3>
              <ul>
                {group.skills.map((skill) => {
                  const meta = skillsData[skill.name] || {};
                  return (
                    <SkillPopup
                      key={skill.name}
                      as="li"
                      className="proficiency-row"
                      name={skill.name}
                      ability={meta.ability}
                      modifier={skill.modifier}
                      description={meta.description}
                      effect={meta.effect}
                      notes={checkNotes}
                    >
                      <div className="proficiency-skill">
                        {meta.icon && <img src={meta.icon} alt="" />}
                        <span>{skill.name}</span>
                      </div>
                      <div className="proficiency-modifier">
                        {skill.proficient && (
                          <img
                            src={Gold_Star_Icon}
                            alt={skill.expertise ? "Expertise" : "Proficient"}
                            className={skill.expertise ? "is-expertise" : ""}
                          />
                        )}
                        <span>{skill.modifier}</span>
                        {checkNotes.length > 0 && (
                          <em
                            className="proficiency-flag"
                            title={checkNotes[0]}
                          >
                            Dis
                          </em>
                        )}
                      </div>
                    </SkillPopup>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="proficiencies-detailed">
          <section className="detailed-card">
            {identityRows.map((row, index) => (
              <div className="detailed-row" key={`${row.label}-${index}`}>
                <p className="detailed-label">{row.label}</p>
                <div className="detailed-value-block">
                  <p className="detailed-value">{row.value}</p>
                  {row.detail && <p className="detailed-note">{row.detail}</p>}
                </div>
              </div>
            ))}
          </section>

          {renderDivider("Attributes")}

          <section className="detailed-card">
            {attributeRows.map((row) => (
              <div className="detailed-row" key={row.label}>
                <p className="detailed-label">{row.label}</p>
                <div className="detailed-value-block">
                  <p className="detailed-value">{row.value}</p>
                  {row.detail && <p className="detailed-note">{row.detail}</p>}
                </div>
              </div>
            ))}
          </section>

          {renderDivider(proficiencyLabel)}

          <section className="detailed-card">
            {proficiencyRows.map((row) => (
              <div className="detailed-row is-wrapping" key={row.label}>
                <p className="detailed-label">{row.label}</p>
                <p className="detailed-value">{row.value}</p>
              </div>
            ))}
          </section>

          {renderDivider("Saving Throw Bonus")}

          <section className="saving-throws-grid">
            {abilityRows.map((row) => (
              <AbilityScorePopup
                key={row.ability}
                icon={row.icon}
                title={row.title}
                subtitle="Ability"
                text={row.description}
                value={row.value}
                savingThrows={row.savingThrows}
                saveNotes={row.saveNotes}
                checkNotes={row.checkNotes}
                sources={row.sources}
              >
                <div
                  className={[
                    "saving-throw-chip",
                    row.isProficient ? "is-proficient" : "",
                    row.saveMode !== "normal" ? `is-save-${row.saveMode}` : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span>{row.ability}</span>
                  <strong>{formatBonus(row.saveBonus)}</strong>
                  {row.saveMode !== "normal" && (
                    <em className="saving-throw-flag" title={row.saveNotes[0]}>
                      {SAVE_FLAGS[row.saveMode]}
                    </em>
                  )}
                </div>
              </AbilityScorePopup>
            ))}
          </section>

          {tags.length > 0 && (
            <>
              {renderDivider("Tags")}

              <section className="detailed-tags">
                {tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </section>
            </>
          )}
        </div>
      )}
    </article>
  );
};

export default ProficienciesPanel;
