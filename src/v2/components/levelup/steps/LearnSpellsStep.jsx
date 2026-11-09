import { useMemo } from "react";
import { collectSpells } from "../../../data/classSpellLists";

// Renders both "Learn Cantrip" and "Learn Spell" steps. Differs only by
// which spell-level range it pulls and which draft slot it writes to.
const LearnSpellsStep = ({ step, draft, dispatch, kind }) => {
  const choice = step.choice ?? {};
  const listIds = useMemo(
    () => [choice.fromList, choice.alsoFromList].filter(Boolean),
    [choice.fromList, choice.alsoFromList],
  );

  const spells = useMemo(() => {
    if (kind === "cantrip") {
      return collectSpells({ listIds, levels: [0] });
    }
    const max = choice.maxSpellLevel ?? 1;
    const levels = [];
    for (let lvl = 1; lvl <= max; lvl += 1) levels.push(lvl);
    return collectSpells({ listIds, levels });
  }, [kind, listIds, choice.maxSpellLevel]);

  const selectedId =
    kind === "cantrip" ? draft.learnedCantripId : draft.learnedSpellId;

  const handleSelect = (spellId) => {
    if (kind === "cantrip") {
      dispatch({ type: "setLearnedCantrip", spellId });
    } else {
      dispatch({ type: "setLearnedSpell", spellId });
    }
  };

  const heading = kind === "cantrip" ? "Learn a Cantrip" : "Learn a Spell";
  const blurb =
    kind === "cantrip"
      ? "Choose a cantrip from your class lists. Cantrips are always prepared."
      : `Choose a spell up to level ${choice.maxSpellLevel ?? 1}.`;

  return (
    <div className="v2-levelup-learn">
      <h3 className="v2-levelup-step-heading">{heading}</h3>
      <p className="v2-levelup-step-blurb">{blurb}</p>

      <ul className="v2-levelup-spell-list">
        {spells.map((spell) => {
          const isSelected = selectedId === spell.id;
          return (
            <li
              key={spell.id}
              className={
                "v2-levelup-spell-item" + (isSelected ? " is-selected" : "")
              }
            >
              <button
                type="button"
                onClick={() => handleSelect(spell.id)}
              >
                <span className="spell-row">
                  <span className="spell-name">{spell.name}</span>
                  <span className="spell-meta">
                    {spell.level === 0 ? "Cantrip" : `Level ${spell.level}`}
                    {" · "}
                    {spell.school}
                    {" · "}
                    <span className="spell-list-tag">{spell.listId}</span>
                  </span>
                </span>
                <span className="spell-summary">{spell.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default LearnSpellsStep;
