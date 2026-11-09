import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BASE_SCORES,
  CLASS_LEVELS,
  computeDerived,
  totalLevelFor,
} from "../data/characterStats";
import { sumAbilityScoreModifiers } from "../data/conditionsCatalog";
import { useConditions } from "./ConditionsContext";
import { usePersistedDebounce } from "./usePersistedDebounce";
import { useTrackHydration } from "./PersistenceStatusContext";

const CharacterStatsContext = createContext(null);

const PERSISTED_CHARACTER_ID = "default";

const SCORE_MIN = 1;
const SCORE_MAX = 30;

const clampScore = (value) => {
  const next = Math.floor(Number(value));
  if (!Number.isFinite(next)) {
    return null;
  }
  return Math.max(SCORE_MIN, Math.min(SCORE_MAX, next));
};

const sanitizePersistedStats = (incoming) => {
  if (!incoming || typeof incoming !== "object") {
    return null;
  }

  const result = {};

  if (incoming.baseScores && typeof incoming.baseScores === "object") {
    const scores = {};
    for (const key of Object.keys(BASE_SCORES)) {
      const clamped = clampScore(incoming.baseScores[key]);
      scores[key] = clamped ?? BASE_SCORES[key];
    }
    result.baseScores = scores;
  }

  if (incoming.classLevels && typeof incoming.classLevels === "object") {
    const levels = {};
    for (const [classId, level] of Object.entries(incoming.classLevels)) {
      if (typeof classId !== "string") continue;
      const next = Math.floor(Number(level));
      if (!Number.isFinite(next) || next < 0) continue;
      levels[classId] = next;
    }
    if (Object.keys(levels).length > 0) {
      result.classLevels = levels;
    }
  }

  return Object.keys(result).length > 0 ? result : null;
};

export const CharacterStatsProvider = ({ children }) => {
  const [baseScores, setBaseScores] = useState(BASE_SCORES);
  const [classLevels, setClassLevels] = useState(CLASS_LEVELS);
  const [isHydrated, setIsHydrated] = useState(false);
  const { activeConditions } = useConditions();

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

        const sanitized = sanitizePersistedStats(saved.characterStats);
        if (!sanitized) {
          return;
        }

        if (sanitized.baseScores) {
          setBaseScores(sanitized.baseScores);
        }
        if (sanitized.classLevels) {
          setClassLevels(sanitized.classLevels);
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
      characterStats: { baseScores, classLevels },
    },
  });

  const abilityScoreModifiers = useMemo(
    () => sumAbilityScoreModifiers(activeConditions),
    [activeConditions],
  );

  const derived = useMemo(
    () => computeDerived(baseScores, abilityScoreModifiers, classLevels),
    [baseScores, abilityScoreModifiers, classLevels],
  );

  const totalLevel = useMemo(() => totalLevelFor(classLevels), [classLevels]);

  const setBaseScore = useCallback((ability, score) => {
    const clamped = clampScore(score);
    if (clamped === null) {
      return;
    }
    setBaseScores((current) =>
      current[ability] === clamped
        ? current
        : { ...current, [ability]: clamped },
    );
  }, []);

  const adjustBaseScore = useCallback((ability, delta) => {
    setBaseScores((current) => {
      const next = clampScore((current[ability] ?? 0) + delta);
      if (next === null || next === current[ability]) {
        return current;
      }
      return { ...current, [ability]: next };
    });
  }, []);

  // Apply a finalized level-up:
  //   classId           — which class advanced
  //   abilityDeltas     — { STR: +2, ... } from an ASI step (optional)
  //   hpAverage         — number to add to maxHp/currentHp via DOM event
  const levelUpClass = useCallback(
    ({ classId, abilityDeltas, hpAverage }) => {
      setClassLevels((current) => ({
        ...current,
        [classId]: (current[classId] ?? 0) + 1,
      }));

      if (abilityDeltas) {
        setBaseScores((current) => {
          const next = { ...current };
          for (const [ability, delta] of Object.entries(abilityDeltas)) {
            const updated = clampScore((next[ability] ?? 0) + delta);
            if (updated !== null) {
              next[ability] = updated;
            }
          }
          return next;
        });
      }

      if (hpAverage && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("v2:hp-add-max", { detail: { amount: hpAverage } }),
        );
      }
    },
    [],
  );

  const value = useMemo(
    () => ({
      baseScores,
      classLevels,
      totalLevel,
      abilityScoreModifiers,
      effectiveScores: derived.effectiveScores,
      modifiers: derived.modifiers,
      proficiencyBonus: derived.proficiencyBonus,
      spellAttack: derived.spellAttack,
      spellDc: derived.spellDc,
      tokenValues: derived.tokenValues,
      setBaseScore,
      adjustBaseScore,
      levelUpClass,
    }),
    [
      baseScores,
      classLevels,
      totalLevel,
      abilityScoreModifiers,
      derived,
      setBaseScore,
      adjustBaseScore,
      levelUpClass,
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
