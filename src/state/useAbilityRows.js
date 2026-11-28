import { useMemo } from "react";
import abilityScoresData from "@/data/character/abilityScores";
import { getActiveAbilityScoreSources } from "@/data/conditionsCatalog";
import { formatBonus } from "@/lib/rules/core";
import { useConditions } from "./ConditionsContext";
import { useCharacterStats } from "./CharacterStatsContext";

// One row per ability with everything the ability popups show: the live
// score and modifier, the saving throw with each contribution spelled
// out, and where the score's points come from.
export const useAbilityRows = () => {
  const { activeConditions } = useConditions();
  const {
    sheet,
    effectiveScores,
    modifiers,
    abilityScoreModifiers,
    saves,
    savingThrowSources,
    savingThrowBonus,
  } = useCharacterStats();

  return useMemo(
    () =>
      abilityScoresData.map((meta) => {
        const ability = meta.label;
        const base = sheet.abilityScores[ability];
        const delta = abilityScoreModifiers[ability] ?? 0;
        const save = saves[ability];

        const conditionSources = getActiveAbilityScoreSources(
          activeConditions,
          ability,
        ).map(
          (source) =>
            `**${source.delta > 0 ? "+" : ""}${source.delta}** from ${source.title}`,
        );

        return {
          ...meta,
          ability,
          base,
          delta,
          value: effectiveScores[ability],
          modifier: modifiers[ability],
          isPrimary: sheet.primaryAbility === ability,
          isProficient: save.proficient,
          // Total saving throw bonus, including auras and other conditions.
          saveBonus: save.bonus + savingThrowBonus,
          // "<source>, <bonus>" pairs, the format AbilityScorePopup parses.
          savingThrows: [
            `${meta.title}, ${formatBonus(modifiers[ability])}`,
            ...(save.proficient
              ? [`Proficiency, ${formatBonus(save.bonus - modifiers[ability])}`]
              : []),
            ...savingThrowSources.map(
              (source) => `${source.title}, ${formatBonus(source.bonus)}`,
            ),
          ],
          sources: [
            ...(sheet.abilityNotes[ability] ?? [`**${base}** Base`]),
            ...conditionSources,
          ],
        };
      }),
    [
      activeConditions,
      sheet,
      effectiveScores,
      modifiers,
      abilityScoreModifiers,
      saves,
      savingThrowSources,
      savingThrowBonus,
    ],
  );
};
