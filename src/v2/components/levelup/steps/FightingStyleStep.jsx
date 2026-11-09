import { FIGHTING_STYLES } from "../../../data/fightingStyles";

const FightingStyleStep = ({ draft, dispatch }) => {
  return (
    <div className="v2-levelup-asi">
      <h3 className="v2-levelup-step-heading">Choose a Fighting Style</h3>
      <p className="v2-levelup-step-blurb">
        Pick one fighting style. You can&apos;t pick the same style twice.
      </p>
      <ul className="v2-levelup-feat-list">
        {FIGHTING_STYLES.map((style) => {
          const isSelected = draft.fightingStyleId === style.id;
          return (
            <li
              key={style.id}
              className={
                "v2-levelup-feat-item" + (isSelected ? " is-selected" : "")
              }
            >
              <button
                type="button"
                onClick={() =>
                  dispatch({ type: "setFightingStyle", styleId: style.id })
                }
              >
                <span className="feat-name">{style.name}</span>
                <span className="feat-summary">{style.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default FightingStyleStep;
