import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getCondition, PERMANENT_CONDITION_IDS } from "../data/conditionsCatalog";
import { usePersistedDebounce } from "./usePersistedDebounce";
import { useTrackHydration } from "./PersistenceStatusContext";

const ConditionsContext = createContext(null);

const PERSISTED_CHARACTER_ID = "default";

const DEFAULT_ACTIVE_CONDITIONS = PERMANENT_CONDITION_IDS.map((id) => ({
  id,
  remainingTurns: Number.POSITIVE_INFINITY,
}));

// JSON has no Infinity, so permanents serialize as remainingTurns: null.
// On load we re-resolve permanents from the catalog and only accept finite
// positive durations for non-permanents. Catalog permanents that aren't in
// the saved snapshot are appended so new "always-on" entries appear for
// returning users.
const sanitizeActiveConditions = (incoming) => {
  if (!Array.isArray(incoming)) {
    return null;
  }

  const sanitized = [];
  const seen = new Set();

  for (const entry of incoming) {
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.id !== "string") continue;
    if (seen.has(entry.id)) continue;

    const definition = getCondition(entry.id);
    if (!definition) continue;

    if (definition.permanent) {
      sanitized.push({ id: entry.id, remainingTurns: Number.POSITIVE_INFINITY });
      seen.add(entry.id);
      continue;
    }

    const turns = Math.floor(Number(entry.remainingTurns));
    if (!Number.isFinite(turns) || turns <= 0) continue;
    sanitized.push({ id: entry.id, remainingTurns: turns });
    seen.add(entry.id);
  }

  for (const id of PERMANENT_CONDITION_IDS) {
    if (!seen.has(id)) {
      sanitized.push({ id, remainingTurns: Number.POSITIVE_INFINITY });
    }
  }

  return sanitized;
};

export const ConditionsProvider = ({ children }) => {
  const [activeConditions, setActiveConditions] = useState(
    DEFAULT_ACTIVE_CONDITIONS,
  );
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    const hydrate = async () => {
      try {
        const response = await fetch(`/api/state/${PERSISTED_CHARACTER_ID}`);

        if (isCancelled || !response.ok) {
          return;
        }

        const saved = await response.json();

        if (isCancelled || !saved || typeof saved !== "object") {
          return;
        }

        const sanitized = sanitizeActiveConditions(saved.conditions?.active);
        if (sanitized) {
          setActiveConditions(sanitized);
        }
      } catch {
        // Server unavailable — keep defaults.
      } finally {
        if (!isCancelled) {
          setIsHydrated(true);
        }
      }
    };

    hydrate();

    return () => {
      isCancelled = true;
    };
  }, []);

  useTrackHydration(isHydrated);

  usePersistedDebounce({
    enabled: isHydrated,
    url: `/api/state/${PERSISTED_CHARACTER_ID}`,
    body: {
      conditions: { active: activeConditions },
    },
  });

  const applyCondition = useCallback((conditionId, durationTurns) => {
    const definition = getCondition(conditionId);

    if (!definition) {
      return;
    }

    setActiveConditions((current) => {
      const filtered = current.filter((entry) => entry.id !== conditionId);

      return [
        ...filtered,
        {
          id: conditionId,
          remainingTurns:
            typeof durationTurns === "number" && durationTurns > 0
              ? durationTurns
              : 1,
        },
      ];
    });
  }, []);

  const removeCondition = useCallback((conditionId) => {
    setActiveConditions((current) =>
      current.filter((entry) => entry.id !== conditionId),
    );
  }, []);

  const tickConditions = useCallback(() => {
    setActiveConditions((current) => {
      const next = [];
      const followUps = [];

      for (const entry of current) {
        const definition = getCondition(entry.id);

        if (definition?.permanent) {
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
            remainingTurns:
              typeof followUp.durationTurns === "number" &&
              followUp.durationTurns > 0
                ? followUp.durationTurns
                : 1,
          });
        }
      }

      const followUpIds = new Set(followUps.map((entry) => entry.id));
      const filtered = next.filter((entry) => !followUpIds.has(entry.id));

      return [...filtered, ...followUps];
    });
  }, []);

  const clearConditions = useCallback(() => setActiveConditions([]), []);

  const value = useMemo(
    () => ({
      activeConditions,
      applyCondition,
      removeCondition,
      tickConditions,
      clearConditions,
    }),
    [
      activeConditions,
      applyCondition,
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
