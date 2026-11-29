import { useMemo, useState } from "react";
import { ACTIONS } from "@/data/actionsCatalog";
import { collectRollEffects } from "@/data/conditionsCatalog";
import {
  isMeleeWeaponAttackAction,
  isThrownAction,
  isWeaponAttackAction,
} from "@/lib/avrae";
import {
  GWF_MODES,
  attackOdds,
  buildAttack,
  combineRollModes,
  describeAttackBonus,
  divineSmiteDice,
  expectedDamage,
} from "@/lib/combat";
import { diceStats, formatDice } from "@/lib/dice";
import { SPELL_SLOT_LEVELS } from "@/lib/rules/core";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useConditions } from "@/state/ConditionsContext";
import { performRoll, useCombatSettings } from "@/state/combat";
import { useInventory, wieldsOneHandedMelee } from "@/state/inventory";
import { useActionResources } from "@/features/overview/actions/useActionResources";
import { TIER_LABELS } from "@/features/overview/resource-pips/catalog";
import RollModeToggle from "@/features/overview/actions/RollModeToggle";

// Buffs that can ride on an attack. `conditionId` ties a rider to a
// condition so it starts switched on when that condition is active;
// `style` offers it only to a character with that fighting style, for
// the attacks it covers (`appliesTo`).
const RIDERS = [
  {
    id: "archery",
    label: "Archery",
    detail: "+2 to hit with a ranged weapon",
    attack: "2",
    style: "archery",
    appliesTo: "ranged",
  },
  {
    id: "dueling",
    label: "Dueling",
    detail: "+2 damage, one-handed melee weapon",
    damage: "2",
    style: "dueling",
    appliesTo: "melee",
  },
  {
    id: "bless",
    label: "Bless",
    detail: "+1d4 to hit",
    attack: "1d4",
    conditionId: "bless",
  },
  {
    id: "magic-weapon",
    label: "Magic Weapon",
    detail: "+1 to hit and damage",
    attack: "1",
    damage: "1",
    weaponOnly: true,
    conditionId: "magic-weapon",
  },
  {
    id: "divine-favor",
    label: "Divine Favor",
    detail: "+1d4 radiant",
    damage: "1d4",
    weaponOnly: true,
    conditionId: "divine-favor",
  },
  {
    id: "hunters-mark",
    label: "Hunter's Mark",
    detail: "+1d6",
    damage: "1d6",
    weaponOnly: true,
    conditionId: "hunters-mark",
  },
  {
    id: "sera",
    label: "Sera's Blessing",
    detail: "+1d6 sneak attack, once a turn",
    damage: "1d6",
    resource: "seraSneakAttack",
  },
];

const GWF_LABELS = {
  off: "Off",
  reroll: "Reroll 1s and 2s",
  minimum: "Count 1s and 2s as 3",
};

const EXTRA_ATTACK_CLASSES = ["barbarian", "monk", "paladin", "ranger"];

// The armour classes the Great Weapon Master advice considers.
const GWM_MIN_AC = 8;
const GWM_MAX_AC = 25;

// How many attacks the Attack action grants.
const attacksFromClasses = (classes) => {
  let attacks = 1;
  for (const entry of classes) {
    if (entry.id === "fighter") {
      attacks = Math.max(
        attacks,
        entry.level >= 20
          ? 4
          : entry.level >= 11
            ? 3
            : entry.level >= 5
              ? 2
              : 1,
      );
    } else if (EXTRA_ATTACK_CLASSES.includes(entry.id) && entry.level >= 5) {
      attacks = Math.max(attacks, 2);
    }
  }
  return attacks;
};

const hasRoll = (action) =>
  [action.rolls?.attack, action.rolls?.damage].some(
    (formula) =>
      typeof formula === "string" &&
      formula.trim() !== "" &&
      !formula.trim().startsWith("+"),
  );

const ATTACK_OPTIONS = ACTIONS.filter(hasRoll);

