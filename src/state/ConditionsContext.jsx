import { createContext, useCallback, useContext, useMemo } from "react";
import { clampConditionLevel, getCondition } from "@/data/conditionsCatalog";
import { useSlice } from "./characterStore";
import { conditionsSlice } from "./slices";

const ConditionsContext = createContext(null);

const UNTIL_REMOVED = Number.POSITIVE_INFINITY;

const toDuration = (durationTurns) =>
  typeof durationTurns === "number" && durationTurns > 0
    ? durationTurns
    : UNTIL_REMOVED;

export const ConditionsProvider = ({ children }) => {
  const [activeConditions, setActiveConditions] = useSlice(conditionsSlice);

  // Applies a condition (replacing an existing instance of it). Omit the
  // duration, or pass Infinity, for "until removed". Starting a spell that
  // needs concentration ends whichever one was being concentrated on. A
  // stacking condition (Exhaustion) starts at `level`, 1 by default.
  const applyCondition = useCallback(
    (conditionId, durationTurns, { level } = {}) => {
      const definition = getCondition(conditionId);

      if (!definition) {
        return;
      }

      setActiveConditions((current) => {
        const filtered = current.filter((entry) => {
          if (entry.id === conditionId) {
            return false;
          }
          if (definition.concentration) {
            return !getCondition(entry.id)?.concentration;
          }
          return true;
        });

        const stackLevel = clampConditionLevel(conditionId, level ?? 1);
        return [
          ...filtered,
          {
            id: conditionId,
            remainingTurns: toDuration(durationTurns),
            ...(stackLevel === undefined ? {} : { level: stackLevel }),
          },
        ];
      });
    },
    [setActiveConditions],
  );

  // Moves a stacking condition up or down a level; below 1 removes it.
  const adjustConditionLevel = useCallback(
    (conditionId, delta) => {
      if (!getCondition(conditionId)?.levels) {
        return;
      }

      setActiveConditions((current) => {
        const existing = current.find((entry) => entry.id === conditionId);
        const nextLevel = (existing?.level ?? 0) + delta;

        if (nextLevel < 1) {
          return existing
            ? current.filter((entry) => entry.id !== conditionId)
            : current;
        }

        const level = clampConditionLevel(conditionId, nextLevel);
        if (!existing) {
          return [
            ...current,
            { id: conditionId, remainingTurns: UNTIL_REMOVED, level },
          ];
        }
        return existing.level === level
          ? current
          : current.map((entry) =>
              entry.id === conditionId ? { ...entry, level } : entry,
            );
      });
    },
    [setActiveConditions],
  );

  const removeCondition = useCallback(
    (conditionId) => {
      setActiveConditions((current) =>
        current.filter(
          (entry) =>
            entry.id !== conditionId || getCondition(entry.id)?.permanent,
        ),
      );
    },
    [setActiveConditions],
  );

  // Advances every timed condition by one turn; expired ones drop off and
  // may leave a follow-up behind (Hastened → Lethargic).
  const tickConditions = useCallback(() => {
    setActiveConditions((current) => {
      const next = [];
      const followUps = [];

      for (const entry of current) {
        const definition = getCondition(entry.id);

        if (definition?.permanent || !Number.isFinite(entry.remainingTurns)) {
          next.push(entry);
          continue;
        }

        const remainingTurns = entry.remainingTurns - 1;

        if (remainingTurns > 0) {
          next.push({ ...entry, remainingTurns });
          continue;
        }

        const followUp = definition?.onExpire;

        if (followUp?.condition) {
          followUps.push({
            id: followUp.condition,
            remainingTurns: toDuration(followUp.durationTurns ?? 1),
          });
        }
      }

      const followUpIds = new Set(followUps.map((entry) => entry.id));
      const filtered = next.filter((entry) => !followUpIds.has(entry.id));

      return [...filtered, ...followUps];
    });
  }, [setActiveConditions]);

  // Drops everything that isn't permanent.
  const clearConditions = useCallback(
    () =>
      setActiveConditions((current) =>
        current.filter((entry) => getCondition(entry.id)?.permanent),
      ),
    [setActiveConditions],
  );

  const value = useMemo(
    () => ({
      activeConditions,
      applyCondition,
      adjustConditionLevel,
      removeCondition,
      tickConditions,
      clearConditions,
    }),
    [
      activeConditions,
      applyCondition,
      adjustConditionLevel,
      removeCondition,
      tickConditions,
      clearConditions,
    ],
  );

  return (
    <ConditionsContext.Provider value={value}>
      {children}
    </ConditionsContext.Provider>
  );
};

export const useConditions = () => {
  const context = useContext(ConditionsContext);

  if (!context) {
    throw new Error("useConditions must be used within ConditionsProvider");
  }

  return context;
};
