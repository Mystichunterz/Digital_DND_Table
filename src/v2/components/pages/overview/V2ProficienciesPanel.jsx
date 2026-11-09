import { useMemo, useState } from "react";
import Acrobatics_Icon from "../../../../assets/skills/Acrobatics_Icon.png";
import Animal_Handling_Icon from "../../../../assets/skills/Animal_Handling_Icon.png";
import Arcana_Icon from "../../../../assets/skills/Arcana_Icon.png";
import Athletics_Icon from "../../../../assets/skills/Athletics_Icon.png";
import Deception_Icon from "../../../../assets/skills/Deception_Icon.png";
import History_Icon from "../../../../assets/skills/History_Icon.png";
import Insight_Icon from "../../../../assets/skills/Insight_Icon.png";
import Intimidation_Icon from "../../../../assets/skills/Intimidation_Icon.png";
import Investigation_Icon from "../../../../assets/skills/Investigation_Icon.png";
import Medicine_Icon from "../../../../assets/skills/Medicine_Icon.png";
import Nature_Icon from "../../../../assets/skills/Nature_Icon.png";
import Perception_Icon from "../../../../assets/skills/Perception_Icon.png";
import Performance_Icon from "../../../../assets/skills/Performance_Icon.png";
import Persuasion_Icon from "../../../../assets/skills/Persuasion_Icon.png";
import Religion_Icon from "../../../../assets/skills/Religion_Icon.png";
import Stealth_Icon from "../../../../assets/skills/Stealth_Icon.png";
import Sleight_of_Hand_Icon from "../../../../assets/skills/Sleight_of_Hand_Icon.png";
import Survival_Icon from "../../../../assets/skills/Survival_Icon.png";
import Gold_Star_Icon from "../../../../assets/layout/left_display/Gold_Star_Icon.png";
import Left_Curlicue_Icon from "../../../../assets/layout/left_display/gold_curl_curlicue_left.svg";
import Right_Curlicue_Icon from "../../../../assets/layout/left_display/gold_curl_curlicue_right.svg";
import AbilityScorePopup from "../../popups/AbilityScorePopup";
import SkillPopup from "../../popups/SkillPopup";
import abilityScoresData from "../../../../data/abilityScoresData";
import skillsData from "../../../../data/skillsData";
import { useCharacterStats } from "../../../state/CharacterStatsContext";

const SKILL_GROUPS = [
  {
    ability: "STR",
    label: "Strength",
    skills: [{ icon: Athletics_Icon, name: "Athletics", isProficient: true }],
  },
  {
    ability: "DEX",
    label: "Dexterity",
    skills: [
      { icon: Acrobatics_Icon, name: "Acrobatics", isProficient: false },
      { icon: Stealth_Icon, name: "Stealth", isProficient: false },
      {
        icon: Sleight_of_Hand_Icon,
        name: "Sleight of Hand",
        isProficient: false,
      },
    ],
  },
  {
    ability: "INT",
    label: "Intelligence",
    skills: [
      { icon: Investigation_Icon, name: "Investigation", isProficient: false },
      { icon: History_Icon, name: "History", isProficient: false },
      { icon: Arcana_Icon, name: "Arcana", isProficient: false },
      { icon: Nature_Icon, name: "Nature", isProficient: false },
      { icon: Religion_Icon, name: "Religion", isProficient: false },
    ],
  },
  {
    ability: "WIS",
    label: "Wisdom",
    skills: [
      {
        icon: Animal_Handling_Icon,
        name: "Animal Handling",
        isProficient: false,
      },
      { icon: Insight_Icon, name: "Insight", isProficient: true },
      { icon: Medicine_Icon, name: "Medicine", isProficient: false },
      { icon: Perception_Icon, name: "Perception", isProficient: true },
      { icon: Survival_Icon, name: "Survival", isProficient: false },
    ],
  },
  {
    ability: "CHA",
    label: "Charisma",
    skills: [
      { icon: Performance_Icon, name: "Performance", isProficient: false },
      { icon: Deception_Icon, name: "Deception", isProficient: true },
      { icon: Intimidation_Icon, name: "Intimidation", isProficient: true },
      { icon: Persuasion_Icon, name: "Persuasion", isProficient: true },
    ],
  },
];

// Paladin is the starting class, so saves come from Paladin only.
const SAVE_ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];
const SAVE_PROFICIENT = new Set(["WIS", "CHA"]);

const formatMod = (value) => (value >= 0 ? `+${value}` : `${value}`);

const detailedIdentityRows = [
  { label: "Hit Points", value: "61 / 61" },
  { label: "Armour Class", value: "18" },
  {
    label: "Class",
    value: "Lv 6 Paladin",
    detail: "Oath of Vengeance",
  },
  {
    label: "Class",
    value: "Lv 3 Sorcerer",
    detail: "Divine Soul",
  },
  { label: "Race", value: "Wood Half-Elf" },
  { label: "Background", value: "Soldier" },
];

const detailedAttributeRows = [
  { label: "Initiative", value: "+2" },
  { label: "Movement Speed", value: "35ft" },
  { label: "Darkvision Range", value: "60ft" },
  { label: "Type", value: "Humanoid" },
  { label: "Size", value: "Medium" },
  { label: "Weight", value: "75kg" },
  { label: "Carrying Capacity", value: "240lb" },
];

const detailedProficiencyRows = [
  { count: "x4", label: "Armour" },
  { count: "ALL", label: "Simple Weapons" },
  { count: "ALL", label: "Martial Weapons" },
  { count: "OK", label: "Deck of Cards" },
];

const detailedTags = [
  "Humanoid",
  "Melee",
  "Frontline",
  "Paladin",
  "Sorcerer",
  "Oath of Vengeance",
  "Divine Soul",
];

