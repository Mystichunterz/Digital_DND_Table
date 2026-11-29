import { useCallback, useMemo } from "react";
import {
  FALLBACK_ICONS,
  SARIEL_EQUIPPED,
  SARIEL_ITEMS,
} from "@/data/character/inventory";
import { formatBonus } from "@/lib/rules/core";
import { defineSlice, useSlice } from "./characterStore";
import { IS_BUILT_IN_CHARACTER, identitySlice } from "./slices";

// What the character owns and wears. Saved as
//   { quantities: { itemId: n }, equipped: { slotId: itemId }, custom: [item] }
// Item definitions (name, icon, weight, what kind of weapon it is) come
// from the data file plus any custom items the player has added.

export const EQUIPMENT_SLOTS = [
  { id: "head", label: "Head", accepts: "head" },
  { id: "chest", label: "Armour", accepts: "chest" },
  { id: "gloves", label: "Gloves", accepts: "gloves" },
  { id: "boots", label: "Boots", accepts: "boots" },
  { id: "cloak", label: "Cloak", accepts: "cloak" },
  { id: "amulet", label: "Amulet", accepts: "amulet" },
  { id: "ring1", label: "Ring", accepts: "ring" },
  { id: "ring2", label: "Ring", accepts: "ring" },
  { id: "trinket", label: "Trinket", accepts: "trinket" },
  { id: "mainHand", label: "Main hand", accepts: "mainHand" },
  { id: "offHand", label: "Off hand", accepts: "offHand" },
  { id: "ranged", label: "Ranged", accepts: "ranged" },
];

export const ITEM_SLOT_CHOICES = [
  { value: "", label: "Not equippable" },
  { value: "mainHand", label: "Main hand" },
  { value: "offHand", label: "Off hand" },
  { value: "ranged", label: "Ranged" },
  { value: "head", label: "Head" },
  { value: "chest", label: "Armour" },
  { value: "gloves", label: "Gloves" },
  { value: "boots", label: "Boots" },
  { value: "cloak", label: "Cloak" },
  { value: "amulet", label: "Amulet" },
  { value: "ring", label: "Ring" },
  { value: "trinket", label: "Trinket" },
];

export const ITEM_CATEGORIES = ["Weapons", "Armor", "Consumables", "Misc"];

const BUILT_IN_ITEMS = IS_BUILT_IN_CHARACTER ? SARIEL_ITEMS : [];

// Goes up when the data file gains items (each is marked `since`), so an
// inventory saved before then is given the new ones once, and an item the
// player has since removed is not put back.
export const BUILT_IN_SEED = 2;
const DEFAULT_EQUIPPED = IS_BUILT_IN_CHARACTER ? SARIEL_EQUIPPED : {};

// 50 coins weigh a pound.
const COINS_PER_POUND = 50;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const cleanText = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

const sanitizeCustomItem = (raw) => {
  if (!isPlainObject(raw)) return null;
  const id = cleanText(raw.id, 60);
  const name = cleanText(raw.name, 60);
  if (!/^custom-[a-z0-9-]+$/.test(id) || !name) return null;

  const weight = Number(raw.weight);
  const value = Number(raw.value);
  const slot = cleanText(raw.slot, 20);

  return {
    id,
    name,
    short: name.slice(0, 2).toUpperCase(),
    category: ITEM_CATEGORIES.includes(raw.category) ? raw.category : "Misc",
    slot: ITEM_SLOT_CHOICES.some((choice) => choice.value === slot && slot)
      ? slot
      : undefined,
    rarity: "common",
    weight: Number.isFinite(weight) && weight >= 0 ? weight : 0,
    value: Number.isFinite(value) && value >= 0 ? value : 0,
    description: cleanText(raw.description, 300),
    isCustom: true,
  };
};

export const sanitizeInventory = (raw) => {
  const source = isPlainObject(raw) ? raw : null;

  const custom = [];
  const seenCustom = new Set();
  for (const entry of Array.isArray(source?.custom) ? source.custom : []) {
    const item = sanitizeCustomItem(entry);
    if (item && !seenCustom.has(item.id)) {
      seenCustom.add(item.id);
      custom.push(item);
    }
  }

  const definitions = new Map(
    [...BUILT_IN_ITEMS, ...custom].map((item) => [item.id, item]),
  );
  const knownIds = new Set(definitions.keys());

  // Nothing saved yet: start from the data file's stacks.
  const quantities = {};
  if (isPlainObject(source?.quantities)) {
    for (const [itemId, amount] of Object.entries(source.quantities)) {
      const quantity = Math.floor(Number(amount));
      if (knownIds.has(itemId) && Number.isFinite(quantity) && quantity > 0) {
        quantities[itemId] = Math.min(quantity, 9999);
      }
    }
    const savedSeed = Math.floor(Number(source.seed)) || 1;
    for (const item of BUILT_IN_ITEMS) {
      if ((item.since ?? 1) > savedSeed && !(item.id in quantities)) {
        quantities[item.id] = item.stack ?? 1;
      }
    }
  } else {
    for (const item of BUILT_IN_ITEMS) {
      quantities[item.id] = item.stack ?? 1;
    }
  }

  const savedEquipped = isPlainObject(source?.equipped)
    ? source.equipped
    : DEFAULT_EQUIPPED;
  const equipped = {};
  const worn = new Set();
  for (const slot of EQUIPMENT_SLOTS) {
    const itemId = savedEquipped[slot.id];
    if (
      typeof itemId === "string" &&
      quantities[itemId] > 0 &&
      !worn.has(itemId) &&
      definitions.get(itemId)?.slot === slot.accepts
    ) {
      equipped[slot.id] = itemId;
      worn.add(itemId);
    }
  }

  return { quantities, equipped, custom, seed: BUILT_IN_SEED };
};

