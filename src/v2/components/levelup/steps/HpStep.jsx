const HpStep = ({ step }) => {
  const klass = step.klass;
  if (!klass) return null;
  return (
    <div className="v2-levelup-auto-step">
      <h3 className="v2-levelup-step-heading">Health Increased</h3>
      <p className="v2-levelup-step-blurb">
        Average roll on a d{klass.hitDie} hit die.
      </p>
      <div className="v2-levelup-hp-callout">
        <span className="hp-amount">+{klass.hpAverage}</span>
        <span className="hp-suffix">max HP</span>
      </div>
    </div>
  );
};

export default HpStep;
