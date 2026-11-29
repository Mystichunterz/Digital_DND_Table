import { useCallback } from "react";
import { negateDelta, planLevelUp, planUndoLevelUp } from "@/lib/rules/levelUp";
import { sanitizeSheet } from "@/lib/rules/sheet";
import { readSlice, writeSlice } from "@/state/characterStore";
import { combatSettingsSlice } from "@/state/combat";
import {
  healthSlice,
  resourceMaxSlice,
  resourcesSlice,
  sheetSlice,
} from "@/state/slices";
import {
  applyResourceDelta,
  clampResourcesToMax,
} from "@/features/overview/actions/resources";
import { preparedLimitsSlice } from "@/features/overview/actions/slices";

const applyPreparedDelta = (limits, delta) => {
  const next = { ...limits };
  for (const [classId, change] of Object.entries(delta ?? {})) {
    next[classId] = Math.max(0, (next[classId] ?? 0) + change);
  }
  return next;
};

// Applies a level-up plan (or its undo) to everything it touches: the
// sheet, hit points, resource maximums and prepared-spell limits.
//
// Resource changes are applied as differences, so maximums that were
// adjusted by hand (house rules, boons, a curse's missing slot) keep their
// offset through a level-up.
export const useLevelUp = () => {
  // choice → the plan that was applied, or { error }.
  const levelUp = useCallback((choice) => {
    const sheet = readSlice(sheetSlice);
    const plan = planLevelUp(sheet, choice);
    if (plan.error) {
      return plan;
    }

    writeSlice(sheetSlice, sanitizeSheet(plan.sheet, plan.sheet));
    writeSlice(healthSlice, (health) => ({
      ...health,
      maxHp: health.maxHp + plan.hpGain,
      currentHp: Math.max(0, health.currentHp + plan.hpGain),
    }));
    writeSlice(resourceMaxSlice, (max) =>
      applyResourceDelta(max, plan.resourceDelta),
    );
    // New capacity arrives ready to use.
    writeSlice(resourcesSlice, (current) =>
      clampResourcesToMax(
        applyResourceDelta(current, plan.resourceDelta),
        readSlice(resourceMaxSlice),
      ),
    );
    writeSlice(preparedLimitsSlice, (limits) =>
      applyPreparedDelta(limits, plan.preparedLimitDelta),
    );
    // The style is rolled for automatically from here on, unless the
    // player has already picked how.
    if (plan.entry.fightingStyle === "great-weapon-fighting") {
      writeSlice(combatSettingsSlice, (settings) =>
        settings.greatWeaponFighting === "off"
          ? { ...settings, greatWeaponFighting: "reroll" }
          : settings,
      );
    }

    return plan;
  }, []);

  // Reverses the most recent level-up. Returns the undone entry, null when
  // there is nothing to undo, or { error }.
  const undoLevelUp = useCallback(() => {
    const sheet = readSlice(sheetSlice);
    const result = planUndoLevelUp(sheet);
    if (!result || result.error) {
      return result;
    }

    const { entry } = result;

    writeSlice(sheetSlice, sanitizeSheet(result.sheet, result.sheet));
    writeSlice(healthSlice, (health) => {
      const maxHp = Math.max(1, health.maxHp - entry.hpGain);
      return {
        ...health,
        maxHp,
        currentHp: Math.min(health.currentHp, maxHp),
      };
    });
    writeSlice(resourceMaxSlice, (max) =>
      applyResourceDelta(max, negateDelta(entry.resourceDelta)),
    );
    writeSlice(resourcesSlice, (current) =>
      clampResourcesToMax(current, readSlice(resourceMaxSlice)),
    );
    writeSlice(preparedLimitsSlice, (limits) =>
      applyPreparedDelta(limits, negateDelta(entry.preparedLimitDelta)),
    );

    return entry;
  }, []);

  return { levelUp, undoLevelUp };
};