export const inventorySlice = defineSlice({
  key: "inventory",
  sanitize: sanitizeInventory,
});

// ── pure helpers ──────────────────────────────────────────────────────

// Every item definition this inventory can refer to, keyed by id.
export const buildItemCatalog = (inventory) => {
  const catalog = {};
  for (const item of BUILT_IN_ITEMS) {
    catalog[item.id] = item;
  }
  for (const item of inventory.custom) {
    catalog[item.id] = {
      ...item,
      icon: FALLBACK_ICONS[item.category] ?? null,
    };
  }
  return catalog;
};

// The slot ids an item may occupy ("ring" fits either ring slot).
export const slotsForItem = (item) =>
  EQUIPMENT_SLOTS.filter((slot) => slot.accepts === item?.slot).map(
    (slot) => slot.id,
  );

export const equipItem = (inventory, catalog, itemId, preferredSlotId) => {
  const item = catalog[itemId];
  const candidates = slotsForItem(item);
  if (candidates.length === 0 || !(inventory.quantities[itemId] > 0)) {
    return inventory;
  }

  const equipped = { ...inventory.equipped };
  // Already worn somewhere: move it rather than wear it twice.
  for (const [slotId, wornId] of Object.entries(equipped)) {
    if (wornId === itemId) delete equipped[slotId];
  }

  const slotId = candidates.includes(preferredSlotId)
    ? preferredSlotId
    : (candidates.find((candidate) => !equipped[candidate]) ?? candidates[0]);

  equipped[slotId] = itemId;
  return { ...inventory, equipped };
};

export const unequipSlot = (inventory, slotId) => {
  if (!inventory.equipped[slotId]) return inventory;
  const equipped = { ...inventory.equipped };
  delete equipped[slotId];
  return { ...inventory, equipped };
};

export const setItemQuantity = (inventory, itemId, amount) => {
  const quantity = Math.max(0, Math.min(9999, Math.floor(Number(amount) || 0)));
  const quantities = { ...inventory.quantities };

  if (quantity > 0) {
    quantities[itemId] = quantity;
    return { ...inventory, quantities };
  }

  // The last one is gone: it can't stay equipped, and a custom item with
  // no stack left has no reason to stay defined.
  delete quantities[itemId];
  const equipped = Object.fromEntries(
    Object.entries(inventory.equipped).filter(
      ([, wornId]) => wornId !== itemId,
    ),
  );
  return {
    ...inventory,
    quantities,
    equipped,
    custom: inventory.custom.filter((item) => item.id !== itemId),
  };
};

