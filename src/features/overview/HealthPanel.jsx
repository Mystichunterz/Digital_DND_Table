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

  const handleHeal = () => applyHeal(adjustment);
  const handleDamage = () => applyDamage(adjustment);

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
