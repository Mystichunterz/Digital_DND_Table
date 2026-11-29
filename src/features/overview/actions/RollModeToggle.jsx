import { conditionRollMode } from "@/lib/combat";

const MODES = [
  {
    id: "disadvantage",
    label: "Dis",
    title: "Roll attacks with disadvantage",
  },
  { id: "normal", label: "—", title: "Roll attacks normally" },
  { id: "advantage", label: "Adv", title: "Roll attacks with advantage" },
];

// Three-way switch for how the next attack rolls are made. `effects` (from
// collectRollEffects) marks the mode the active conditions impose — Vow of
// Enmity grants advantage, Poisoned imposes disadvantage — on the matching
// button. The player's choice and the conditions combine when rolling.
const RollModeToggle = ({ mode, onChange, effects = null }) => {
  const { forced, reason } = conditionRollMode(effects);

  return (
    <div
      className="roll-mode-toggle"
      role="radiogroup"
      aria-label="Attack roll mode"
    >
      {MODES.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={mode === option.id}
          aria-label={option.title}
          title={
            forced === option.id ? `${option.title} — ${reason}` : option.title
          }
          className={[
            `is-${option.id}`,
            mode === option.id ? "is-active" : "",
            forced === option.id ? "is-forced" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};

export default RollModeToggle;
