const V2LevelUpStepList = ({ steps, activeStepId, onSelectStep }) => {
  return (
    <ol className="v2-levelup-step-list">
      {steps.map((step) => {
        const isActive = step.id === activeStepId;
        const className = [
          "v2-levelup-step-item",
          isActive && "is-active",
          step.isComplete && "is-complete",
          step.isAuto && "is-auto",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <li key={step.id} className={className}>
            <button
              type="button"
              onClick={() => onSelectStep(step.id)}
              className="v2-levelup-step-button"
            >
              <span className="v2-levelup-step-check" aria-hidden="true">
                {step.isComplete ? "✓" : "○"}
              </span>
              <span className="v2-levelup-step-label">{step.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
};

export default V2LevelUpStepList;
