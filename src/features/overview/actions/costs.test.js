import { describe, expect, it } from "vitest";
import { ACTIONS } from "@/data/actionsCatalog";
import {
  DEFAULT_RESOURCE_MAX,
  applyResourceDelta,
  buildInitialResources,
  canAffordAction,
  clampResourcesToMax,
  getActionCost,
  payForAction,
} from "./resources";

const action = (id) => {
  const found = ACTIONS.find((entry) => entry.id === id);
  expect(found, `ability "${id}" exists`).toBeTruthy();
  return found;
};

const full = () => buildInitialResources(DEFAULT_RESOURCE_MAX);

describe("getActionCost", () => {
  it("charges a levelled spell its slot and its action", () => {
    expect(getActionCost(action("bless"))).toEqual({
      economy: "action",
      slotLevel: 1,
      resource: null,
    });
    expect(getActionCost(action("misty-step"))).toEqual({
      economy: "bonus",
      slotLevel: 2,
      resource: null,
    });
  });

  it("charges cantrips and plain actions no slot", () => {
    expect(getActionCost(action("firebolt")).slotLevel).toBeNull();
    expect(getActionCost(action("dash"))).toEqual({
      economy: "action",
      slotLevel: null,
      resource: null,
    });
  });

  it("charges Channel Divinity options a charge, not a spell slot", () => {
    expect(getActionCost(action("vow-of-enmity"))).toEqual({
      economy: "bonus",
      slotLevel: null,
      resource: { key: "channelOath", amount: 1 },
    });
    expect(getActionCost(action("abjure-enemy"))).toEqual({
      economy: "action",
      slotLevel: null,
      resource: { key: "channelOath", amount: 1 },
    });
  });

  it("leaves Lay on Hands' pool to be spent by hand", () => {
    expect(getActionCost(action("lay-on-hands"))).toEqual({
      economy: "action",
      slotLevel: null,
      resource: null,
    });
  });

  it("charges nothing for a toggle", () => {
    expect(getActionCost(action("great-weapon-master"))).toEqual({
      economy: null,
      slotLevel: null,
      resource: null,
    });
  });
});

describe("paying", () => {
  it("spends everything an action costs", () => {
    const after = payForAction(action("vow-of-enmity"), full());
    expect(after.bonus).toBe(0);
    expect(after.channelOath).toBe(DEFAULT_RESOURCE_MAX.channelOath - 1);
    expect(after.spellSlots).toEqual(full().spellSlots);
  });

  it("spends nothing when any part can't be afforded", () => {
    const noSlots = { ...full(), spellSlots: { ...full().spellSlots, 1: 0 } };
    expect(canAffordAction(action("bless"), noSlots)).toBe(false);
    expect(payForAction(action("bless"), noSlots)).toBeNull();

    const noCharges = { ...full(), channelOath: 0 };
    expect(canAffordAction(action("vow-of-enmity"), noCharges)).toBe(false);

    const noAction = { ...full(), action: 0 };
    expect(canAffordAction(action("dash"), noAction)).toBe(false);
  });

  it("does not mutate what it was given", () => {
    const before = full();
    const snapshot = JSON.parse(JSON.stringify(before));
    payForAction(action("bless"), before);
    expect(before).toEqual(snapshot);
  });
});

describe("resource deltas", () => {
  it("adds and removes capacity without going below zero", () => {
    const grown = applyResourceDelta(DEFAULT_RESOURCE_MAX, {
      sorceryPoints: 1,
      spellSlots: { 4: 1 },
    });
    expect(grown.sorceryPoints).toBe(DEFAULT_RESOURCE_MAX.sorceryPoints + 1);
    expect(grown.spellSlots[4]).toBe(1);

    const shrunk = applyResourceDelta(grown, {
      sorceryPoints: -99,
      spellSlots: { 4: -1 },
    });
    expect(shrunk.sorceryPoints).toBe(0);
    expect(shrunk.spellSlots[4]).toBe(0);
  });

  it("caps current values at a lowered maximum", () => {
    const lowered = {
      ...DEFAULT_RESOURCE_MAX,
      layOnHands: 10,
      spellSlots: { ...DEFAULT_RESOURCE_MAX.spellSlots, 1: 1 },
    };
    const clamped = clampResourcesToMax(full(), lowered);
    expect(clamped.layOnHands).toBe(10);
    expect(clamped.spellSlots[1]).toBe(1);
    expect(clamped.spellSlots[2]).toBe(DEFAULT_RESOURCE_MAX.spellSlots[2]);
  });
});
