import { useCallback, useMemo } from "react";
import { parseDice } from "@/lib/dice";
import {
  formatHitDice,
  hitDicePool,
  hitDieExpression,
  hitDieHealing,
  markHitDieSpent,
  recoverHitDice,
  remainingHitDice,
} from "@/lib/rules/rest";
import { readSlice, useSlice, writeSlice } from "./characterStore";
import { useCharacterStats } from "./CharacterStatsContext";
import { performRoll } from "./combat";
import { hitDiceSlice } from "./slices";
import { useHealth } from "./useHealth";

const hasDurable = (feats = []) =>
  feats.some((name) => /^durable\b/i.test(String(name).trim()));

// The character's Hit Dice: the pool from the sheet's classes, what is
// left of it, and spending one on a short rest (which rolls it, logs the
// roll and heals).
export const useHitDice = () => {
  const { hitDice, modifiers, sheet } = useCharacterStats();
  const [state] = useSlice(hitDiceSlice);
  const { applyHeal } = useHealth();
  const durable = hasDurable(sheet.feats);
  const constitution = modifiers.CON;

  const pool = useMemo(() => hitDicePool(hitDice), [hitDice]);
  const dice = useMemo(
    () => remainingHitDice(pool, state.spent),
    [pool, state.spent],
  );

  // Rolls one Hit Die of `die` sides. Returns the log entry plus the hit
  // points healed, or null when none of that size is left.
  const spendHitDie = useCallback(
    (die) => {
      const current = remainingHitDice(pool, readSlice(hitDiceSlice).spent);
      if (!current.some((entry) => entry.die === die && entry.remaining > 0)) {
        return null;
      }

      const expression = hitDieExpression(die, constitution, { durable });
      const entry = performRoll({
        label: `Hit Die (d${die})`,
        kind: "heal",
        roll: parseDice(expression),
        command: `!roll ${expression}`,
        notes: durable ? ["Durable"] : [],
      });
      const healed = hitDieHealing(entry.total);

      writeSlice(hitDiceSlice, (saved) => ({
        spent: markHitDieSpent(saved.spent, die),
      }));
      applyHeal(healed);

      return { ...entry, die, healed };
    },
    [pool, constitution, durable, applyHeal],
  );

  // A long rest gives back half of them, biggest first.
  const recoverOnLongRest = useCallback(() => {
    writeSlice(hitDiceSlice, (saved) => ({
      spent: recoverHitDice(pool, saved.spent),
    }));
  }, [pool]);

  return {
    dice,
    durable,
    constitution,
    remainingText: formatHitDice(dice, "remaining"),
    totalText: formatHitDice(dice, "total"),
    isAnySpent: dice.some((entry) => entry.remaining < entry.total),
    spendHitDie,
    recoverOnLongRest,
  };
};
