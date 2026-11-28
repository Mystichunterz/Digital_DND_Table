import { useCallback, useMemo } from "react";
import { useSlice } from "@/state/characterStore";
import { resourceMaxSlice, resourcesSlice } from "@/state/slices";
import {
  DEFAULT_RESOURCE_MAX,
  TIER_TO_SLOT_LEVEL,
  buildInitialResources,
  clampResourceValue,
  isSpellAction,
} from "./resources";

// The character's resource ledger: per-resource current values and caps,
// plus the rest / new-turn / adjust / max-edit handlers. Both live in the
// shared character store, so the action bar, the combat tools and the
// level-up flow all see (and change) the same numbers.
//
// `extraActions` is added to the action cap on new-turn restores so
// condition-driven extras (e.g. Haste) are honoured. `onTickConditions`
// lets the caller decrement condition durations on every new-turn restore;
// the hook calls it once when restoreNewTurn fires and otherwise stays out
// of conditions state.
export const useActionResources = ({ extraActions, onTickConditions } = {}) => {
  const [resourceMax, setResourceMax] = useSlice(resourceMaxSlice);
  const [resources, setResources] = useSlice(resourcesSlice);

  const effectiveResourceMax = useMemo(
    () => ({
      ...resourceMax,
      action: resourceMax.action + (extraActions ?? 0),
    }),
    [resourceMax, extraActions],
  );

  const restoreLongRestResources = useCallback(() => {
    setResources(buildInitialResources(resourceMax));
  }, [resourceMax, setResources]);

  const restoreShortRestResources = useCallback(() => {
    setResources((current) => ({
      ...current,
      action: resourceMax.action,
      bonus: resourceMax.bonus,
      reaction: resourceMax.reaction,
      channelOath: resourceMax.channelOath,
      favouredByGods: resourceMax.favouredByGods,
    }));
  }, [resourceMax, setResources]);

  const restoreNewTurnResources = useCallback(() => {
    onTickConditions?.();
    setResources((current) => ({
      ...current,
      action: effectiveResourceMax.action,
      bonus: resourceMax.bonus,
      reaction: resourceMax.reaction,
    }));
  }, [effectiveResourceMax, resourceMax, onTickConditions, setResources]);

  const resetResourceDefaults = useCallback(() => {
    setResourceMax(DEFAULT_RESOURCE_MAX);
    setResources(buildInitialResources(DEFAULT_RESOURCE_MAX));
  }, [setResourceMax, setResources]);

  const adjustResource = useCallback(
    (resourceKey, delta, tier) => {
      setResources((current) => {
        const next = { ...current, spellSlots: { ...current.spellSlots } };

        if (tier !== undefined) {
          const tierMax = resourceMax.spellSlots?.[tier] ?? 0;
          next.spellSlots[tier] = clampResourceValue(
            (next.spellSlots[tier] ?? 0) + delta,
            0,
            tierMax,
          );
        } else {
          const keyMax = effectiveResourceMax[resourceKey] ?? 0;
          next[resourceKey] = clampResourceValue(
            (next[resourceKey] ?? 0) + delta,
            0,
            keyMax,
          );
        }

        return next;
      });
    },
    [resourceMax, effectiveResourceMax, setResources],
  );

  const updateResourceMax = useCallback(
    (resourceKey, value, tier) => {
      const safeValue = Math.max(0, Math.floor(Number(value) || 0));

      setResourceMax((current) => {
        const next = { ...current, spellSlots: { ...current.spellSlots } };

        if (tier !== undefined) {
          next.spellSlots[tier] = safeValue;
        } else {
          next[resourceKey] = safeValue;
        }

        return next;
      });

      setResources((current) => {
        const next = { ...current, spellSlots: { ...current.spellSlots } };

        if (tier !== undefined) {
          next.spellSlots[tier] = Math.min(
            next.spellSlots[tier] ?? 0,
            safeValue,
          );
        } else {
          next[resourceKey] = Math.min(next[resourceKey] ?? 0, safeValue);
        }

        return next;
      });
    },
    [setResourceMax, setResources],
  );

  // Spends what an action tile costs: its action-economy slot and, for a
  // levelled spell, one slot of its tier. All-or-nothing.
  const consumeForAction = useCallback(
    (item) => {
      if (!item) {
        return;
      }

      setResources((current) => {
        const next = {
          ...current,
          spellSlots: { ...current.spellSlots },
        };

        if (item.kind === "action") {
          if (next.action <= 0) {
            return current;
          }
          next.action -= 1;
        } else if (item.kind === "bonus") {
          if (next.bonus <= 0) {
            return current;
          }
          next.bonus -= 1;
        } else if (item.kind === "reaction") {
          if (next.reaction <= 0) {
            return current;
          }
          next.reaction -= 1;
        }

        const consumesSpellSlot =
          isSpellAction(item) && item.tier && item.tier !== "C";

        if (consumesSpellSlot) {
          const slotLevel = TIER_TO_SLOT_LEVEL[item.tier];

          if (!slotLevel || (next.spellSlots[slotLevel] ?? 0) <= 0) {
            return current;
          }

          next.spellSlots[slotLevel] -= 1;
        }

        return next;
      });
    },
    [setResources],
  );

  // Spends `amount` of one resource, or of one spell-slot level when
  // `tier` is given. A spend that cannot be afforded is ignored.
  const spendResource = useCallback(
    (resourceKey, amount = 1, tier) => {
      setResources((current) => {
        if (tier !== undefined) {
          const available = current.spellSlots?.[tier] ?? 0;
          if (available < amount) {
            return current;
          }
          return {
            ...current,
            spellSlots: { ...current.spellSlots, [tier]: available - amount },
          };
        }

        const available = current[resourceKey] ?? 0;
        if (available < amount) {
          return current;
        }
        return { ...current, [resourceKey]: available - amount };
      });
    },
    [setResources],
  );

  return {
    resources,
    setResources,
    resourceMax,
    setResourceMax,
    effectiveResourceMax,
    restoreLongRestResources,
    restoreShortRestResources,
    restoreNewTurnResources,
    resetResourceDefaults,
    adjustResource,
    updateResourceMax,
    consumeForAction,
    spendResource,
  };
};
