import { METAMAGIC_OPTIONS } from "../../../data/metamagic";

const MetamagicStep = ({ step, draft, dispatch }) => {
  const max = step.choice?.count ?? 1;
  const selected = draft.metamagicIds;

  return (
    <div className="v2-levelup-asi">
      <h3 className="v2-levelup-step-heading">
        Choose Metamagic ({selected.length}/{max})
      </h3>
      <p className="v2-levelup-step-blurb">
        Spend sorcery points to bend your spells. Pick {max}{" "}
        {max === 1 ? "option" : "options"}.
      </p>
      <ul className="v2-levelup-feat-list">
        {METAMAGIC_OPTIONS.map((option) => {
          const isSelected = selected.includes(option.id);
          const atLimit = !isSelected && selected.length >= max;
          return (
            <li
              key={option.id}
              className={
                "v2-levelup-feat-item" +
                (isSelected ? " is-selected" : "") +
                (atLimit ? " is-disabled" : "")
              }
            >
              <button
                type="button"
                disabled={atLimit}
                onClick={() =>
                  dispatch({
                    type: "toggleMetamagic",
                    metamagicId: option.id,
                    max,
                  })
                }
              >
                <span className="feat-name">
                  {option.name}{" "}
                  <span className="feat-cost">({option.cost})</span>
                  {option.source && (
                    <span className="feat-source"> · {option.source}</span>
                  )}
                </span>
                <span className="feat-summary">{option.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default MetamagicStep;
