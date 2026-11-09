import { useCharacterStats } from "../../state/CharacterStatsContext";
import { CLASSES, getLevelUp } from "../../data/classProgression";
import {
  abilityModifier,
  proficiencyBonusFor,
  totalLevelFor,
} from "../../data/characterStats";
import { getFeat } from "../../data/feats";
import { getFightingStyle } from "../../data/fightingStyles";
import { getMetamagic } from "../../data/metamagic";
import { SPELL_LISTS } from "../../data/classSpellLists";

const ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

const formatBonus = (value) => (value >= 0 ? `+${value}` : `${value}`);

const findSpellName = (spellId) => {
  if (!spellId) return null;
  for (const list of Object.values(SPELL_LISTS)) {
    for (const spells of Object.values(list)) {
      const found = spells.find((s) => s.id === spellId);
      if (found) return found.name;
    }
  }
  return spellId;
};

const V2LevelUpPreview = ({ draft, classLevels }) => {
  const { baseScores } = useCharacterStats();

  // Apply pending ASI deltas (or feat-granted +1) to the preview.
  const previewScores = { ...baseScores };
  let abilityDeltas = {};
  if (draft.classId && draft.asi.mode === "asi") {
    abilityDeltas = draft.asi.abilityDeltas;
  } else if (draft.classId && draft.asi.mode === "feat" && draft.asi.featId) {
    const feat = getFeat(draft.asi.featId);
    abilityDeltas = feat?.asi ?? {};
  }
  for (const [ability, delta] of Object.entries(abilityDeltas)) {
    previewScores[ability] = (previewScores[ability] ?? 0) + delta;
  }

  // Apply the pending class level for total level + prof bonus preview.
  const previewLevels = { ...classLevels };
  if (draft.classId) {
    previewLevels[draft.classId] = (previewLevels[draft.classId] ?? 0) + 1;
  }
  const previewTotal = totalLevelFor(previewLevels);
  const previewProf = proficiencyBonusFor(previewTotal);

  return (
    <div className="v2-levelup-preview-card">
      <h3 className="v2-levelup-preview-name">Sariel Hewlett</h3>
      <ul className="v2-levelup-preview-classes">
        {Object.entries(previewLevels).map(([classId, lvl]) => {
          const klass = CLASSES[classId];
          if (!klass || !lvl) return null;
          const wasUpdated =
            draft.classId === classId && (classLevels[classId] ?? 0) < lvl;
          return (
            <li key={classId} className="v2-levelup-preview-class">
              <span className={wasUpdated ? "is-bumped" : ""}>
                Level {lvl} {klass.label}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="v2-levelup-preview-total">
        Total Character Level: <strong>{previewTotal}</strong>
      </p>
      <p className="v2-levelup-preview-prof">
        Proficiency: <strong>{formatBonus(previewProf)}</strong>
      </p>

      <table className="v2-levelup-preview-abilities">
        <tbody>
          <tr>
            {ABILITIES.map((ability) => (
              <th key={ability}>{ability}</th>
            ))}
          </tr>
          <tr>
            {ABILITIES.map((ability) => {
              const score = previewScores[ability] ?? 0;
              const baseScore = baseScores[ability] ?? 0;
              const bumped = score !== baseScore;
              return (
                <td key={ability} className={bumped ? "is-bumped" : ""}>
                  {score}
                  <span className="ability-mod">
                    {formatBonus(abilityModifier(score))}
                  </span>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>

      {renderUpcoming(draft, classLevels)}
    </div>
  );
};

const renderUpcoming = (draft, classLevels) => {
  if (!draft.classId) return null;
  const newLevel = (classLevels[draft.classId] ?? 0) + 1;
  const levelUp = getLevelUp(draft.classId, newLevel);
  if (!levelUp) return null;

  const items = [];
  for (const feature of levelUp.features ?? []) {
    items.push({ key: `feat-${feature.id}`, label: feature.title });
  }
  if (draft.fightingStyleId) {
    const style = getFightingStyle(draft.fightingStyleId);
    items.push({
      key: "fightingStyle",
      label: `Fighting Style: ${style?.name ?? draft.fightingStyleId}`,
    });
  }
  if (draft.metamagicIds.length > 0) {
    const names = draft.metamagicIds
      .map((id) => getMetamagic(id)?.name ?? id)
      .join(", ");
    items.push({ key: "metamagic", label: `Metamagic: ${names}` });
  }
  if (draft.learnedCantripId) {
    items.push({
      key: "cantrip",
      label: `Cantrip: ${findSpellName(draft.learnedCantripId)}`,
    });
  }
  if (draft.learnedSpellId) {
    items.push({
      key: "spell",
      label: `Spell: ${findSpellName(draft.learnedSpellId)}`,
    });
  }
  if (draft.asi.mode === "feat" && draft.asi.featId) {
    const feat = getFeat(draft.asi.featId);
    items.push({ key: "feat", label: `Feat: ${feat?.name ?? draft.asi.featId}` });
  }

  if (items.length === 0) return null;

  return (
    <div className="v2-levelup-preview-grants">
      <p className="v2-levelup-preview-grants-heading">Pending grants</p>
      <ul>
        {items.map((it) => (
          <li key={it.key}>{it.label}</li>
        ))}
      </ul>
    </div>
  );
};

export default V2LevelUpPreview;
