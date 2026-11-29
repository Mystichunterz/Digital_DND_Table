import { createContext, useCallback, useContext, useMemo } from "react";
import { ABILITY_KEYS, clampScore } from "@/lib/rules/core";
import { deriveCharacter, sanitizeSheet } from "@/lib/rules/sheet";
import {
  applySpeedEffects,
  collectCheckDisadvantage,
  collectSaveEffects,
  getActiveSavingThrowSources,
  sumAbilityScoreModifiers,
  sumAcBonus,
} from "@/data/conditionsCatalog";
import { useConditions } from "./ConditionsContext";
import { useSlice } from "./characterStore";
import {
  buildItemCatalog,
  equipmentArmorClass,
  inventorySlice,
} from "./inventory";
import { sheetSlice } from "./slices";

const CharacterStatsContext = createContext(null);

// The live character: the saved sheet plus everything derived from it and
// from the active conditions. Every number a panel shows — modifiers,
// saves, skills, spell DC, the calculator tokens — comes from here.
export const CharacterStatsProvider = ({ children }) => {
  const [sheet, setSheet] = useSlice(sheetSlice);
  const { activeConditions } = useConditions();

  const abilityScoreModifiers = useMemo(
    () => sumAbilityScoreModifiers(activeConditions),
    [activeConditions],
  );

  const derived = useMemo(
    () => deriveCharacter(sheet, { abilityScoreModifiers }),
    [sheet, abilityScoreModifiers],
  );

  // Bonuses that conditions add to *every* saving throw (Aura of
  // Protection), with their sources for the popups.
  const savingThrowSources = useMemo(
    () =>
      getActiveSavingThrowSources(activeConditions, {
        modifiers: derived.modifiers,
      }),
    [activeConditions, derived.modifiers],
  );

  const savingThrowBonus = useMemo(
    () => savingThrowSources.reduce((total, source) => total + source.bonus, 0),
    [savingThrowSources],
  );

  // Advantage, disadvantage and automatic failures conditions put on
  // saving throws (per ability) and on ability checks.
  const saveEffects = useMemo(
    () => collectSaveEffects(activeConditions),
    [activeConditions],
  );
  const checkDisadvantageFrom = useMemo(
    () => collectCheckDisadvantage(activeConditions),
    [activeConditions],
  );

  // Walking speed after conditions (Restrained: 0, Hastened: doubled).
  const { speed, sources: speedSources } = useMemo(
    () => applySpeedEffects(sheet.speed, activeConditions),
    [sheet.speed, activeConditions],
  );

  // Armour class: body armour sets the base when any is worn (otherwise
  // the sheet's own number stands), then a shield and conditions add to it.
  const [inventory] = useSlice(inventorySlice);
  const equipmentAc = useMemo(
    () =>
      equipmentArmorClass(
        inventory,
        buildItemCatalog(inventory),
        derived.modifiers.DEX,
      ),
    [inventory, derived.modifiers.DEX],
  );
  // The Defense fighting style needs armour on; without body armour the
  // sheet's own number is used as written.
  const hasDefenseBonus =
    equipmentAc.base !== null && sheet.fightingStyles.includes("defense");
  const armorClass =
    (equipmentAc.base ?? sheet.armorClass) +
    equipmentAc.bonus +
    (hasDefenseBonus ? 1 : 0) +
    sumAcBonus(activeConditions);
  const armorClassSources = useMemo(
    () =>
      hasDefenseBonus
        ? [...equipmentAc.sources, "Defense fighting style"]
        : equipmentAc.sources,
    [equipmentAc.sources, hasDefenseBonus],
  );

  // Accepts a partial sheet or an updater; the result is always re-sanitised
  // so no caller can save an invalid sheet.
  const updateSheet = useCallback(
    (patch) => {
      setSheet((current) => {
        const next =
          typeof patch === "function"
            ? patch(current)
            : { ...current, ...patch };
        return sanitizeSheet(next, current);
      });
    },
    [setSheet],
  );

  const setBaseScore = useCallback(
    (ability, score) => {
      const clamped = clampScore(score);
      if (clamped === null || !ABILITY_KEYS.includes(ability)) {
        return;
      }
      setSheet((current) =>
        current.abilityScores[ability] === clamped
          ? current
          : {
              ...current,
              abilityScores: { ...current.abilityScores, [ability]: clamped },
            },
      );
    },
    [setSheet],
  );

  const adjustBaseScore = useCallback(
    (ability, delta) => {
      if (!ABILITY_KEYS.includes(ability)) {
        return;
      }
      setSheet((current) => {
        const next = clampScore((current.abilityScores[ability] ?? 0) + delta);
        if (next === null || next === current.abilityScores[ability]) {
          return current;
        }
        return {
          ...current,
          abilityScores: { ...current.abilityScores, [ability]: next },
        };
      });
    },
    [setSheet],
  );

  const value = useMemo(
    () => ({
      sheet,
      updateSheet,
      baseScores: sheet.abilityScores,
      abilityScoreModifiers,
      armorClass,
      armorClassSources,
      savingThrowSources,
      savingThrowBonus,
      saveEffects,
      checkDisadvantageFrom,
      speed,
      speedSources,
      ...derived,
      setBaseScore,
      adjustBaseScore,
    }),
    [
      sheet,
      updateSheet,
      abilityScoreModifiers,
      armorClass,
      armorClassSources,
      savingThrowSources,
      savingThrowBonus,
      saveEffects,
      checkDisadvantageFrom,
      speed,
      speedSources,
      derived,
      setBaseScore,
      adjustBaseScore,
    ],
  );

  return (
    <CharacterStatsContext.Provider value={value}>
      {children}
    </CharacterStatsContext.Provider>
  );
};

export const useCharacterStats = () => {
  const context = useContext(CharacterStatsContext);

  if (!context) {
    throw new Error(
      "useCharacterStats must be used within CharacterStatsProvider",
    );
  }

  return context;
};
