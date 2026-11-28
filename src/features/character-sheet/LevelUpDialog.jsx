import { useMemo, useState } from "react";
import Dialog from "@/components/dialog/Dialog";
import {
  ABILITY_KEYS,
  ABILITY_NAMES,
  ASI_SCORE_CAP,
  MAX_CHARACTER_LEVEL,
  SPELL_SLOT_LEVELS,
  abilityModifier,
  averageHitDieRoll,
  formatBonus,
  levelForXp,
  xpForLevel,
} from "@/lib/rules/core";
import { resolveClass } from "@/lib/rules/classes";
import {
  canLevelUp,
  levelUpClassOptions,
  planLevelUp,
} from "@/lib/rules/levelUp";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useSlice } from "@/state/characterStore";
import { healthSlice, identitySlice, resourceMaxSlice } from "@/state/slices";
import { preparedLimitsSlice } from "@/features/overview/actions/slices";
import { useLevelUp } from "./useLevelUp";
import "./sheet-dialogs.scss";

const ORDINALS = [
  "",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
];

const RESOURCE_LABELS = {
  layOnHands: "Lay on Hands pool",
  sorceryPoints: "Sorcery points",
};

const rollDie = (sides) => Math.floor(Math.random() * sides) + 1;

const describeEntry = (entry) => {
  const className = resolveClass({ id: entry.classId }).name;
  const extras = [`+${entry.hpGain} HP`];
  if (entry.asi) {
    extras.push(
      Object.entries(entry.asi)
        .map(([key, amount]) => `${key} +${amount}`)
        .join(", "),
    );
  }
  if (entry.feat) {
    extras.push(entry.feat);
  }
  return {
    title: `Level ${entry.totalLevel} — ${className} ${entry.classLevel}`,
    detail: extras.join(" · "),
  };
};

// The list of numbers a level-up moves, as { label, before, after } rows.
const buildChangeRows = ({ plan, health, resourceMax, preparedLimits }) => {
  const rows = [
    {
      label: "Character level",
      before: plan.totalLevel - 1,
      after: plan.totalLevel,
    },
    {
      label: "Hit point maximum",
      before: health.maxHp,
      after: health.maxHp + plan.hpGain,
    },
  ];

  if (plan.proficiency.before !== plan.proficiency.after) {
    rows.push({
      label: "Proficiency bonus",
      before: formatBonus(plan.proficiency.before),
      after: formatBonus(plan.proficiency.after),
    });
  }

  for (const [key, label] of Object.entries(RESOURCE_LABELS)) {
    const change = plan.resourceDelta[key];
    if (change) {
      rows.push({
        label,
        before: resourceMax[key],
        after: Math.max(0, resourceMax[key] + change),
      });
    }
  }

  for (const level of SPELL_SLOT_LEVELS) {
    const change = plan.resourceDelta.spellSlots?.[level];
    if (change) {
      const before = resourceMax.spellSlots[level] ?? 0;
      rows.push({
        label: `${ORDINALS[level]}-level spell slots`,
        before,
        after: Math.max(0, before + change),
      });
    }
  }

  for (const [classId, change] of Object.entries(plan.preparedLimitDelta)) {
    const before = preparedLimits[classId] ?? 0;
    rows.push({
      label: `Prepared ${resolveClass({ id: classId }).name.toLowerCase()} spells`,
      before,
      after: Math.max(0, before + change),
    });
  }

  return rows;
};

const ChangeList = ({ rows }) => (
  <dl className="level-up-changes">
    {rows.map((row) => (
      <div key={row.label} className="level-up-change">
        <dt>{row.label}</dt>
        <dd>
          <span className="level-up-change-before">{row.before}</span>
          <span className="level-up-change-arrow" aria-hidden="true">
            →
          </span>
          <strong>{row.after}</strong>
        </dd>
      </div>
    ))}
  </dl>
);

