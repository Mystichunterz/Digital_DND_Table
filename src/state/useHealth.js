import { useCallback, useMemo } from "react";
import { useSlice } from "./characterStore";
import { healthSlice } from "./slices";

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const NO_DEATH_SAVES = { successes: 0, failures: 0 };

// Pure hit-point arithmetic, shared with companions (which keep their own
// health objects of the same shape).
export const applyDamageToHealth = (health, amount) => {
  if (!(amount > 0)) {
    return health;
  }
  const absorbed = Math.min(health.tempHp, amount);
  return {
    ...health,
    tempHp: health.tempHp - absorbed,
    currentHp: clamp(health.currentHp - (amount - absorbed), 0, health.maxHp),
  };
};

export const applyHealingToHealth = (health, amount) => {
  if (!(amount > 0)) {
    return health;
  }
  const currentHp = clamp(health.currentHp + amount, 0, health.maxHp);
  return {
    ...health,
    currentHp,
    // Any healing ends the dying state.
    deathSaves:
      health.currentHp === 0 && currentHp > 0
        ? NO_DEATH_SAVES
        : health.deathSaves,
  };
};

export const getHealthStatus = (health) => {
  if (health.currentHp > 0) return "alive";
  if (health.deathSaves.failures >= 3) return "dead";
  if (health.deathSaves.successes >= 3) return "stabilized";
  return "downed";
};

// The character's hit points, from the shared character store. Any panel
// can call this and they all stay in step.
export const useHealth = () => {
  const [health, setHealth] = useSlice(healthSlice);

  const applyDamage = useCallback(
    (amount) => setHealth((current) => applyDamageToHealth(current, amount)),
    [setHealth],
  );

  const applyHeal = useCallback(
    (amount) => setHealth((current) => applyHealingToHealth(current, amount)),
    [setHealth],
  );

  const setCurrentHp = useCallback(
    (value) =>
      setHealth((current) => {
        const currentHp = clamp(value, 0, current.maxHp);
        return {
          ...current,
          currentHp,
          deathSaves: currentHp > 0 ? NO_DEATH_SAVES : current.deathSaves,
        };
      }),
    [setHealth],
  );

  const setMaxHp = useCallback(
    (value) =>
      setHealth((current) => {
        const maxHp = Math.max(value, 1);
        return {
          ...current,
          maxHp,
          currentHp: clamp(current.currentHp, 0, maxHp),
        };
      }),
    [setHealth],
  );

  const setTempHp = useCallback(
    (value) =>
      setHealth((current) => ({ ...current, tempHp: Math.max(value, 0) })),
    [setHealth],
  );

  const setAdjustment = useCallback(
    (value) =>
      setHealth((current) => ({ ...current, adjustment: Math.max(value, 0) })),
    [setHealth],
  );

  const setDeathSaveCount = useCallback(
    (kind, count) =>
      setHealth((current) => {
        const next = clamp(count, 0, 3);
        if (current.deathSaves[kind] === next) {
          return current;
        }
        return {
          ...current,
          deathSaves: { ...current.deathSaves, [kind]: next },
        };
      }),
    [setHealth],
  );

  const resetDeathSaves = useCallback(
    () => setHealth((current) => ({ ...current, deathSaves: NO_DEATH_SAVES })),
    [setHealth],
  );

  // A long rest restores all hit points and clears temporary ones.
  const restoreToFull = useCallback(
    () =>
      setHealth((current) => ({
        ...current,
        currentHp: current.maxHp,
        tempHp: 0,
        deathSaves: NO_DEATH_SAVES,
      })),
    [setHealth],
  );

  return useMemo(
    () => ({
      health,
      setHealth,
      status: getHealthStatus(health),
      applyDamage,
      applyHeal,
      setCurrentHp,
      setMaxHp,
      setTempHp,
      setAdjustment,
      setDeathSaveCount,
      resetDeathSaves,
      restoreToFull,
    }),
    [
      health,
      setHealth,
      applyDamage,
      applyHeal,
      setCurrentHp,
      setMaxHp,
      setTempHp,
      setAdjustment,
      setDeathSaveCount,
      resetDeathSaves,
      restoreToFull,
    ],
  );
};
