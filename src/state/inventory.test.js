import { describe, expect, it } from "vitest";
import {
  BUILT_IN_SEED,
  addCustomItem,
  buildItemCatalog,
  coinWeight,
  equipItem,
  equipmentArmorClass,
  sanitizeInventory,
  setItemQuantity,
  slotsForItem,
  totalWeight,
  unequipSlot,
  weaponProfile,
} from "./inventory";
import { SARIEL_ITEMS } from "@/data/character/inventory";

const fresh = () => sanitizeInventory(undefined);
const catalogOf = (inventory) => buildItemCatalog(inventory);

const STATS = {
  modifiers: { STR: 3, DEX: 2 },
  proficiencyBonus: 3,
};

describe("sanitizeInventory", () => {
  it("starts from the sheet's equipment when nothing is saved", () => {
    const inventory = fresh();
    expect(inventory.quantities.javelin).toBe(6);
    expect(inventory.quantities["potion-healing"]).toBe(4);
    // The shield is backup equipment: owned, not worn.
    expect(inventory.equipped).toEqual({
      chest: "adamantine-plate",
      mainHand: "longsword",
      ranged: "javelin",
    });
    expect(inventory.custom).toEqual([]);
  });

  it("drops unknown items, bad counts and slots that point at nothing", () => {
    const inventory = sanitizeInventory({
      seed: BUILT_IN_SEED,
      quantities: {
        javelin: 2.9,
        longsword: 0,
        "no-such-item": 5,
        shield: "1",
      },
      equipped: { mainHand: "longsword", offHand: "shield", head: "javelin" },
      custom: [{ id: "not-custom", name: "x" }, "junk"],
    });
    expect(inventory.quantities).toEqual({ javelin: 2, shield: 1 });
    // The longsword is gone, so it can't be in hand, and a javelin is not
    // a hat.
    expect(inventory.equipped).toEqual({ offHand: "shield" });
    expect(inventory.custom).toEqual([]);
  });

  it("keeps an emptied bag empty instead of refilling it", () => {
    expect(
      sanitizeInventory({ seed: BUILT_IN_SEED, quantities: {} }).quantities,
    ).toEqual({});
  });

  it("gives an inventory saved before new items were added those items, once", () => {
    // Saved by the first release: no seed, and none of the later items.
    const upgraded = sanitizeInventory({ quantities: { javelin: 3 } });
    expect(upgraded.seed).toBe(BUILT_IN_SEED);
    expect(upgraded.quantities.javelin).toBe(3);
    expect(upgraded.quantities["ration-pack"]).toBe(7);
    expect(upgraded.quantities["priests-pack"]).toBe(1);
    // Items from the first release that were dropped stay dropped.
    expect(upgraded.quantities.longsword).toBeUndefined();

    // Throwing the rations away afterwards sticks.
    const without = setItemQuantity(upgraded, "ration-pack", 0);
    expect(without.seed).toBe(BUILT_IN_SEED);
    expect(
      sanitizeInventory(without).quantities["ration-pack"],
    ).toBeUndefined();
  });

  it("starts a new inventory with the whole pack", () => {
    const inventory = fresh();
    expect(inventory.seed).toBe(BUILT_IN_SEED);
    expect(inventory.quantities["healers-kit"]).toBe(1);
    expect(inventory.quantities["frost-knight-insignia"]).toBe(1);
  });

  it("never wears one item in two slots", () => {
    const inventory = sanitizeInventory({
      quantities: { "custom-band": 1 },
      equipped: { ring1: "custom-band", ring2: "custom-band" },
      custom: [{ id: "custom-band", name: "Band", slot: "ring" }],
    });
    expect(inventory.equipped).toEqual({ ring1: "custom-band" });
  });
});

describe("item art", () => {
  it("has an icon for every item Sariel starts with", () => {
    const missing = SARIEL_ITEMS.filter((item) => !item.icon).map(
      (item) => item.id,
    );
    expect(missing).toEqual([]);
  });
});

describe("equipping", () => {
  it("puts an item in its slot, replacing what was there", () => {
    const start = fresh();
    const withSpear = equipItem(start, catalogOf(start), "spear");
    expect(withSpear.equipped.mainHand).toBe("spear");
    // The longsword is simply back in the bag.
    expect(withSpear.quantities.longsword).toBe(1);
  });

  it("ignores items with no slot, or that aren't owned", () => {
    const start = fresh();
    expect(equipItem(start, catalogOf(start), "potion-healing")).toBe(start);
    const none = setItemQuantity(start, "shield", 0);
    expect(equipItem(none, catalogOf(none), "shield")).toBe(none);
  });

  it("fills the first free ring slot, then honours a requested one", () => {
    let inventory = fresh();
    for (const name of ["Ring of One", "Ring of Two"]) {
      inventory = addCustomItem(inventory, { name, slot: "ring" });
    }
    const [first, second] = inventory.custom.map((item) => item.id);
    expect(slotsForItem(catalogOf(inventory)[first])).toEqual([
      "ring1",
      "ring2",
    ]);

    inventory = equipItem(inventory, catalogOf(inventory), first);
    inventory = equipItem(inventory, catalogOf(inventory), second);
    expect(inventory.equipped).toMatchObject({ ring1: first, ring2: second });

    // Moving a worn ring to the other slot swaps rather than duplicates.
    inventory = equipItem(inventory, catalogOf(inventory), first, "ring2");
    expect(inventory.equipped.ring2).toBe(first);
    expect(inventory.equipped.ring1).toBeUndefined();
  });

  it("unequips a slot and leaves an empty one alone", () => {
    const start = fresh();
    expect(unequipSlot(start, "mainHand").equipped.mainHand).toBeUndefined();
    expect(unequipSlot(start, "head")).toBe(start);
  });
});

