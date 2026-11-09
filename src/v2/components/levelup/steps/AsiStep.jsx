import { FEATS } from "../../../data/feats";

const ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

const AsiStep = ({ draft, dispatch }) => {
  const { mode, abilityDeltas, featId } = draft.asi;

  const totalDelta = Object.values(abilityDeltas).reduce(
    (s, v) => s + (v ?? 0),
    0,
  );

  const setMode = (next) =>
    dispatch({ type: "setAsiMode", mode: mode === next ? null : next });

  const adjust = (ability, by) => {
    const current = abilityDeltas[ability] ?? 0;
    const candidate = current + by;
    if (candidate < 0 || candidate > 2) return;

    // Enforce 5e ASI rule: total of +2, distributed as either +2 to one
    // ability or +1 to two abilities. Allow +1+1 OR a single +2.
    const next = { ...abilityDeltas, [ability]: candidate };
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([, v]) => v > 0),
    );
    const sum = Object.values(cleaned).reduce((s, v) => s + v, 0);
    if (sum > 2) return;
    // Disallow {STR:+1, DEX:+1, CON:+1} etc — at most 2 keys.
    if (Object.keys(cleaned).length > 2) return;
    // Disallow +2 to one stat alongside +1 to another.
    if (Object.values(cleaned).some((v) => v === 2) && sum > 2) return;

    dispatch({ type: "setAbilityDeltas", deltas: cleaned });
  };

  return (
    <div className="v2-levelup-asi">
      <h3 className="v2-levelup-step-heading">Ability Score Improvement</h3>
      <p className="v2-levelup-step-blurb">
        Increase one ability score by 2, or two scores by 1 each. You can
        instead take a feat.
      </p>

      <div className="v2-levelup-asi-modes">
        <button
          type="button"
          className={
            "v2-levelup-mode-tab" + (mode === "asi" ? " is-active" : "")
          }
          onClick={() => setMode("asi")}
        >
          Ability Score
        </button>
        <button
          type="button"
          className={
            "v2-levelup-mode-tab" + (mode === "feat" ? " is-active" : "")
          }
          onClick={() => setMode("feat")}
        >
          Feat
        </button>
      </div>

      {mode === "asi" && (
        <div className="v2-levelup-asi-grid">
          {ABILITIES.map((ability) => {
            const delta = abilityDeltas[ability] ?? 0;
            return (
              <div key={ability} className="v2-levelup-asi-row">
                <span className="ability-label">{ability}</span>
                <div className="ability-control">
                  <button
                    type="button"
                    onClick={() => adjust(ability, -1)}
                    disabled={delta === 0}
                  >
                    −
                  </button>
                  <span className="ability-delta">+{delta}</span>
                  <button
                    type="button"
                    onClick={() => adjust(ability, +1)}
                    disabled={totalDelta >= 2}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
          <p className="v2-levelup-asi-hint">
            Allocated {totalDelta} of 2 points.
          </p>
        </div>
      )}

      {mode === "feat" && (
        <ul className="v2-levelup-feat-list">
          {FEATS.map((feat) => {
            const isSelected = featId === feat.id;
            return (
              <li
                key={feat.id}
                className={
                  "v2-levelup-feat-item" +
                  (isSelected ? " is-selected" : "")
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: "setFeatId", featId: feat.id })
                  }
                >
                  <span className="feat-name">{feat.name}</span>
                  <span className="feat-summary">{feat.summary}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default AsiStep;
