import { describe, expect, it } from "vitest";
import {
  STANDARD_CONDITIONS,
  applySpeedEffects,
  collectActionBlockers,
  collectCheckDisadvantage,
  collectRollEffects,
  collectSaveEffects,
  conditionLabel,
  getCondition,
  resolveConditionText,
} from "./conditionsCatalog";
import { sanitizeConditions } from "@/state/slices";

const on = (...ids) =>
  ids.map((id) =>
    typeof id === "string"
      ? { id, remainingTurns: Infinity }
      : { remainingTurns: Infinity, ...id },
  );

describe("standard conditions", () => {
  it("covers the Player's Handbook list and exhaustion", () => {
    expect(Object.keys(STANDARD_CONDITIONS).sort()).toEqual([
      "blinded",
      "charmed",
      "deafened",
      "exhaustion",
      "frightened",
      "grappled",
      "incapacitated",
      "invisible",
      "paralyzed",
      "petrified",
      "poisoned",
      "prone",
      "restrained",
      "stunned",
      "unconscious",
    ]);
    for (const condition of Object.values(STANDARD_CONDITIONS)) {
      expect(getCondition(condition.id)).toBe(condition);
      expect(condition.group).toBe("standard");
      expect(condition.short).toMatch(/^[A-Z][a-z]$/);
      expect(condition.icon, `${condition.id} icon`).toBeTruthy();
    }
  });

  it("puts disadvantage on attack rolls, and records why", () => {
    const effects = collectRollEffects(on("poisoned", "prone"));
    expect(effects.disadvantage).toBe(true);
    expect(effects.advantage).toBe(false);
    expect(effects.disadvantageFrom).toEqual(["Poisoned", "Prone"]);
  });

  it("lets Invisible grant advantage alongside Vow of Enmity", () => {
    const effects = collectRollEffects(on("invisible", "vow-of-enmity"));
    expect(effects.advantage).toBe(true);
    expect(effects.advantageFrom).toEqual(["Invisible", "Vow of Enmity"]);
  });

  it("fails Strength and Dexterity saves while paralysed", () => {
    const saves = collectSaveEffects(on("paralyzed"));
    expect(saves.STR.autoFail).toEqual(["Paralyzed"]);
    expect(saves.DEX.autoFail).toEqual(["Paralyzed"]);
    expect(saves.CON.autoFail).toEqual([]);
  });

  it("gives Restrained disadvantage on Dexterity saves only", () => {
    const saves = collectSaveEffects(on("restrained"));
    expect(saves.DEX.disadvantage).toEqual(["Restrained"]);
    expect(saves.STR.disadvantage).toEqual([]);
  });

  it("keeps Hastened's advantage on Dexterity saves", () => {
    expect(collectSaveEffects(on("hastened")).DEX.advantage).toEqual([
      "Hastened",
    ]);
  });

  it("gives disadvantage on checks for Poisoned and Frightened", () => {
    expect(collectCheckDisadvantage(on("poisoned", "frightened"))).toEqual([
      "Poisoned",
      "Frightened",
    ]);
    expect(collectCheckDisadvantage(on("blinded"))).toEqual([]);
  });

  it("stops actions while incapacitated, stunned or lethargic", () => {
    expect(collectActionBlockers(on("stunned", "lethargic"))).toEqual([
      "Stunned",
      "Lethargic",
    ]);
    expect(collectActionBlockers(on("prone"))).toEqual([]);
  });
});

describe("speed", () => {
  it("drops to 0 when grappled or restrained", () => {
    expect(applySpeedEffects(30, on("grappled"))).toEqual({
      speed: 0,
      sources: ["Grappled: 0"],
    });
  });

  it("doubles with haste and halves with exhaustion", () => {
    expect(applySpeedEffects(30, on("hastened")).speed).toBe(60);
    expect(applySpeedEffects(30, on({ id: "exhaustion", level: 2 }))).toEqual({
      speed: 15,
      sources: ["Exhaustion 2 ½"],
    });
    expect(applySpeedEffects(30, [])).toEqual({ speed: 30, sources: [] });
  });
});

describe("exhaustion", () => {
  const atLevel = (level) => on({ id: "exhaustion", level });

  it("adds effects level by level", () => {
    expect(collectCheckDisadvantage(atLevel(1))).toEqual(["Exhaustion 1"]);
    expect(collectRollEffects(atLevel(2)).disadvantage).toBe(false);
    expect(collectRollEffects(atLevel(3)).disadvantage).toBe(true);
    expect(collectSaveEffects(atLevel(3)).WIS.disadvantage).toEqual([
      "Exhaustion 3",
    ]);
    expect(applySpeedEffects(30, atLevel(5)).speed).toBe(0);
  });

  it("names its level and spells out what it does", () => {
    expect(conditionLabel({ id: "exhaustion", level: 4 })).toBe("Exhaustion 4");
    const text = resolveConditionText(getCondition("exhaustion"), {
      level: 2,
    });
    expect(text).toMatch(/Level \*\*2\*\* of 6/);
    expect(text).toMatch(/Speed\*\* halved/);
    expect(text).not.toMatch(/attack rolls/);
  });

  it("is saved with its level, clamped to 1–6", () => {
    expect(
      sanitizeConditions([
        { id: "exhaustion", level: 9 },
        { id: "poisoned", level: 3 },
      ]).filter((entry) => entry.id !== "aura-of-protection"),
    ).toEqual([
      { id: "exhaustion", remainingTurns: Infinity, level: 6 },
      { id: "poisoned", remainingTurns: Infinity },
    ]);
    expect(
      sanitizeConditions([{ id: "exhaustion" }]).find(
        (entry) => entry.id === "exhaustion",
      ).level,
    ).toBe(1);
  });
});
