import { RESOURCE_KEYS } from "@/data/character/resources";
import { SPELL_SLOT_LEVELS } from "@/lib/rules/core";

export { DEFAULT_RESOURCE_MAX, buildInitialResources } from "@/state/slices";

export const TIER_TO_SLOT_LEVEL = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
};

export const SLOT_LEVEL_TO_TIER = Object.fromEntries(
  Object.entries(TIER_TO_SLOT_LEVEL).map(([tier, level]) => [level, tier]),
);

export const clampResourceValue = (value, min, max) =>
  Math.min(Math.max(value, min), max);

export const isSpellAction = (action) =>
  action?.category === "paladin" ||
  (typeof action?.iconKey === "string" && action.iconKey.startsWith("spells/"));

// The spell slot level an action spends, or null for cantrips and
// non-spells.
export const slotLevelForAction = (action) => {
  if (!isSpellAction(action) || !action.tier || action.tier === "C") {
    return null;
  }
  return TIER_TO_SLOT_LEVEL[action.tier] ?? null;
};

export const canAffordAction = (item, resources) => {
  if (!item || item.toggle === "gwm") return true;

  if (item.kind === "action" && (resources.action ?? 0) <= 0) return false;
  if (item.kind === "bonus" && (resources.bonus ?? 0) <= 0) return false;
  if (item.kind === "reaction" && (resources.reaction ?? 0) <= 0) return false;

  if (isSpellAction(item) && item.tier && item.tier !== "C") {
    const slotLevel = TIER_TO_SLOT_LEVEL[item.tier];
    if (!slotLevel || (resources.spellSlots?.[slotLevel] ?? 0) <= 0)
      return false;
  }

  return true;
};

// Adds `delta` (same shape as a resource-max object, values may be
// negative) to `resourceMax`, never dropping below zero.
export const applyResourceDelta = (resourceMax, delta) => {
  const next = { ...resourceMax, spellSlots: { ...resourceMax.spellSlots } };

  for (const key of RESOURCE_KEYS) {
    if (typeof delta?.[key] === "number") {
      next[key] = Math.max(0, (next[key] ?? 0) + delta[key]);
    }
  }

  for (const level of SPELL_SLOT_LEVELS) {
    const change = delta?.spellSlots?.[level];
    if (typeof change === "number") {
      next.spellSlots[level] = Math.max(
        0,
        (next.spellSlots[level] ?? 0) + change,
      );
    }
  }

  return next;
};

// Caps every current value at its maximum (after a maximum went down).
export const clampResourcesToMax = (resources, resourceMax) => {
  const next = { ...resources, spellSlots: { ...resources.spellSlots } };

  for (const key of RESOURCE_KEYS) {
    next[key] = Math.min(next[key] ?? 0, resourceMax[key] ?? 0);
  }

  for (const level of SPELL_SLOT_LEVELS) {
    next.spellSlots[level] = Math.min(
      next.spellSlots[level] ?? 0,
      resourceMax.spellSlots?.[level] ?? 0,
    );
  }

  return next;
};