export const addCustomItem = (inventory, draft) => {
  const base = cleanText(draft.name, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  let id = `custom-${base || "item"}`;
  let suffix = 2;
  const taken = new Set(inventory.custom.map((item) => item.id));
  while (taken.has(id)) {
    id = `custom-${base || "item"}-${suffix}`;
    suffix += 1;
  }

  const item = sanitizeCustomItem({ ...draft, id });
  if (!item) return inventory;

  const quantity = Math.max(1, Math.floor(Number(draft.quantity) || 1));
  return {
    ...inventory,
    custom: [...inventory.custom, item],
    quantities: { ...inventory.quantities, [id]: Math.min(quantity, 9999) },
  };
};

export const coinWeight = (coins) =>
  coins.reduce((total, coin) => total + (coin.value || 0), 0) / COINS_PER_POUND;

export const totalWeight = (inventory, catalog, coins = []) => {
  let weight = coinWeight(coins);
  for (const [itemId, quantity] of Object.entries(inventory.quantities)) {
    weight += (catalog[itemId]?.weight ?? 0) * quantity;
  }
  return Math.round(weight * 10) / 10;
};

// Attack bonus and damage for a weapon in this character's hands. A
// versatile weapon uses its bigger die when the off hand is free.
export const weaponProfile = (
  item,
  { modifiers, proficiencyBonus, offHandFree },
) => {
  const weapon = item?.weapon;
  if (!weapon) return null;

  const modifier = modifiers[weapon.ability] ?? 0;
  const dice =
    offHandFree && weapon.versatileDice ? weapon.versatileDice : weapon.dice;
  const flat = modifier === 0 ? "" : formatBonus(modifier);

  return {
    attackBonus: modifier + proficiencyBonus,
    attack: formatBonus(modifier + proficiencyBonus),
    damage: `${dice}${flat}`,
    damageType: weapon.damageType ?? "",
    range: weapon.range ?? null,
    isTwoHanded: Boolean(offHandFree && weapon.versatileDice),
  };
};

const isTwoHandedWeapon = (item) =>
  Boolean(item?.weapon?.twoHanded) ||
  (item?.properties ?? []).some((property) =>
    /^two-handed$/i.test(property?.title ?? ""),
  );

// The grip the Dueling fighting style asks for: a melee weapon held in
// one hand and no weapon in the other. Like the combat readout, a
// versatile weapon with the off hand free counts as held in two hands.
export const wieldsOneHandedMelee = (inventory, catalog) => {
  const main = catalog[inventory.equipped.mainHand];
  if (!main?.weapon || main.weapon.range || isTwoHandedWeapon(main)) {
    return false;
  }
  const off = catalog[inventory.equipped.offHand];
  if (off?.weapon) {
    return false;
  }
  return Boolean(off) || !main.weapon.versatileDice;
};

const ARMOR_DEX_CAP = { light: Infinity, medium: 2, heavy: 0 };

// What the equipment says about armour class:
//   base  — from body armour (null when none is worn: the sheet's own
//           Armour Class applies)
//   bonus — from a shield or anything else worn with an AC bonus
export const equipmentArmorClass = (inventory, catalog, dexterityModifier) => {
  let base = null;
  let bonus = 0;
  const sources = [];

  for (const [slotId, itemId] of Object.entries(inventory.equipped)) {
    const item = catalog[itemId];
    if (!item) continue;

    if (slotId === "chest" && item.armor) {
      const cap = ARMOR_DEX_CAP[item.armor.type] ?? 0;
      base = item.armor.ac + Math.min(Math.max(dexterityModifier, 0), cap);
      sources.push(item.name);
    }
    if (typeof item.acBonus === "number" && item.acBonus !== 0) {
      bonus += item.acBonus;
      sources.push(item.name);
    }
  }

  return { base, bonus, sources };
};

// ── hook ──────────────────────────────────────────────────────────────

export const useInventory = () => {
  const [inventory, setInventory] = useSlice(inventorySlice);
  const [identity] = useSlice(identitySlice);

  const catalog = useMemo(() => buildItemCatalog(inventory), [inventory]);
  const gold = identity.coins.find((coin) => coin.code === "GP")?.value ?? 0;

  // Owned stacks as displayable items. The coin pouch shows the gold
  // from the Background tab instead of a count of pouches.
  const items = useMemo(
    () =>
      Object.entries(inventory.quantities)
        .map(([itemId, quantity]) => {
          const item = catalog[itemId];
          if (!item) return null;
          return item.isCoinPouch
            ? { ...item, stack: gold, quantity: 1 }
            : { ...item, stack: quantity, quantity };
        })
        .filter(Boolean),
    [inventory.quantities, catalog, gold],
  );

  const equippedIds = useMemo(
    () => new Set(Object.values(inventory.equipped)),
    [inventory.equipped],
  );

  const weight = useMemo(
    () => totalWeight(inventory, catalog, identity.coins),
    [inventory, catalog, identity.coins],
  );

  const equip = useCallback(
    (itemId, slotId) =>
      setInventory((current) =>
        equipItem(current, buildItemCatalog(current), itemId, slotId),
      ),
    [setInventory],
  );

  const unequip = useCallback(
    (slotId) => setInventory((current) => unequipSlot(current, slotId)),
    [setInventory],
  );

  const setQuantity = useCallback(
    (itemId, amount) =>
      setInventory((current) => setItemQuantity(current, itemId, amount)),
    [setInventory],
  );

  const adjustQuantity = useCallback(
    (itemId, delta) =>
      setInventory((current) =>
        setItemQuantity(
          current,
          itemId,
          (current.quantities[itemId] ?? 0) + delta,
        ),
      ),
    [setInventory],
  );

  const addItem = useCallback(
    (draft) => setInventory((current) => addCustomItem(current, draft)),
    [setInventory],
  );

  return {
    inventory,
    catalog,
    items,
    equippedIds,
    weight,
    equip,
    unequip,
    setQuantity,
    adjustQuantity,
    addItem,
  };
};