const FeatureList = ({ features, emptyText }) =>
  features.length === 0 ? (
    <p className="level-up-muted">{emptyText}</p>
  ) : (
    <ul className="level-up-features">
      {features.map((feature, index) => (
        <li key={`${feature.name}-${index}`}>
          <strong>{feature.name}</strong>
          <span className="level-up-feature-source">{feature.source}</span>
          {feature.text && <p>{feature.text}</p>}
        </li>
      ))}
    </ul>
  );

const LevelUpDialog = ({ onClose }) => {
  const { sheet, totalLevel } = useCharacterStats();
  const [health] = useSlice(healthSlice);
  const [resourceMax] = useSlice(resourceMaxSlice);
  const [preparedLimits] = useSlice(preparedLimitsSlice);
  const [identity] = useSlice(identitySlice);
  const { levelUp, undoLevelUp } = useLevelUp();

  const options = useMemo(() => levelUpClassOptions(sheet), [sheet]);
  const ownedOptions = options.filter((option) => !option.isNew);
  const newOptions = options.filter((option) => option.isNew);

  const [classId, setClassId] = useState(options[0].id);
  const [subclass, setSubclass] = useState("");
  const [hpMethod, setHpMethod] = useState("average");
  const [hpRoll, setHpRoll] = useState(null);
  const [improvement, setImprovement] = useState("asi");
  const [asi, setAsi] = useState({});
  const [feat, setFeat] = useState("");
  const [useRulesProficiency, setUseRulesProficiency] = useState(false);
  const [isConfirmingUndo, setIsConfirmingUndo] = useState(false);
  const [notice, setNotice] = useState("");
  // Set once a level-up has been applied: the dialog then shows what
  // happened instead of the form.
  const [result, setResult] = useState(null);

  const selected =
    options.find((option) => option.id === classId) ?? options[0];
  const definition = resolveClass({ id: selected.id });
  const needsSubclass =
    !selected.subclass && selected.nextLevel >= definition.subclassLevel;
  const knownSubclasses = Object.keys(definition.subclasses ?? {});

  const choice = {
    classId: selected.id,
    subclass: needsSubclass ? subclass : undefined,
    hpMethod,
    hpRoll: hpMethod === "average" ? undefined : (hpRoll ?? undefined),
    asi: improvement === "asi" ? asi : undefined,
    feat: improvement === "feat" ? feat : undefined,
    useRulesProficiency,
  };

  const isAtCap = !canLevelUp(sheet);
  const draftPlan = isAtCap
    ? null
    : planLevelUp(sheet, choice, { lenient: true });
  // A lenient plan only fails for reasons the form cannot produce (an
  // unknown class); treat that like having nothing to plan.
  const plan = draftPlan?.error ? null : draftPlan;

  const pointsSpent = Object.values(asi).reduce((sum, value) => sum + value, 0);
  const pointsLeft = 2 - pointsSpent;
  const isRollPending = hpMethod !== "average" && !hpRoll;
  const isFeatPending =
    plan?.isAsiLevel && improvement === "feat" && feat.trim() === "";

  let blocker = "";
  if (draftPlan?.error) {
    blocker = draftPlan.error;
  } else if (isRollPending) {
    blocker =
      hpMethod === "roll" ? "Roll the hit die." : "Enter the hit die result.";
  } else if (plan?.isAsiLevel && improvement === "asi" && plan.asiProblem) {
    blocker = plan.asiProblem;
  } else if (isFeatPending) {
    blocker = "Name the feat.";
  }

  const selectClass = (id) => {
    setClassId(id);
    setSubclass("");
    setHpRoll(null);
    setAsi({});
    setNotice("");
  };

  const adjustAsi = (ability, delta) => {
    setAsi((current) => {
      const next = Math.max(0, Math.min(2, (current[ability] ?? 0) + delta));
      const updated = { ...current, [ability]: next };
      if (next === 0) {
        delete updated[ability];
      }
      return updated;
    });
  };

  const handleConfirm = () => {
    if (blocker) {
      return;
    }
    const applied = levelUp(choice);
    if (applied.error) {
      setNotice(applied.error);
      return;
    }
    setResult({
      plan: applied,
      rows: buildChangeRows({
        plan: applied,
        health,
        resourceMax,
        preparedLimits,
      }),
    });
  };

  const handleUndo = () => {
    if (!isConfirmingUndo) {
      setIsConfirmingUndo(true);
      return;
    }
    setIsConfirmingUndo(false);
    const undone = undoLevelUp();
    if (undone?.error) {
      setNotice(undone.error);
    } else if (undone) {
      setNotice(`Undid level ${undone.totalLevel}.`);
      setClassId(readFirstClassId(sheet, undone));
    }
  };

  const xp = identity.persona.xp;
  // Only talk about experience when the sheet actually tracks it (a
  // milestone campaign leaves XP far behind the level).
  const tracksXp = xp >= xpForLevel(totalLevel);
  const nextLevelXp =
    totalLevel < MAX_CHARACTER_LEVEL ? xpForLevel(totalLevel + 1) : null;

  const history = [...sheet.levelHistory].reverse();

  if (result) {
    const { plan: applied, rows } = result;
    return (
      <Dialog
        title={`Level ${applied.totalLevel} reached`}
        subtitle={`${sheet.name} is now a level ${applied.classLevel} ${applied.className}.`}
        onClose={onClose}
        size="medium"
        className="level-up-dialog"
        footer={
          <>
            {canLevelUp(sheet) && (
              <button
                type="button"
                className="dialog-button"
                onClick={() => {
                  setResult(null);
                  setHpRoll(null);
                  setAsi({});
                  setFeat("");
                  setSubclass("");
                }}
              >
                Level up again
              </button>
            )}
            <button
              type="button"
              className="dialog-button is-primary"
              onClick={onClose}
            >
              Done
            </button>
          </>
        }
      >
        <section className="level-up-section">
          <h3>What changed</h3>
          <ChangeList rows={rows} />
        </section>
        <section className="level-up-section">
          <h3>New features</h3>
          <FeatureList
            features={applied.features.filter((feature) => !feature.isAsi)}
            emptyText="No new class features at this level."
          />
          <p className="level-up-muted">
            New spells, prepared spells and action-bar tiles are yours to add —
            open the Spellbook or the Asset Manager.
          </p>
        </section>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Level Up"
      subtitle={
        isAtCap
          ? `${sheet.name} is level ${totalLevel} — the maximum.`
          : `${sheet.name} · level ${totalLevel} → ${totalLevel + 1}`
      }
      onClose={onClose}
      size="large"
      className="level-up-dialog"
      footer={
        isAtCap ? (
          <button type="button" className="dialog-button" onClick={onClose}>
            Close
          </button>
        ) : (
          <>
            {(blocker || notice) && (
              <p className="dialog-footer-note" role="status">
                {blocker || notice}
              </p>
            )}
            <button type="button" className="dialog-button" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="dialog-button is-primary"
              onClick={handleConfirm}
              disabled={Boolean(blocker)}
            >
              Level up to {totalLevel + 1}
            </button>
          </>
        )
      }
    >
      {plan && (
        <div className="level-up-columns">
          <div className="level-up-column">
            <section className="level-up-section">
              <h3>Class</h3>
              <div
                className="level-up-class-list"
                role="radiogroup"
                aria-label="Class to advance"
              >
                {ownedOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={option.id === selected.id}
                    className={
                      option.id === selected.id
                        ? "level-up-class is-selected"
                        : "level-up-class"
                    }
                    onClick={() => selectClass(option.id)}
                  >
                    <span className="level-up-class-name">{option.name}</span>
                    <span className="level-up-class-levels">
                      {option.currentLevel} → {option.nextLevel}
                    </span>
                    {option.subclass && (
                      <span className="level-up-class-subclass">
                        {option.subclass}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <label className="level-up-field">
                <span>Or multiclass into</span>
                <select
                  value={selected.isNew ? selected.id : ""}
                  onChange={(event) =>
                    selectClass(event.target.value || ownedOptions[0].id)
                  }
                >
                  <option value="">—</option>
                  {newOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>

              {needsSubclass && (
                <label className="level-up-field">
                  <span>{definition.subclassLabel}</span>
                  <input
                    type="text"
                    value={subclass}
                    onChange={(event) => setSubclass(event.target.value)}
                    placeholder="Optional — add it later in Edit Sheet"
                    list="level-up-subclasses"
                  />
                  <datalist id="level-up-subclasses">
                    {knownSubclasses.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </label>
              )}
            </section>

            <section className="level-up-section">
              <h3>
                Hit Points
                <span className="level-up-heading-note">
                  d{definition.hitDie}{" "}
                  {formatBonus(abilityModifier(plan.sheet.abilityScores.CON))}{" "}
                  CON
                </span>
              </h3>
              <div className="level-up-hp-options">
                <label className="level-up-radio">
                  <input
                    type="radio"
                    name="level-up-hp"
                    checked={hpMethod === "average"}
                    onChange={() => setHpMethod("average")}
                  />
                  <span>Average ({averageHitDieRoll(definition.hitDie)})</span>
                </label>
                <label className="level-up-radio">
                  <input
                    type="radio"
                    name="level-up-hp"
                    checked={hpMethod === "roll"}
                    onChange={() => {
                      setHpMethod("roll");
                      setHpRoll(null);
                    }}
                  />
                  <span>Roll</span>
                  {hpMethod === "roll" && (
                    <>
                      <button
                        type="button"
                        className="level-up-roll"
                        onClick={() => setHpRoll(rollDie(definition.hitDie))}
                      >
                        {hpRoll ? "Reroll" : `Roll d${definition.hitDie}`}
                      </button>
                      {hpRoll && (
                        <output className="level-up-roll-result">
                          Rolled {hpRoll}
                        </output>
                      )}
                    </>
                  )}
                </label>
                <label className="level-up-radio">
                  <input
                    type="radio"
                    name="level-up-hp"
                    checked={hpMethod === "manual"}
                    onChange={() => {
                      setHpMethod("manual");
                      setHpRoll(null);
                    }}
                  />
                  <span>Rolled at the table</span>
                  {hpMethod === "manual" && (
                    <input
                      type="number"
                      className="level-up-manual"
                      min="1"
                      max={definition.hitDie}
                      value={hpRoll ?? ""}
                      onChange={(event) => {
                        const value = Math.floor(Number(event.target.value));
                        setHpRoll(
                          value >= 1 && value <= definition.hitDie
                            ? value
                            : null,
                        );
                      }}
                      aria-label={`Hit die result, 1 to ${definition.hitDie}`}
                      placeholder={`1–${definition.hitDie}`}
                    />
                  )}
                </label>
              </div>
              <p className="level-up-hp-total">
                {isRollPending ? (
                  "Hit points gained: —"
                ) : (
                  <>
                    Hit points gained: <strong>+{plan.hpGain}</strong>
                  </>
                )}
              </p>
            </section>

            {plan.isAsiLevel && (
              <section className="level-up-section">
                <h3>Ability Score Improvement</h3>
                <div className="level-up-toggle" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={improvement === "asi"}
                    className={improvement === "asi" ? "is-active" : ""}
                    onClick={() => setImprovement("asi")}
                  >
                    Ability scores
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={improvement === "feat"}
                    className={improvement === "feat" ? "is-active" : ""}
                    onClick={() => setImprovement("feat")}
                  >
                    Feat
                  </button>
                </div>

                {improvement === "asi" ? (
                  <>
                    <p className="level-up-muted">
                      {pointsLeft > 0
                        ? `${pointsLeft} point${pointsLeft === 1 ? "" : "s"} to assign — +2 to one score or +1 to two.`
                        : "Both points assigned."}
                    </p>
                    <ul className="level-up-asi">
                      {ABILITY_KEYS.map((ability) => {
                        const base = sheet.abilityScores[ability];
                        const added = asi[ability] ?? 0;
                        const next = base + added;
                        return (
                          <li key={ability}>
                            <span className="level-up-asi-name">
                              {ABILITY_NAMES[ability]}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustAsi(ability, -1)}
                              disabled={added === 0}
                              aria-label={`Remove a point from ${ABILITY_NAMES[ability]}`}
                            >
                              −
                            </button>
                            <span
                              className={
                                added > 0
                                  ? "level-up-asi-score is-raised"
                                  : "level-up-asi-score"
                              }
                            >
                              {next}
                              <small>
                                {formatBonus(abilityModifier(next))}
                              </small>
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustAsi(ability, 1)}
                              disabled={
                                pointsLeft === 0 ||
                                added >= 2 ||
                                next >= ASI_SCORE_CAP
                              }
                              aria-label={`Add a point to ${ABILITY_NAMES[ability]}`}
                            >
                              +
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <label className="level-up-field">
                    <span>Feat taken</span>
                    <input
                      type="text"
                      value={feat}
                      onChange={(event) => setFeat(event.target.value)}
                      placeholder="e.g. War Caster"
                    />
                  </label>
                )}
              </section>
            )}
          </div>

          <div className="level-up-column">
            <section className="level-up-section">
              <h3>
                {plan.className} {plan.classLevel}
                {selected.isNew && (
                  <span className="level-up-heading-note">new class</span>
                )}
              </h3>
              <FeatureList
                features={plan.features.filter((feature) => !feature.isAsi)}
                emptyText={
                  plan.isAsiLevel
                    ? "This level grants an Ability Score Improvement."
                    : "No new class features at this level."
                }
              />
            </section>

            <section className="level-up-section">
              <h3>What changes</h3>
              <ChangeList
                rows={buildChangeRows({
                  plan,
                  health,
                  resourceMax,
                  preparedLimits,
                }).map((row) =>
                  row.label === "Hit point maximum" && isRollPending
                    ? { ...row, after: "—" }
                    : row,
                )}
              />

              {sheet.proficiencyBonusOverride !== null &&
                plan.proficiency.rulesAfter !==
                  sheet.proficiencyBonusOverride && (
                  <label className="level-up-check">
                    <input
                      type="checkbox"
                      checked={useRulesProficiency}
                      onChange={(event) =>
                        setUseRulesProficiency(event.target.checked)
                      }
                    />
                    <span>
                      The sheet fixes the proficiency bonus at{" "}
                      {formatBonus(sheet.proficiencyBonusOverride)}; the rules
                      give {formatBonus(plan.proficiency.rulesAfter)} at level{" "}
                      {plan.totalLevel}. Switch to the rules value.
                    </span>
                  </label>
                )}

              {tracksXp && nextLevelXp !== null && (
                <p className="level-up-muted">
                  Experience: {xp.toLocaleString("en-US")} /{" "}
                  {nextLevelXp.toLocaleString("en-US")} for level{" "}
                  {totalLevel + 1}
                  {levelForXp(xp) > totalLevel ? " — ready." : "."}
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      <section className="level-up-section level-up-history">
        <h3>Level history</h3>
        {history.length === 0 ? (
          <p className="level-up-muted">
            Levels gained here are listed so the last one can be undone. Levels
            the character already had are not.
          </p>
        ) : (
          <>
            <ol className="level-up-history-list">
              {history.map((entry, index) => {
                const { title, detail } = describeEntry(entry);
                return (
                  <li key={`${entry.at}-${index}`}>
                    <strong>{title}</strong>
                    <span>{detail}</span>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              className={
                isConfirmingUndo ? "dialog-button is-danger" : "dialog-button"
              }
              onClick={handleUndo}
              onBlur={() => setIsConfirmingUndo(false)}
            >
              {isConfirmingUndo
                ? `Click again to undo level ${history[0].totalLevel}`
                : "Undo last level-up"}
            </button>
          </>
        )}
      </section>
    </Dialog>
  );
};

// After an undo the previously selected class may be gone (a multiclass
// dip that was just removed); fall back to the first class that remains.
const readFirstClassId = (sheet, undone) => {
  const remaining = sheet.classes.filter(
    (entry) => !(undone.addedClass && entry.id === undone.classId),
  );
  return (remaining[0] ?? sheet.classes[0]).id;
};

export default LevelUpDialog;
