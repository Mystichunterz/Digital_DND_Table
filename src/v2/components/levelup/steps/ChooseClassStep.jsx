import { useCharacterStats } from "../../../state/CharacterStatsContext";
import { CLASSES } from "../../../data/classProgression";
import PaladinCrest from "../../../../assets/popups/crests/Class_Paladin_Vengeance_Badge_Icon.png";
import SorcererCrest from "../../../../assets/popups/features/120px-Draconic_Resilience_Icon.webp.png";

const CREST_BY_CLASS = {
  paladin: PaladinCrest,
  sorcerer: SorcererCrest,
};

const ChooseClassStep = ({ draft, dispatch }) => {
  const { classLevels } = useCharacterStats();
  const ids = Object.keys(classLevels);

  return (
    <div className="v2-levelup-choose-class">
      <h3 className="v2-levelup-step-heading">Choose a class to level</h3>
      <p className="v2-levelup-step-blurb">
        Each class advances on its own track. Pick which one gains a level.
      </p>

      <div className="v2-levelup-class-row">
        {ids.map((classId) => {
          const klass = CLASSES[classId];
          const lvl = classLevels[classId];
          if (!klass) return null;
          const isSelected = draft.classId === classId;
          return (
            <button
              key={classId}
              type="button"
              className={
                "v2-levelup-class-shield" +
                (isSelected ? " is-selected" : "")
              }
              onClick={() => dispatch({ type: "chooseClass", classId })}
            >
              <img
                src={CREST_BY_CLASS[classId]}
                alt=""
                className="v2-levelup-class-crest"
              />
              <span className="v2-levelup-class-label">{klass.label}</span>
              <span className="v2-levelup-class-level">
                Lv {lvl} <span className="arrow">→</span> Lv {lvl + 1}
              </span>
              {klass.subclassLabel && (
                <span className="v2-levelup-class-subclass">
                  {klass.subclassLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ChooseClassStep;
