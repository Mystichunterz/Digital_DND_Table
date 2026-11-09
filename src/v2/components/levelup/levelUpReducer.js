import { CLASSES, getLevelUp } from "../../data/classProgression";

// Draft state for the level-up wizard. Nothing here is committed to
// CharacterStatsContext until the user clicks Accept.
//
// shape: {
//   classId, currentStepId,
//   asi: { mode: 'asi'|'feat'|null, abilityDeltas, featId },
//   fightingStyleId: string | null,
//   metamagicIds: string[],
//   learnedCantripId: string | null,
//   learnedSpellId: string | null,
// }

export const initialDraft = {
  classId: null,
  currentStepId: "chooseClass",
  asi: { mode: null, abilityDeltas: {}, featId: null },
  fightingStyleId: null,
  metamagicIds: [],
  learnedCantripId: null,
  learnedSpellId: null,
};

export const levelUpReducer = (state, action) => {
  switch (action.type) {
    case "chooseClass": {
      if (state.classId === action.classId) return state;
      return {
        ...initialDraft,
        classId: action.classId,
        currentStepId: "chooseClass",
      };
    }
    case "selectStep":
      return { ...state, currentStepId: action.stepId };
    case "setAsiMode":
      return {
        ...state,
        asi: { mode: action.mode, abilityDeltas: {}, featId: null },
      };
    case "setAbilityDeltas":
      return { ...state, asi: { ...state.asi, abilityDeltas: action.deltas } };
    case "setFeatId":
      return { ...state, asi: { ...state.asi, featId: action.featId } };
    case "setFightingStyle":
      return { ...state, fightingStyleId: action.styleId };
    case "toggleMetamagic": {
      const has = state.metamagicIds.includes(action.metamagicId);
      const max = action.max ?? 99;
      let next;
      if (has) {
        next = state.metamagicIds.filter((id) => id !== action.metamagicId);
      } else if (state.metamagicIds.length >= max) {
        return state;
      } else {
        next = [...state.metamagicIds, action.metamagicId];
      }
      return { ...state, metamagicIds: next };
    }
    case "setLearnedCantrip":
      return { ...state, learnedCantripId: action.spellId };
    case "setLearnedSpell":
      return { ...state, learnedSpellId: action.spellId };
    default:
      return state;
  }
};

const sumDeltas = (deltas) =>
  Object.values(deltas).reduce((sum, v) => sum + (v ?? 0), 0);

const isAsiResolved = (asi) => {
  if (asi.mode === "feat") return !!asi.featId;
  if (asi.mode === "asi") return sumDeltas(asi.abilityDeltas) === 2;
  return false;
};

// Computes the visible steps for the current draft + class levels.
// Each step: { id, label, isAuto, isComplete, ... }.
export const computeSteps = (draft, classLevels) => {
  const steps = [
    {
      id: "chooseClass",
      label: "Choose Class",
      isAuto: false,
      isComplete: !!draft.classId,
    },
  ];

  if (!draft.classId) return steps;

  const newLevel = (classLevels[draft.classId] ?? 0) + 1;
  const klass = CLASSES[draft.classId];
  const levelUp = getLevelUp(draft.classId, newLevel);

  steps.push({
    id: "hp",
    label: "Health Increased",
    isAuto: true,
    isComplete: true,
  });

  if (levelUp) {
    for (const feature of levelUp.features ?? []) {
      steps.push({
        id: `feature-${feature.id}`,
        label: feature.title,
        isAuto: true,
        isComplete: true,
        feature,
      });
    }

    for (const choice of levelUp.choices ?? []) {
      if (choice.type === "asi") {
        steps.push({
          id: "asi",
          label: "Ability Score / Feat",
          isAuto: false,
          isComplete: isAsiResolved(draft.asi),
          choice,
        });
      } else if (choice.type === "fightingStyle") {
        steps.push({
          id: "fightingStyle",
          label: "Fighting Style",
          isAuto: false,
          isComplete: !!draft.fightingStyleId,
          choice,
        });
      } else if (choice.type === "metamagic") {
        const need = choice.count ?? 1;
        steps.push({
          id: "metamagic",
          label: `Metamagic (${draft.metamagicIds.length}/${need})`,
          isAuto: false,
          isComplete: draft.metamagicIds.length >= need,
          choice,
        });
      } else if (choice.type === "learnCantrip") {
        steps.push({
          id: "learn-cantrip",
          label: "Learn Cantrip",
          isAuto: false,
          isComplete: !!draft.learnedCantripId,
          choice,
        });
      } else if (choice.type === "learnSpell") {
        steps.push({
          id: "learn-spell",
          label: "Learn Spell",
          isAuto: false,
          isComplete: !!draft.learnedSpellId,
          choice,
        });
      }
    }
  }

  return steps.map((step) => ({ ...step, klass, newLevel }));
};

export const allStepsComplete = (steps) =>
  steps.length > 0 && steps.every((s) => s.isComplete);
