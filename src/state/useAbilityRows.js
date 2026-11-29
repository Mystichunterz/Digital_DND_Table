import { useMemo } from "react";
import abilityScoresData from "@/data/character/abilityScores";
import { getActiveAbilityScoreSources } from "@/data/conditionsCatalog";
import { formatBonus } from "@/lib/rules/core";
import { useConditions } from "./ConditionsContext";
import { useCharacterStats } from "./CharacterStatsContext";

const joinLabels = (labels) => labels.join(", ");

// What conditions do to one ability's saving throws, worded for the
// popups: ["Saves fail automatically (Paralyzed)",
// "Disadvantage on saves (Restrained)"].
// `mode` is how the save would be rolled: "fail" | "advantage" |
// "disadvantage" | "normal" (advantage and disadvantage cancel).
export const describeSaveEffects = (effects) => {
  if (!effects) return { notes: [], mode: "normal" };
  const { autoFail, advantage, disadvantage } = effects;
  const notes = [
    ...(autoFail.length > 0
      ? [`Saves fail automatically (${joinLabels(autoFail)})`]
      : []),
    ...(disadvantage.length > 0
      ? [`Disadvantage on saves (${joinLabels(disadvantage)})`]
      : []),
    ...(advantage.length > 0
      ? [`Advantage on saves (${joinLabels(advantage)})`]
      : []),
  ];
  let mode = "normal";
  if (autoFail.length > 0) mode = "fail";
  else if (advantage.length > 0 && disadvantage.length === 0)
    mode = "advantage";
  else if (disadvantage.length > 0 && advantage.length === 0)
    mode = "disadvantage";
  return { notes, mode };
};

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
    saveEffects,
    checkDisadvantageFrom,
  } = useCharacterStats();

  return useMemo(
    () =>
      abilityScoresData.map((meta) => {
        const ability = meta.label;
        const base = sheet.abilityScores[ability];
        const delta = abilityScoreModifiers[ability] ?? 0;
        const save = saves[ability];
        const saveEffect = describeSaveEffects(saveEffects[ability]);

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
          saveMode: saveEffect.mode,
          saveNotes: saveEffect.notes,
          checkNotes:
            checkDisadvantageFrom.length > 0
              ? [
                  `Disadvantage on checks (${joinLabels(checkDisadvantageFrom)})`,
                ]
              : [],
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
      saveEffects,
      checkDisadvantageFrom,
    ],
  );
};