describe("quantities", () => {
  it("changes a stack", () => {
    expect(setItemQuantity(fresh(), "javelin", 4).quantities.javelin).toBe(4);
  });

  it("takes the last one off the character too", () => {
    const empty = setItemQuantity(fresh(), "longsword", 0);
    expect(empty.quantities.longsword).toBeUndefined();
    expect(empty.equipped.mainHand).toBeUndefined();
  });

  it("forgets a custom item once none are left", () => {
    const withItem = addCustomItem(fresh(), { name: "Odd Key", quantity: 2 });
    const id = withItem.custom[0].id;
    expect(withItem.quantities[id]).toBe(2);
    expect(setItemQuantity(withItem, id, 0).custom).toEqual([]);
  });
});

describe("custom items", () => {
  it("gets a unique id and sensible defaults", () => {
    let inventory = addCustomItem(fresh(), { name: "Greatsword" });
    inventory = addCustomItem(inventory, {
      name: "Greatsword",
      category: "Weapons",
      slot: "mainHand",
      weight: 6,
    });
    expect(inventory.custom.map((item) => item.id)).toEqual([
      "custom-greatsword",
      "custom-greatsword-2",
    ]);
    expect(inventory.custom[0]).toMatchObject({
      category: "Misc",
      weight: 0,
      isCustom: true,
    });
    expect(inventory.custom[1]).toMatchObject({
      category: "Weapons",
      slot: "mainHand",
      weight: 6,
    });
  });

  it("refuses an item with no name", () => {
    const start = fresh();
    expect(addCustomItem(start, { name: "   " })).toBe(start);
  });
});

describe("weight", () => {
  it("carries the full pack within Sariel's limit", () => {
    const inventory = fresh();
    // 171.7 lb before the kit and keepsakes, which add 60.
    expect(
      totalWeight(inventory, catalogOf(inventory), [{ value: 860 }]),
    ).toBeCloseTo(231.7, 5);
  });

  it("weighs fifty coins to the pound", () => {
    expect(coinWeight([{ value: 860 }, { value: 40 }])).toBe(18);
  });

  it("sums every stack and the coins", () => {
    const inventory = sanitizeInventory({
      seed: BUILT_IN_SEED,
      quantities: { javelin: 6, longsword: 1, "potion-healing": 4 },
    });
    // 6 × 2 + 3 + 4 × 0.5, plus 100 coins.
    expect(totalWeight(inventory, catalogOf(inventory), [{ value: 100 }])).toBe(
      19,
    );
  });
});

describe("weaponProfile", () => {
  const catalog = catalogOf(fresh());

  it("uses the bigger die two-handed and the smaller with a shield", () => {
    expect(
      weaponProfile(catalog.longsword, { ...STATS, offHandFree: true }),
    ).toMatchObject({
      attack: "+6",
      damage: "1d10+3",
      damageType: "slashing",
      isTwoHanded: true,
    });
    expect(
      weaponProfile(catalog.longsword, { ...STATS, offHandFree: false }),
    ).toMatchObject({ damage: "1d8+3", isTwoHanded: false });
  });

  it("gives a thrown weapon its range and no two-handed die", () => {
    expect(
      weaponProfile(catalog.javelin, { ...STATS, offHandFree: true }),
    ).toMatchObject({
      damage: "1d6+3",
      range: "30/120 ft.",
      isTwoHanded: false,
    });
  });

  it("is null for something that isn't a weapon", () => {
    expect(weaponProfile(catalog.shield, STATS)).toBeNull();
    expect(weaponProfile(undefined, STATS)).toBeNull();
  });
});

describe("equipmentArmorClass", () => {
  it("takes the base from heavy armour, ignoring Dexterity", () => {
    const inventory = fresh();
    expect(equipmentArmorClass(inventory, catalogOf(inventory), 2)).toEqual({
      base: 18,
      bonus: 0,
      sources: ["Adamantine Plate"],
    });
  });

  it("adds a shield", () => {
    const start = fresh();
    const shielded = equipItem(start, catalogOf(start), "shield");
    expect(equipmentArmorClass(shielded, catalogOf(shielded), 2)).toMatchObject(
      { base: 18, bonus: 2 },
    );
  });

  it("has no opinion on the base without body armour", () => {
    const bare = unequipSlot(fresh(), "chest");
    expect(equipmentArmorClass(bare, catalogOf(bare), 2).base).toBeNull();
  });
});