const renderDivider = (title) => (
  <h3 className="v2-detailed-divider">
    <img src={Left_Curlicue_Icon} alt="" aria-hidden="true" />
    <span>{title}</span>
    <img src={Right_Curlicue_Icon} alt="" aria-hidden="true" />
  </h3>
);

const V2ProficienciesPanel = () => {
  const [viewMode, setViewMode] = useState("scroll");
  const { modifiers, proficiencyBonus } = useCharacterStats();

  const isScrollView = viewMode === "scroll";

  const proficienciesData = useMemo(
    () =>
      SKILL_GROUPS.map((group) => {
        const abilityMod = modifiers[group.ability] ?? 0;
        return {
          attribute: `${group.label} (${formatMod(abilityMod)})`,
          skills: group.skills.map((skill) => ({
            ...skill,
            modifier: formatMod(
              abilityMod + (skill.isProficient ? proficiencyBonus : 0),
            ),
          })),
        };
      }),
    [modifiers, proficiencyBonus],
  );

  const savingThrowBonuses = useMemo(
    () =>
      SAVE_ABILITIES.map((ability) => ({
        ability,
        bonus: formatMod(
          (modifiers[ability] ?? 0) +
            (SAVE_PROFICIENT.has(ability) ? proficiencyBonus : 0),
        ),
      })),
    [modifiers, proficiencyBonus],
  );

  const proficiencyBonusLabel = formatMod(proficiencyBonus);

  return (
    <article className="v2-overview-panel v2-proficiencies-panel">
      <header className="v2-overview-panel-header v2-proficiencies-header">
        <div className="v2-proficiencies-heading-group">
          <h2>{isScrollView ? "Proficiencies" : "Character"}</h2>
        </div>

        <div
          className="v2-proficiency-view-toggle"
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
            Proficiencies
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
      </header>

      {isScrollView && (
        <p className="v2-proficiency-bonus">
          <img src={Gold_Star_Icon} alt="Proficiency" />
          Proficiency Bonus ({proficiencyBonusLabel})
        </p>
      )}

      {isScrollView ? (
        <div className="v2-proficiencies-scroll">
          {proficienciesData.map((group) => (
            <section key={group.attribute} className="v2-proficiency-group">
              <h3>{group.attribute}</h3>
              <ul>
                {group.skills.map((skill) => {
                  const meta = skillsData[skill.name] || {};
                  return (
                    <SkillPopup
                      key={skill.name}
                      as="li"
                      className="v2-proficiency-row"
                      name={skill.name}
                      ability={meta.ability}
                      modifier={skill.modifier}
                      description={meta.description}
                      effect={meta.effect}
                    >
                      <div className="v2-proficiency-skill">
                        <img src={skill.icon} alt={skill.name} />
                        <span>{skill.name}</span>
                      </div>
                      <div className="v2-proficiency-modifier">
                        {skill.isProficient && (
                          <img src={Gold_Star_Icon} alt="Proficient" />
                        )}
                        <span>{skill.modifier}</span>
                      </div>
                    </SkillPopup>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="v2-proficiencies-detailed">
          <section className="v2-detailed-card">
            {detailedIdentityRows.map((row, index) => (
              <div className="v2-detailed-row" key={`${row.label}-${index}`}>
                <p className="v2-detailed-label">{row.label}</p>
                <div className="v2-detailed-value-block">
                  <p className="v2-detailed-value">{row.value}</p>
                  {row.detail && (
                    <p className="v2-detailed-note">{row.detail}</p>
                  )}
                </div>
              </div>
            ))}
          </section>

          {renderDivider("Attributes")}

          <section className="v2-detailed-card">
            {detailedAttributeRows.map((row) => (
              <div className="v2-detailed-row" key={row.label}>
                <p className="v2-detailed-label">{row.label}</p>
                <p className="v2-detailed-value">{row.value}</p>
              </div>
            ))}
          </section>

          {renderDivider(`Proficiency Bonus (${proficiencyBonusLabel})`)}

          <section className="v2-detailed-card v2-proficiency-summary-list">
            {detailedProficiencyRows.map((row) => (
              <div className="v2-proficiency-summary-row" key={row.label}>
                <span className="v2-proficiency-summary-count">
                  {row.count}
                </span>
                <span className="v2-proficiency-summary-label">
                  {row.label}
                </span>
              </div>
            ))}
          </section>

          {renderDivider("Saving Throw Bonus")}

          <section className="v2-saving-throws-grid">
            {savingThrowBonuses.map((save) => {
              const ability = abilityScoresData.find(
                (entry) => entry.label === save.ability,
              );
              const chip = (
                <div className="v2-saving-throw-chip">
                  <span>{save.ability}</span>
                  <strong>{save.bonus}</strong>
                </div>
              );

              if (!ability) {
                return (
                  <div
                    className="v2-saving-throw-chip"
                    key={save.ability}
                  >
                    <span>{save.ability}</span>
                    <strong>{save.bonus}</strong>
                  </div>
                );
              }

              const liveSavingThrows = [`${ability.title}, ${save.bonus}`];

              return (
                <AbilityScorePopup
                  key={save.ability}
                  icon={ability.icon}
                  title={ability.title}
                  subtitle="Ability"
                  text={ability.description}
                  value={ability.value}
                  savingThrows={liveSavingThrows}
                  sources={ability.sources}
                >
                  {chip}
                </AbilityScorePopup>
              );
            })}
          </section>

          {renderDivider("Tags")}

          <section className="v2-detailed-tags">
            {detailedTags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </section>
        </div>
      )}
    </article>
  );
};

export default V2ProficienciesPanel;
