import { useState } from "react";
import Dialog from "@/components/dialog/Dialog";
import { formatBonus } from "@/lib/rules/core";
import { durableMinimum } from "@/lib/rules/rest";
import { useHealth } from "@/state/useHealth";
import { useHitDice } from "@/state/useHitDice";

import "./short-rest-dialog.scss";

// A short rest: spend Hit Dice one at a time (each is rolled and heals
// at once), then finish the rest to get back what a short rest restores.
// Closing without finishing keeps any healing but restores nothing else.
const ShortRestDialog = ({ restores = [], onFinish, onClose }) => {
  const { health } = useHealth();
  const { dice, durable, constitution, spendHitDie } = useHitDice();
  const [rolls, setRolls] = useState([]);

  const isFull = health.currentHp >= health.maxHp;
  const healedTotal = rolls.reduce((sum, roll) => sum + roll.healed, 0);

  const handleSpend = (die) => {
    const result = spendHitDie(die);
    if (result) {
      setRolls((current) => [...current, result]);
    }
  };

  const finish = () => {
    onFinish?.();
    onClose?.();
  };

  return (
    <Dialog
      title="Short Rest"
      subtitle="Spend Hit Dice to heal, then finish the rest."
      onClose={onClose}
      size="small"
      className="short-rest-dialog"
      footer={
        <>
          <button type="button" className="dialog-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="dialog-button is-primary"
            onClick={finish}
          >
            Finish Short Rest
          </button>
        </>
      }
    >
      <p className="short-rest-hp">
        Hit points{" "}
        <strong>
          {health.currentHp} / {health.maxHp}
        </strong>
        {healedTotal > 0 && (
          <span className="short-rest-healed"> (+{healedTotal})</span>
        )}
      </p>

      {dice.length === 0 ? (
        <p className="short-rest-empty">This character has no Hit Dice.</p>
      ) : (
        <ul className="short-rest-dice" aria-label="Hit Dice">
          {dice.map(({ die, total, remaining }) => {
            const label = `Roll d${die} ${formatBonus(constitution)}`;
            const disabledReason =
              remaining === 0
                ? "None of these left — a long rest gives back half"
                : isFull
                  ? "Already at full hit points"
                  : null;
            return (
              <li key={die} className="short-rest-die">
                <span className="short-rest-die-count">
                  <strong>d{die}</strong> {remaining} of {total} left
                </span>
                <button
                  type="button"
                  className="dialog-button"
                  onClick={() => handleSpend(die)}
                  disabled={Boolean(disabledReason)}
                  title={disabledReason ?? `Spend one d${die} Hit Die`}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {durable && (
        <p className="short-rest-note">
          Durable: each die counts as at least {durableMinimum(constitution)}.
        </p>
      )}

      {rolls.length > 0 && (
        <ol className="short-rest-rolls" aria-label="Hit Dice rolled">
          {rolls.map((roll) => (
            <li key={roll.id}>
              d{roll.die}: {roll.text} → <strong>+{roll.healed} HP</strong>
            </li>
          ))}
        </ol>
      )}

      {restores.length > 0 && (
        <p className="short-rest-note">
          Finishing restores {restores.join(", ")}.
        </p>
      )}
    </Dialog>
  );
};

export default ShortRestDialog;
