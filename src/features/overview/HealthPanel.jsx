import { useState } from "react";
import { collectRollEffects } from "@/data/conditionsCatalog";
import { combineRollModes } from "@/lib/combat";
import { parseDice } from "@/lib/dice";
import { formatBonus } from "@/lib/rules/core";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useConditions } from "@/state/ConditionsContext";
import { performRoll } from "@/state/combat";
import { useHealth } from "@/state/useHealth";

const clampValue = (value, min, max) => Math.min(Math.max(value, min), max);

const parseNumberInput = (value) => {
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getHealthTone = (ratio) => {
  if (ratio <= 0) return "down";
  if (ratio < 0.25) return "critical";
  if (ratio < 0.55) return "wounded";
  return "healthy";
};

const HealthPanel = () => {
  const {
    health,
    status,
    applyDamage,
    applyHeal,
    setCurrentHp,
    setMaxHp,
    setTempHp,
    setAdjustment,
    setDeathSaveCount,
    resetDeathSaves,
  } = useHealth();
  const { currentHp, maxHp, tempHp, adjustment, deathSaves } = health;

  const adjustedCurrentHp = clampValue(currentHp, 0, maxHp);
  const hpRatio = maxHp > 0 ? adjustedCurrentHp / maxHp : 0;
  const tempRatio = maxHp > 0 ? Math.min(tempHp / maxHp, 1) : 0;
  const tone = getHealthTone(hpRatio);
  const isDowned = adjustedCurrentHp === 0;

  const { activeConditions, removeCondition } = useConditions();
  const { saves, savingThrowBonus, saveEffects, sheet } = useCharacterStats();
  // Set when damage lands while a spell is being concentrated on:
  // { conditionId, title, dc, result } — result is filled in by the roll.
  const [concentrationCheck, setConcentrationCheck] = useState(null);

  const rollEffects = collectRollEffects(activeConditions);
  const concentration = rollEffects.concentratingOn;
  const constitutionSave = saves.CON.bonus + savingThrowBonus;
  // Bless adds its d4 to saving throws as well as attacks.
  const saveDice = rollEffects.attackBonuses
    .map((bonus) => bonus.expression)
    .filter((expression) => /d/.test(expression));
  // War Caster gives advantage on concentration saves; conditions
  // (Exhaustion 3) can give disadvantage. The two cancel.
  const hasWarCaster = sheet.feats.some((name) => /^war caster$/i.test(name));
  const concentrationMode = combineRollModes(
    hasWarCaster || saveEffects.CON.advantage.length > 0
      ? "advantage"
      : "normal",
    saveEffects.CON.disadvantage.length > 0 ? "disadvantage" : "normal",
  );
  const concentrationNotes = [
    ...(hasWarCaster ? ["War Caster"] : []),
    ...saveEffects.CON.advantage,
    ...saveEffects.CON.disadvantage,
  ];

  const handleHeal = () => applyHeal(adjustment);

  const handleDamage = () => {
    applyDamage(adjustment);

    if (!concentration || adjustment <= 0) {
      return;
    }

    // Dropping to 0 hit points ends concentration outright.
    const absorbed = Math.min(tempHp, adjustment);
    if (currentHp - (adjustment - absorbed) <= 0) {
      removeCondition(concentration.id);
      setConcentrationCheck({
        conditionId: concentration.id,
        title: concentration.title,
        dc: null,
        result: "lost",
      });
      return;
    }

    setConcentrationCheck({
      conditionId: concentration.id,
      title: concentration.title,
      dc: Math.max(10, Math.floor(adjustment / 2)),
      result: null,
    });
  };

  const rollConcentration = () => {
    if (!concentrationCheck?.dc) return;
    const expression = [
      concentrationMode === "advantage"
        ? "2d20kh1"
        : concentrationMode === "disadvantage"
          ? "2d20kl1"
          : "1d20",
      constitutionSave >= 0
        ? `+ ${constitutionSave}`
        : `- ${Math.abs(constitutionSave)}`,
      ...saveDice.map((dice) => `+ ${dice}`),
    ].join(" ");
    const entry = performRoll({
      label: `Concentration (${concentrationCheck.title})`,
      kind: "save",
      roll: parseDice(expression),
      command: `!roll ${expression}`,
      notes: concentrationNotes,
    });
    const held = entry.total >= concentrationCheck.dc;
    if (!held) {
      removeCondition(concentrationCheck.conditionId);
    }
    setConcentrationCheck({
      ...concentrationCheck,
      result: held ? "held" : "lost",
      total: entry.total,
    });
  };

  const resolveConcentration = (held) => {
    if (!held && concentrationCheck) {
      removeCondition(concentrationCheck.conditionId);
    }
    setConcentrationCheck(null);
  };

  const handleCurrentHpChange = (event) =>
    setCurrentHp(parseNumberInput(event.target.value));

  const handleMaxHpChange = (event) =>
    setMaxHp(parseNumberInput(event.target.value));

  const handleTempHpChange = (event) =>
    setTempHp(parseNumberInput(event.target.value));

  const handleAdjustmentChange = (event) =>
    setAdjustment(parseNumberInput(event.target.value));

  const togglePip = (kind, index) => {
    const filledCount = deathSaves[kind];
    const next = index + 1 === filledCount ? index : index + 1;
    setDeathSaveCount(kind, next);
  };

  const renderPipRow = (kind, label) => {
    const filled = deathSaves[kind];

    return (
      <div className={`death-save-row death-save-row-${kind}`}>
        <span className="death-save-label">{label}</span>
        <div
          className="death-save-pips"
          role="group"
          aria-label={`${label}: ${filled} of 3`}
        >
          {[0, 1, 2].map((index) => (
            <button
              key={index}
              type="button"
              className={
                index < filled
                  ? `death-save-pip is-filled is-${kind}`
                  : `death-save-pip is-${kind}`
              }
              aria-pressed={index < filled}
              aria-label={`${label} ${index + 1}`}
              onClick={() => togglePip(kind, index)}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <article className={`panel health-panel is-${status} tone-${tone}`}>
      <header className="panel-header health-panel-header">
        <h2>Health</h2>
        {status !== "alive" && (
          <span className={`health-status-badge is-${status}`}>
            {status === "dead"
              ? "Dead"
              : status === "stabilized"
                ? "Stable"
                : "Downed"}
          </span>
        )}
      </header>

      <div className="health-bar-wrap" aria-hidden="true">
        <div className={`health-bar tone-${tone}`}>
          <div
            className="health-bar-fill"
            style={{ width: `${hpRatio * 100}%` }}
          />
          {tempRatio > 0 && (
            <div
              className="health-bar-temp"
              style={{ width: `${tempRatio * 100}%` }}
            />
          )}
        </div>
        <div className="health-bar-readout">
          <span className="health-bar-current">{adjustedCurrentHp}</span>
          <span className="health-bar-divider">/</span>
          <span className="health-bar-max">{maxHp}</span>
          {tempHp > 0 && (
            <span className="health-bar-temp-readout">+{tempHp}</span>
          )}
        </div>
      </div>

      <div className="health-stats">
        <label className="health-stat">
          <span className="health-stat-label">HP</span>
          <input
            type="number"
            value={adjustedCurrentHp}
            onChange={handleCurrentHpChange}
            className="health-stat-input"
            aria-label="Current hit points"
          />
        </label>

        <label className="health-stat">
          <span className="health-stat-label">Max</span>
          <input
            type="number"
            value={maxHp}
            onChange={handleMaxHpChange}
            className="health-stat-input"
            aria-label="Maximum hit points"
          />
        </label>

        <label className="health-stat is-temp">
          <span className="health-stat-label">Temp</span>
          <input
            type="number"
            value={tempHp}
            onChange={handleTempHpChange}
            className="health-stat-input"
            aria-label="Temporary hit points"
          />
        </label>
      </div>

      <div className="health-stepper" role="group" aria-label="Adjust HP">
        <button
          type="button"
          className="health-stepper-button is-damage"
          onClick={handleDamage}
          aria-label={`Damage ${adjustment}`}
        >
          <span className="health-stepper-symbol" aria-hidden="true">
            −
          </span>
          <span className="health-stepper-text">Damage</span>
        </button>
        <input
          id="health-adjustment"
          type="number"
          value={adjustment}
          onChange={handleAdjustmentChange}
          min="0"
          className="health-stepper-amount"
          aria-label="Adjustment amount"
        />
        <button
          type="button"
          className="health-stepper-button is-heal"
          onClick={handleHeal}
          aria-label={`Heal ${adjustment}`}
        >
          <span className="health-stepper-text">Heal</span>
          <span className="health-stepper-symbol" aria-hidden="true">
            +
          </span>
        </button>
      </div>

      {concentrationCheck && (
        <section
          className={
            concentrationCheck.result
              ? `concentration-check is-${concentrationCheck.result}`
              : "concentration-check"
          }
          aria-label="Concentration check"
          role="status"
        >
          {concentrationCheck.result === null ? (
            <>
              <p className="concentration-check-text">
                <strong>Concentration</strong> on {concentrationCheck.title}:
                Constitution save <strong>DC {concentrationCheck.dc}</strong>{" "}
                <span>
                  ({formatBonus(constitutionSave)}
                  {saveDice.map((dice) => ` + ${dice}`).join("")})
                </span>
              </p>
              <div className="concentration-check-actions">
                <button type="button" onClick={rollConcentration}>
                  Roll
                </button>
                <button
                  type="button"
                  onClick={() => resolveConcentration(true)}
                >
                  Held
                </button>
                <button
                  type="button"
                  className="is-lost"
                  onClick={() => resolveConcentration(false)}
                >
                  Lost
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="concentration-check-text">
                {concentrationCheck.result === "held" ? (
                  <>
                    Rolled <strong>{concentrationCheck.total}</strong> against
                    DC {concentrationCheck.dc} —{" "}
                    <strong>{concentrationCheck.title} holds.</strong>
                  </>
                ) : concentrationCheck.dc === null ? (
                  <>
                    Dropped to 0 hit points —{" "}
                    <strong>{concentrationCheck.title} ends.</strong>
                  </>
                ) : (
                  <>
                    Rolled <strong>{concentrationCheck.total}</strong> against
                    DC {concentrationCheck.dc} —{" "}
                    <strong>{concentrationCheck.title} ends.</strong>
                  </>
                )}
              </p>
              <div className="concentration-check-actions">
                <button
                  type="button"
                  onClick={() => setConcentrationCheck(null)}
                >
                  Dismiss
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {isDowned && (
        <section
          className={`death-saves is-${status}`}
          aria-label="Death saving throws"
        >
          <header className="death-saves-header">
            <span className="death-saves-title">
              {status === "dead"
                ? "Dead"
                : status === "stabilized"
                  ? "Stabilized"
                  : "Death Saving Throws"}
            </span>
            <button
              type="button"
              className="death-saves-reset"
              onClick={resetDeathSaves}
            >
              Reset
            </button>
          </header>
          {renderPipRow("successes", "Successes")}
          {renderPipRow("failures", "Failures")}
        </section>
      )}
    </article>
  );
};

export default HealthPanel;
