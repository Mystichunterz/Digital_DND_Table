import ChooseClassStep from "./steps/ChooseClassStep";
import HpStep from "./steps/HpStep";
import AutoFeatureStep from "./steps/AutoFeatureStep";
import AsiStep from "./steps/AsiStep";
import LearnSpellsStep from "./steps/LearnSpellsStep";
import FightingStyleStep from "./steps/FightingStyleStep";
import MetamagicStep from "./steps/MetamagicStep";

const V2LevelUpStepContent = ({ step, draft, dispatch }) => {
  if (!step) return null;

  if (step.id === "chooseClass") {
    return <ChooseClassStep draft={draft} dispatch={dispatch} />;
  }
  if (step.id === "hp") {
    return <HpStep step={step} />;
  }
  if (step.id.startsWith("feature-") || step.id.startsWith("oath-spells-")) {
    return <AutoFeatureStep step={step} />;
  }
  if (step.id === "asi") {
    return <AsiStep draft={draft} dispatch={dispatch} />;
  }
  if (step.id === "fightingStyle") {
    return <FightingStyleStep draft={draft} dispatch={dispatch} />;
  }
  if (step.id === "metamagic") {
    return <MetamagicStep step={step} draft={draft} dispatch={dispatch} />;
  }
  if (step.id === "learn-cantrip") {
    return (
      <LearnSpellsStep
        step={step}
        draft={draft}
        dispatch={dispatch}
        kind="cantrip"
      />
    );
  }
  if (step.id === "learn-spell") {
    return (
      <LearnSpellsStep
        step={step}
        draft={draft}
        dispatch={dispatch}
        kind="spell"
      />
    );
  }

  return null;
};

export default V2LevelUpStepContent;
