import { useMemo, useReducer, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCharacterStats } from "../state/CharacterStatsContext";
import {
  initialDraft,
  levelUpReducer,
  computeSteps,
  allStepsComplete,
} from "../components/levelup/levelUpReducer";
import { CLASSES } from "../data/classProgression";
import { getFeat } from "../data/feats";
import V2LevelUpStepList from "../components/levelup/V2LevelUpStepList";
import V2LevelUpStepContent from "../components/levelup/V2LevelUpStepContent";
import V2LevelUpPreview from "../components/levelup/V2LevelUpPreview";
import "../styles/pages/v2-levelup.scss";

const V2LevelUp = () => {
  const navigate = useNavigate();
  const { classLevels, totalLevel, levelUpClass } = useCharacterStats();
  const [draft, dispatch] = useReducer(levelUpReducer, initialDraft);

  const steps = useMemo(
    () => computeSteps(draft, classLevels),
    [draft, classLevels],
  );

  // After picking a class, jump to the first interesting step. Prefer the
  // first incomplete non-auto choice; fall back to the first non-class step
  // so the user sees what the level grants even when there are no choices.
  useEffect(() => {
    if (!draft.classId) return;
    if (draft.currentStepId !== "chooseClass") return;
    const nextIncomplete = steps.find((s) => !s.isComplete && !s.isAuto);
    const fallback = steps.find((s) => s.id !== "chooseClass");
    const target = nextIncomplete ?? fallback;
    if (target) {
      dispatch({ type: "selectStep", stepId: target.id });
    }
  }, [draft.classId, draft.currentStepId, steps]);

  const activeStep =
    steps.find((s) => s.id === draft.currentStepId) ?? steps[0];

  const canAccept = allStepsComplete(steps);

  const handleAccept = () => {
    if (!canAccept || !draft.classId) return;
    let abilityDeltas;
    if (draft.asi.mode === "asi") {
      abilityDeltas = draft.asi.abilityDeltas;
    } else if (draft.asi.mode === "feat" && draft.asi.featId) {
      // Feats with a built-in +1 ability bump (e.g., Resilient) apply it now.
      abilityDeltas = getFeat(draft.asi.featId)?.asi;
    }
    levelUpClass({
      classId: draft.classId,
      hpAverage: CLASSES[draft.classId]?.hpAverage ?? 0,
      abilityDeltas,
    });
    // Future: thread learned spells / feat names / fighting style / metamagic
    // through to the spellbook + features panels. They live in the draft only
    // for now — this MVP commits class level + HP + ability bumps.
    navigate("/v2/overview");
  };

  return (
    <section className="v2-page v2-levelup-page">
      <header className="v2-levelup-header">
        <h2 className="v2-levelup-title">
          Level {totalLevel} <span className="v2-levelup-arrow">→</span>{" "}
          Level {totalLevel + (draft.classId ? 1 : 0)}
        </h2>
        <p className="v2-levelup-subtitle">Sariel Hewlett</p>
      </header>

      <div className="v2-levelup-grid">
        <aside className="v2-levelup-steps">
          <V2LevelUpStepList
            steps={steps}
            activeStepId={activeStep?.id}
            onSelectStep={(stepId) =>
              dispatch({ type: "selectStep", stepId })
            }
          />
        </aside>

        <main className="v2-levelup-content">
          <V2LevelUpStepContent
            step={activeStep}
            draft={draft}
            dispatch={dispatch}
          />
        </main>

        <aside className="v2-levelup-preview">
          <V2LevelUpPreview draft={draft} classLevels={classLevels} />
        </aside>
      </div>

      <footer className="v2-levelup-footer">
        <button
          type="button"
          className="v2-levelup-cancel"
          onClick={() => navigate("/v2/overview")}
        >
          Cancel
        </button>
        <button
          type="button"
          className="v2-levelup-accept"
          disabled={!canAccept}
          onClick={handleAccept}
        >
          Accept
        </button>
      </footer>
    </section>
  );
};

export default V2LevelUp;
