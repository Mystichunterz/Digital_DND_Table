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

const ECONOMY_KINDS = new Set(["action", "bonus", "reaction"]);

// What using an action tile costs:
//   economy   — "action" | "bonus" | "reaction" | null
//   slotLevel — the spell slot level spent, or null
//   resource  — { key, amount } for a class resource (a Channel Divinity
//               charge, say), or null
//
// A levelled spell spends a slot of its tier by default. An ability's
// manifest entry can override that with `cost`: `{ slot: false }` for
// class features that aren't slot spells, `{ resource: "channelOath" }`
// (optionally with `amount`) for ones that draw on a resource instead.
export const getActionCost = (action) => {
  if (!action || action.toggle) {
    return { economy: null, slotLevel: null, resource: null };
  }

  const cost = action.cost ?? {};
  const spendsSlot =
    cost.slot !== false &&
    isSpellAction(action) &&
    Boolean(action.tier) &&
    action.tier !== "C";

  return {
    economy: ECONOMY_KINDS.has(action.kind) ? action.kind : null,
    slotLevel: spendsSlot ? (TIER_TO_SLOT_LEVEL[action.tier] ?? null) : null,
    resource:
      typeof cost.resource === "string" && RESOURCE_KEYS.includes(cost.resource)
        ? { key: cost.resource, amount: Math.max(1, cost.amount ?? 1) }
        : null,
  };
};

// The spell slot level an action spends, or null for cantrips, class
// features and non-spells.
export const slotLevelForAction = (action) => getActionCost(action).slotLevel;

export const canAffordAction = (item, resources) => {
  if (!item) return true;

  const { economy, slotLevel, resource } = getActionCost(item);

  if (economy && (resources[economy] ?? 0) <= 0) return false;
  if (slotLevel && (resources.spellSlots?.[slotLevel] ?? 0) <= 0) return false;
  if (resource && (resources[resource.key] ?? 0) < resource.amount) {
    return false;
  }

  return true;
};

// Resources after paying for an action, or null when it can't be afforded
// (nothing is spent in that case).
export const payForAction = (item, resources) => {
  if (!canAffordAction(item, resources)) {
    return null;
  }

  const { economy, slotLevel, resource } = getActionCost(item);
  const next = { ...resources, spellSlots: { ...resources.spellSlots } };

  if (economy) next[economy] -= 1;
  if (slotLevel) next.spellSlots[slotLevel] -= 1;
  if (resource) next[resource.key] -= resource.amount;

  return next;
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