const OPTION_GROUPS = [
  {
    label: "Weapon attacks",
    options: ATTACK_OPTIONS.filter(
      (action) => isWeaponAttackAction(action) && action.category !== "paladin",
    ),
  },
  {
    label: "Smites and spell attacks",
    options: ATTACK_OPTIONS.filter(
      (action) => action.category === "paladin" && action.rolls?.attack,
    ),
  },
  {
    label: "Other rolls",
    options: ATTACK_OPTIONS.filter(
      (action) =>
        !action.rolls?.attack ||
        (!isWeaponAttackAction(action) && action.category !== "paladin"),
    ),
  },
].filter((group) => group.options.length > 0);

const DEFAULT_ACTION =
  ATTACK_OPTIONS.find((action) => action.id === "main-attack") ??
  ATTACK_OPTIONS[0] ??
  null;

const percent = (value) => `${Math.round(value * 100)}%`;
const oneDecimal = (value) =>
  value === null ? "—" : (Math.round(value * 10) / 10).toFixed(1);

const copyText = (text) => {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  }
  return Promise.resolve(false);
};

const AttackCalculator = () => {
  const { tokenValues, classes, sheet } = useCharacterStats();
  const { inventory, catalog: inventoryCatalog } = useInventory();
  const oneHandedMelee = wieldsOneHandedMelee(inventory, inventoryCatalog);
  const { activeConditions } = useConditions();
  const { settings, updateSettings } = useCombatSettings();
  const { resources, resourceMax, spendResource } = useActionResources();

  const rollEffects = useMemo(
    () => collectRollEffects(activeConditions),
    [activeConditions],
  );
  const activeConditionIds = useMemo(
    () => new Set(activeConditions.map((entry) => entry.id)),
    [activeConditions],
  );

  const [actionId, setActionId] = useState(DEFAULT_ACTION?.id ?? "");
  const [attackFormula, setAttackFormula] = useState(
    DEFAULT_ACTION?.rolls?.attack ?? "",
  );
  const [damageFormula, setDamageFormula] = useState(
    DEFAULT_ACTION?.rolls?.damage ?? "",
  );
  const [isMelee, setIsMelee] = useState(
    DEFAULT_ACTION ? isMeleeWeaponAttackAction(DEFAULT_ACTION) : false,
  );
  // Rider switches the player has flipped by hand; everything else
  // follows the active conditions.
  const [riderOverrides, setRiderOverrides] = useState({});
  const [smiteLevel, setSmiteLevel] = useState(0);
  const [versusFiendOrUndead, setVersusFiendOrUndead] = useState(false);
  const [spendOnRoll, setSpendOnRoll] = useState(true);
  const [attacksPerRound, setAttacksPerRound] = useState(() =>
    attacksFromClasses(classes),
  );
  const [lastAttack, setLastAttack] = useState(null);
  const [lastDamage, setLastDamage] = useState(null);
  const [copied, setCopied] = useState("");

  const action = ATTACK_OPTIONS.find((option) => option.id === actionId);
  const isWeapon = /\{STR\}|\{DEX\}/.test(attackFormula) || isMelee;

  const selectAction = (id) => {
    const next = ATTACK_OPTIONS.find((option) => option.id === id);
    if (!next) return;
    setActionId(id);
    setAttackFormula(next.rolls?.attack ?? "");
    setDamageFormula(next.rolls?.damage ?? "");
    setIsMelee(isMeleeWeaponAttackAction(next));
    setAttacksPerRound(
      isWeaponAttackAction(next) ? attacksFromClasses(classes) : 1,
    );
    setLastAttack(null);
    setLastDamage(null);
    if (!isMeleeWeaponAttackAction(next)) {
      setSmiteLevel(0);
    }
  };

  // A ranged weapon, not a thrown melee one (Archery's distinction).
  const isRangedWeapon = isWeapon && !isMelee && !isThrownAction(action);

  // Dueling starts on when the equipment fits it; Archery always does.
  const ridesByDefault = (rider) => {
    if (rider.style) {
      return rider.id === "dueling" ? oneHandedMelee : true;
    }
    return rider.conditionId
      ? activeConditionIds.has(rider.conditionId)
      : false;
  };
  const isRiderOn = (rider) =>
    riderOverrides[rider.id] ?? ridesByDefault(rider);

  const coversThisAttack = (rider) => {
    if (!rider.style) return true;
    if (!sheet.fightingStyles.includes(rider.style)) return false;
    return rider.appliesTo === "ranged" ? isRangedWeapon : isMelee;
  };

  const availableRiders = RIDERS.filter(
    (rider) =>
      (!rider.weaponOnly || isWeapon) &&
      (!rider.resource || (resourceMax[rider.resource] ?? 0) > 0) &&
      coversThisAttack(rider),
  );
  const activeRiders = availableRiders.filter(isRiderOn);

  const smiteLevels = SPELL_SLOT_LEVELS.filter(
    (level) => (resourceMax.spellSlots?.[level] ?? 0) > 0,
  );
  const smiteDice = isMelee
    ? divineSmiteDice(smiteLevel, { versusFiendOrUndead })
    : null;

  const mode = combineRollModes(
    settings.rollMode,
    rollEffects.advantage ? "advantage" : "normal",
    rollEffects.disadvantage ? "disadvantage" : "normal",
  );

  const build = (overrides = {}) =>
    buildAttack({
      attackFormula,
      damageFormula,
      tokenValues,
      mode,
      greatWeaponMaster: isMelee && settings.gwm,
      greatWeaponFighting: isMelee ? settings.greatWeaponFighting : "off",
      attackBonuses: activeRiders
        .filter((rider) => rider.attack)
        .map((rider) => ({ label: rider.label, expression: rider.attack })),
      damageBonuses: [
        ...activeRiders
          .filter((rider) => rider.damage)
          .map((rider) => ({ label: rider.label, expression: rider.damage })),
        ...(smiteDice
          ? [{ label: "Divine Smite", expression: smiteDice }]
          : []),
      ],
      ...overrides,
    });

  const built = build();
  const oddsFor = (candidate, targetAc = settings.targetAc) =>
    candidate.attack
      ? attackOdds({ bonus: candidate.attack.bonus, mode, targetAc })
      : { hit: 1, crit: 0, miss: 0 };

  const odds = oddsFor(built);
  const perAttack = expectedDamage({ odds, damage: built.damage });
  const damageStats = built.damage ? diceStats(built.damage.roll) : null;
  const critStats = built.damage ? diceStats(built.damage.critRoll) : null;

  // Is Great Weapon Master worth its −5 here, and up to what armour class?
  let gwmAdvice = null;
  if (isMelee && built.attack && built.damage) {
    const withGwm = build({ greatWeaponMaster: true });
    const withoutGwm = build({ greatWeaponMaster: false });
    const compare = (targetAc) => ({
      on: expectedDamage({
        odds: oddsFor(withGwm, targetAc),
        damage: withGwm.damage,
      }),
      off: expectedDamage({
        odds: oddsFor(withoutGwm, targetAc),
        damage: withoutGwm.damage,
      }),
    });
    const here = compare(settings.targetAc);
    // Highest armour class (of those worth asking about) where the −5
    // still comes out ahead.
    let breakEven = null;
    for (let targetAc = GWM_MAX_AC; targetAc >= GWM_MIN_AC; targetAc -= 1) {
      const result = compare(targetAc);
      if (result.on > result.off) {
        breakEven = targetAc;
        break;
      }
    }
    gwmAdvice = { ...here, breakEven };
  }

  const notes = [
    ...(isMelee && settings.gwm ? ["GWM"] : []),
    ...activeRiders.map((rider) => rider.label),
  ];

  const flashCopied = (key) => {
    setCopied(key);
    setTimeout(
      () => setCopied((current) => (current === key ? "" : current)),
      1400,
    );
  };

  const rollAttack = () => {
    if (!built.attack) return;
    const entry = performRoll({
      label: action?.name ?? "Attack",
      kind: "attack",
      roll: built.attack.roll,
      command: built.attack.avrae,
      notes: [
        ...new Set([
          ...notes.filter((note) => note !== "Divine Smite"),
          ...rollEffects.advantageFrom,
          ...rollEffects.disadvantageFrom,
        ]),
      ],
    });
    const isHit =
      entry.outcome === "crit" ||
      (entry.outcome !== "fumble" && entry.total >= settings.targetAc);
    setLastAttack({ ...entry, isHit });
    setLastDamage(null);
  };

  const rollDamage = (critical) => {
    if (!built.damage) return;
    const entry = performRoll({
      label: action?.name ?? "Damage",
      kind: "damage",
      roll: critical ? built.damage.critRoll : built.damage.roll,
      command: critical ? built.damage.avraeCrit : built.damage.avrae,
      notes: [
        ...(critical ? ["Critical"] : []),
        ...notes,
        ...(smiteDice ? ["Divine Smite"] : []),
      ],
    });
    setLastDamage({ ...entry, critical });

    if (spendOnRoll) {
      if (smiteDice) {
        spendResource("spellSlots", 1, smiteLevel);
      }
      for (const rider of activeRiders) {
        if (rider.resource) {
          spendResource(rider.resource, 1);
        }
      }
    }
  };

  const copy = async (key, text) => {
    if (await copyText(text)) {
      flashCopied(key);
    }
  };

  if (!DEFAULT_ACTION) {
    return (
      <article className="panel attack-calculator">
        <header className="panel-header">
          <h2>Attack Calculator</h2>
        </header>
        <p className="attack-muted">
          No abilities with attack or damage rolls yet — add some in the Asset
          Manager.
        </p>
      </article>
    );
  }

  const spendsSomething =
    Boolean(smiteDice) || activeRiders.some((rider) => rider.resource);
  const smiteSlotsLeft = smiteLevel
    ? (resources.spellSlots?.[smiteLevel] ?? 0)
    : 0;

  return (
    <article className="panel attack-calculator">
      <header className="panel-header">
        <h2>Attack Calculator</h2>
        <RollModeToggle
          mode={settings.rollMode}
          onChange={(rollMode) => updateSettings({ rollMode })}
          effects={rollEffects}
        />
      </header>

      <div className="attack-form">
        <label className="attack-field is-wide">
          <span>Attack</span>
          <select
            value={actionId}
            onChange={(event) => selectAction(event.target.value)}
          >
            {OPTION_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="attack-field">
          <span>Target AC</span>
          <input
            type="number"
            min="1"
            max="40"
            value={settings.targetAc}
            onChange={(event) => {
              const value = Math.floor(Number(event.target.value));
              if (value >= 1 && value <= 40) {
                updateSettings({ targetAc: value });
              }
            }}
          />
        </label>
        <label className="attack-field">
          <span>Attacks</span>
          <input
            type="number"
            min="1"
            max="8"
            value={attacksPerRound}
            onChange={(event) => {
              const value = Math.floor(Number(event.target.value));
              if (value >= 1 && value <= 8) {
                setAttacksPerRound(value);
              }
            }}
          />
        </label>
        <label className="attack-field is-half">
          <span>To hit</span>
          <input
            type="text"
            className="is-formula"
            spellCheck={false}
            value={attackFormula}
            onChange={(event) => setAttackFormula(event.target.value)}
            placeholder="none — e.g. a healing spell"
          />
        </label>
        <label className="attack-field is-half">
          <span>Damage</span>
          <input
            type="text"
            className="is-formula"
            spellCheck={false}
            value={damageFormula}
            onChange={(event) => setDamageFormula(event.target.value)}
            placeholder="1d10 + {STR}"
          />
        </label>
      </div>

      <div className="attack-options">
        <label className="attack-check">
          <input
            type="checkbox"
            checked={isMelee}
            onChange={(event) => {
              setIsMelee(event.target.checked);
              if (!event.target.checked) setSmiteLevel(0);
            }}
          />
          <span>Melee weapon attack</span>
        </label>

        {isMelee && (
          <label className="attack-check">
            <input
              type="checkbox"
              checked={settings.gwm}
              onChange={(event) =>
                updateSettings({ gwm: event.target.checked })
              }
            />
            <span>
              Great Weapon Master <small>−5 to hit, +10 damage</small>
            </span>
          </label>
        )}

        {availableRiders.map((rider) => (
          <label key={rider.id} className="attack-check">
            <input
              type="checkbox"
              checked={isRiderOn(rider)}
              onChange={(event) =>
                setRiderOverrides((current) => ({
                  ...current,
                  [rider.id]: event.target.checked,
                }))
              }
            />
            <span>
              {rider.label} <small>{rider.detail}</small>
            </span>
          </label>
        ))}
      </div>

      {isMelee && (
        <div className="attack-row">
          {smiteLevels.length > 0 && (
            <div className="attack-smite">
              <span className="attack-row-label">Divine Smite</span>
              <div
                className="attack-segments"
                role="radiogroup"
                aria-label="Divine Smite slot level"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={smiteLevel === 0}
                  className={smiteLevel === 0 ? "is-active" : ""}
                  onClick={() => setSmiteLevel(0)}
                >
                  None
                </button>
                {smiteLevels.map((level) => (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={smiteLevel === level}
                    className={smiteLevel === level ? "is-active" : ""}
                    onClick={() => setSmiteLevel(level)}
                    title={`${divineSmiteDice(level)} radiant — ${resources.spellSlots?.[level] ?? 0} slot(s) left`}
                  >
                    {TIER_LABELS[level]}
                  </button>
                ))}
              </div>
              {smiteLevel > 0 && (
                <label className="attack-check is-compact">
                  <input
                    type="checkbox"
                    checked={versusFiendOrUndead}
                    onChange={(event) =>
                      setVersusFiendOrUndead(event.target.checked)
                    }
                  />
                  <span>Fiend or undead</span>
                </label>
              )}
            </div>
          )}

          <label className="attack-field is-inline">
            <span>Great Weapon Fighting</span>
            <select
              value={settings.greatWeaponFighting}
              onChange={(event) =>
                updateSettings({ greatWeaponFighting: event.target.value })
              }
            >
              {GWF_MODES.map((value) => (
                <option key={value} value={value}>
                  {GWF_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <dl className="attack-results">
        {built.attack && (
          <div className="attack-result">
            <dt>To hit</dt>
            <dd>
              <strong>{describeAttackBonus(built.attack.bonus)}</strong>
              <span>
                {percent(odds.hit + odds.crit)} to hit AC {settings.targetAc}
                {" · "}
                {percent(odds.crit)} crit
                {mode !== "normal" && ` · ${mode}`}
              </span>
            </dd>
          </div>
        )}
        {built.damage && damageStats && (
          <div className="attack-result">
            <dt>On a hit</dt>
            <dd>
              <strong>{oneDecimal(damageStats.average)}</strong>
              <span>
                {formatDice(built.damage.roll)} ({damageStats.min}–
                {damageStats.max})
              </span>
            </dd>
          </div>
        )}
        {built.attack && built.damage && critStats && (
          <div className="attack-result">
            <dt>On a crit</dt>
            <dd>
              <strong>{oneDecimal(critStats.average)}</strong>
              <span>
                {formatDice(built.damage.critRoll)} ({critStats.min}–
                {critStats.max})
              </span>
            </dd>
          </div>
        )}
        {built.attack && built.damage && (
          <div className="attack-result is-headline">
            <dt>Expected</dt>
            <dd>
              <strong>{oneDecimal(perAttack)}</strong>
              <span>
                per attack
                {attacksPerRound > 1 &&
                  perAttack !== null &&
                  ` · ${oneDecimal(perAttack * attacksPerRound)} over ${attacksPerRound} attacks`}
              </span>
            </dd>
          </div>
        )}
      </dl>

      {!built.attack && !built.damage && (
        <p className="attack-muted">
          Enter a to-hit or damage formula — dice, numbers and tokens such as
          {" {STR}"} or {"{PROF}"}.
        </p>
      )}

      {gwmAdvice && (
        <p
          className={
            gwmAdvice.on > gwmAdvice.off === settings.gwm
              ? "attack-advice"
              : "attack-advice is-warning"
          }
        >
          <strong>Great Weapon Master:</strong> {oneDecimal(gwmAdvice.on)} with
          vs {oneDecimal(gwmAdvice.off)} without, against AC {settings.targetAc}
          .{" "}
          {gwmAdvice.breakEven === null
            ? "Not worth the −5 with these numbers."
            : gwmAdvice.breakEven >= GWM_MAX_AC
              ? "Worth it whatever the armour class."
              : `Worth it up to AC ${gwmAdvice.breakEven}.`}
        </p>
      )}

      {spendsSomething && (
        <label className="attack-check is-compact">
          <input
            type="checkbox"
            checked={spendOnRoll}
            onChange={(event) => setSpendOnRoll(event.target.checked)}
          />
          <span>
            Rolling damage spends what it uses
            {smiteDice &&
              ` — a level ${TIER_LABELS[smiteLevel]} slot (${smiteSlotsLeft} left)`}
          </span>
        </label>
      )}

      {(lastAttack || lastDamage) && (
        <div className="attack-outcome" role="status" aria-live="polite">
          {lastAttack && (
            <p
              className={
                lastAttack.outcome
                  ? `attack-outcome-line is-${lastAttack.outcome}`
                  : lastAttack.isHit
                    ? "attack-outcome-line is-hit"
                    : "attack-outcome-line is-miss"
              }
            >
              <strong>{lastAttack.total}</strong>
              <span>
                {lastAttack.outcome === "crit"
                  ? "Critical hit!"
                  : lastAttack.outcome === "fumble"
                    ? "Natural 1 — miss"
                    : lastAttack.isHit
                      ? `Hits AC ${settings.targetAc}`
                      : `Misses AC ${settings.targetAc}`}
              </span>
              <code>{lastAttack.text}</code>
            </p>
          )}
          {lastDamage && (
            <p className="attack-outcome-line is-damage">
              <strong>{lastDamage.total}</strong>
              <span>{lastDamage.critical ? "Critical damage" : "Damage"}</span>
              <code>{lastDamage.text}</code>
            </p>
          )}
        </div>
      )}
      <div className="attack-actions">
        <button
          type="button"
          className="attack-button is-primary"
          onClick={rollAttack}
          disabled={!built.attack}
        >
          Roll attack
        </button>
        <button
          type="button"
          className="attack-button is-primary"
          onClick={() => rollDamage(lastAttack?.outcome === "crit")}
          disabled={!built.damage}
        >
          {lastAttack?.outcome === "crit" ? "Roll crit damage" : "Roll damage"}
        </button>
        {lastAttack?.outcome !== "crit" && (
          <button
            type="button"
            className="attack-button"
            onClick={() => rollDamage(true)}
            disabled={!built.damage}
            title="Roll the damage with all dice doubled"
          >
            Crit
          </button>
        )}
        <span className="attack-actions-gap" />
        <button
          type="button"
          className="attack-button"
          onClick={() => copy("attack", built.attack.avrae)}
          disabled={!built.attack}
          title={built.attack?.avrae}
        >
          {copied === "attack" ? "Copied!" : "Copy attack"}
        </button>
        <button
          type="button"
          className="attack-button"
          onClick={() =>
            copy(
              "damage",
              lastAttack?.outcome === "crit"
                ? built.damage.avraeCrit
                : built.damage.avrae,
            )
          }
          disabled={!built.damage}
          title={built.damage?.avrae}
        >
          {copied === "damage" ? "Copied!" : "Copy damage"}
        </button>
      </div>
    </article>
  );
};

export default AttackCalculator;
