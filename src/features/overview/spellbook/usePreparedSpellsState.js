import { useCallback } from "react";
import { useSlice } from "@/state/characterStore";
import { preparedLimitsSlice, preparedSpellIdsSlice } from "../actions/slices";
import { DEFAULT_PREPARED_LIMITS_BY_CLASS } from "./preparedSpells";

// Which spells are prepared, and how many each class may prepare. Both
// are saved with the character; the limit also moves with level-ups.
export const usePreparedSpellsState = () => {
  const [preparedSpellIds, setPreparedSpellIds] = useSlice(
    preparedSpellIdsSlice,
  );
  const [preparedLimitsByClass, setPreparedLimitsByClass] =
    useSlice(preparedLimitsSlice);

  const togglePreparedSpell = useCallback(
    (classId, actionId) => {
      const cap =
        preparedLimitsByClass[classId] ??
        DEFAULT_PREPARED_LIMITS_BY_CLASS[classId];

      setPreparedSpellIds((current) => {
        const currentList = current[classId] ?? [];

        if (currentList.includes(actionId)) {
          return {
            ...current,
            [classId]: currentList.filter((id) => id !== actionId),
          };
        }

        if (typeof cap === "number" && currentList.length >= cap) {
          return current;
        }

        return {
          ...current,
          [classId]: [...currentList, actionId],
        };
      });
    },
    [preparedLimitsByClass, setPreparedSpellIds],
  );

  const updatePreparedLimit = useCallback(
    (classId, value) => {
      const safeValue = Math.max(0, Math.floor(Number(value) || 0));

      setPreparedLimitsByClass((current) => ({
        ...current,
        [classId]: safeValue,
      }));
    },
    [setPreparedLimitsByClass],
  );

  const resetPreparedLimits = useCallback(() => {
    setPreparedLimitsByClass(DEFAULT_PREPARED_LIMITS_BY_CLASS);
  }, [setPreparedLimitsByClass]);

  return {
    preparedSpellIds,
    setPreparedSpellIds,
    preparedLimitsByClass,
    setPreparedLimitsByClass,
    togglePreparedSpell,
    updatePreparedLimit,
    resetPreparedLimits,
  };
};
