import { useState } from "react";
import InformationPopup from "@/components/popups/InformationPopup";
import { parseDice } from "@/lib/dice";
import { performRoll } from "@/state/combat";
import { useCompanions } from "@/state/companions";

const parseNumber = (value) => {
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const healthTone = (ratio) => {
  if (ratio <= 0) return "down";
  if (ratio < 0.25) return "critical";
  if (ratio < 0.55) return "wounded";
  return "healthy";
};

// Hit points for one companion: a bar, the three numbers, and a
// damage/heal stepper like the character's own Health panel.
const CompanionHealth = ({ companion, onDamage, onHeal, onSetField }) => {
  const [amount, setAmount] = useState(5);
  const { currentHp, maxHp, tempHp } = companion.health;
  const ratio = maxHp > 0 ? currentHp / maxHp : 0;

  return (
    <div className={`companion-health tone-${healthTone(ratio)}`}>
      <div className="companion-health-bar" aria-hidden="true">
        <div
          className="companion-health-fill"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      <div className="companion-health-row">
        <label className="companion-health-field">
          <span>HP</span>
          <input
            type="number"
            value={currentHp}
            onChange={(event) =>
              onSetField("currentHp", parseNumber(event.target.value))
            }
            aria-label={`${companion.name} current hit points`}
          />
        </label>
        <label className="companion-health-field">
          <span>Max</span>
          <input
            type="number"
            value={maxHp}
            onChange={(event) =>
              onSetField("maxHp", parseNumber(event.target.value))
            }
            aria-label={`${companion.name} maximum hit points`}
          />
        </label>
        <label className="companion-health-field is-temp">
          <span>Temp</span>
          <input
            type="number"
            value={tempHp}
            onChange={(event) =>
              onSetField("tempHp", parseNumber(event.target.value))
            }
            aria-label={`${companion.name} temporary hit points`}
          />
        </label>

        <div
          className="companion-health-stepper"
          role="group"
          aria-label={`Adjust ${companion.name}'s hit points`}
        >
          <button
            type="button"
            className="is-damage"
            onClick={() => onDamage(amount)}
            aria-label={`Damage ${amount}`}
          >
            − Damage
          </button>
          <input
            type="number"
            min="0"
            value={amount}
            onChange={(event) =>
              setAmount(Math.max(0, parseNumber(event.target.value)))
            }
            aria-label="Amount"
          />
          <button
            type="button"
            className="is-heal"
            onClick={() => onHeal(amount)}
            aria-label={`Heal ${amount}`}
          >
            Heal +
          </button>
        </div>

        {currentHp === 0 && <span className="companion-health-down">Down</span>}
      </div>
    </div>
  );
};

// One attack line. Click rolls to hit, Shift-click rolls the damage; the
// last result stays beside it.
const CompanionAttack = ({ companion, attack }) => {
  const [lastRoll, setLastRoll] = useState(null);

  const roll = (event) => {
    const isDamage = event.shiftKey;
    const expression = isDamage
      ? attack.damage
      : `1d20 ${attack.bonus.replace(/^([+-])/, "$1 ")}`;
    const parsed = parseDice(expression);
    if (parsed.error) return;
    setLastRoll(
      performRoll({
        label: `${companion.name}: ${attack.name}`,
        kind: isDamage ? "damage" : "attack",
        roll: parsed,
        command: `!roll ${expression}`,
      }),
    );
  };

  return (
    <InformationPopup
      title={attack.name}
      subtitle={`${attack.bonus} to hit · ${attack.damage} ${attack.type}`}
      description={attack.notes}
      positionPreference="vertical"
    >
      <li className="companion-attack">
        <button
          type="button"
          className="companion-attack-roll"
          onClick={roll}
          title="Click to roll the attack, Shift-click for damage"
        >
          <span className="companion-attack-name">{attack.name}</span>
          <span className="companion-attack-bonus">{attack.bonus}</span>
          <span className="companion-attack-damage">
            {attack.damage} {attack.type.toLowerCase()}
          </span>
        </button>
        {lastRoll && (
          <output
            className={
              lastRoll.outcome
                ? `companion-attack-result is-${lastRoll.outcome}`
                : "companion-attack-result"
            }
          >
            {lastRoll.kind === "attack" ? "Hit" : "Damage"}{" "}
            <strong>{lastRoll.total}</strong>
            {lastRoll.outcome === "crit" && " — critical!"}
          </output>
        )}
      </li>
    </InformationPopup>
  );
};

const EMPTY_DRAFT = {
  name: "",
  kind: "",
  ac: 10,
  maxHp: 10,
  speed: 30,
  notes: "",
};

// The form that fills an empty slot (or edits a filled-in one).
const CompanionForm = ({ initial, onSave, onCancel }) => {
  const [draft, setDraft] = useState(initial ?? EMPTY_DRAFT);
  const set = (key) => (event) =>
    setDraft((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="companion-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.name.trim()) onSave(draft);
      }}
    >
      <label className="is-wide">
        <span>Name</span>
        <input
          type="text"
          value={draft.name}
          onChange={set("name")}
          maxLength={60}
          autoFocus
          required
        />
      </label>
      <label className="is-wide">
        <span>Kind</span>
        <input
          type="text"
          value={draft.kind}
          onChange={set("kind")}
          maxLength={60}
          placeholder="Familiar, mount, hireling…"
        />
      </label>
      <label>
        <span>AC</span>
        <input
          type="number"
          min="0"
          max="40"
          value={draft.ac}
          onChange={set("ac")}
        />
      </label>
      <label>
        <span>Max HP</span>
        <input
          type="number"
          min="1"
          value={draft.maxHp}
          onChange={set("maxHp")}
        />
      </label>
      <label>
        <span>Speed (ft)</span>
        <input
          type="number"
          min="0"
          step="5"
          value={draft.speed}
          onChange={set("speed")}
        />
      </label>
      <label className="is-full">
        <span>Notes</span>
        <textarea
          rows={3}
          value={draft.notes}
          onChange={set("notes")}
          maxLength={1200}
          placeholder="Attacks, traits, anything worth remembering."
        />
      </label>
      <div className="companion-form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="submit"
          className="is-primary"
          disabled={!draft.name.trim()}
        >
          Save
        </button>
      </div>
    </form>
  );
};

const CompanionsPanel = () => {
  const {
    companions,
    damage,
    heal,
    setHealthField,
    toggleTrait,
    saveCustom,
    clearCustom,
  } = useCompanions();
  // The slot whose form is open.
  const [editingId, setEditingId] = useState(null);
  const [confirmingClearId, setConfirmingClearId] = useState(null);

  const healthProps = (companion) => ({
    companion,
    onDamage: (amount) => damage(companion.id, amount),
    onHeal: (amount) => heal(companion.id, amount),
    onSetField: (field, value) => setHealthField(companion.id, field, value),
  });

  return (
    <article className="panel companions-panel">
      <header className="panel-header">
        <h2>Companions</h2>
        <span className="companions-hint">
          A long rest restores their hit points and once-a-rest traits.
        </span>
      </header>

      <div className="companions-grid">
        {companions.map((companion) => {
          if (editingId === companion.id) {
            return (
              <section key={companion.id} className="companion-card">
                <header className="companion-card-header">
                  <h3>
                    {companion.isCustom
                      ? `Edit ${companion.name}`
                      : "New companion"}
                  </h3>
                </header>
                <CompanionForm
                  initial={
                    companion.isCustom
                      ? {
                          name: companion.name,
                          kind: companion.kind,
                          ac: companion.ac,
                          maxHp: companion.health.maxHp,
                          speed: companion.speed,
                          notes: companion.notes,
                        }
                      : null
                  }
                  onSave={(draft) => {
                    saveCustom(companion.id, draft);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              </section>
            );
          }

          if (companion.isEmpty) {
            return (
              <section
                key={companion.id}
                className="companion-card is-empty"
                aria-label={`${companion.name} (empty)`}
              >
                <header className="companion-card-header">
                  <h3>{companion.name}</h3>
                  <span className="companion-role">Empty slot</span>
                </header>
                <p className="companion-empty-note">
                  {companion.note ?? "Room for a companion, familiar or mount."}
                </p>
                <button
                  type="button"
                  className="companion-button"
                  onClick={() => setEditingId(companion.id)}
                >
                  Set up a companion
                </button>
              </section>
            );
          }

          if (companion.isCustom) {
            const isConfirming = confirmingClearId === companion.id;
            return (
              <section
                key={companion.id}
                className="companion-card"
                aria-label={companion.name}
              >
                <header className="companion-card-header">
                  <div>
                    <h3>{companion.name}</h3>
                    {companion.kind && (
                      <p className="companion-meta">{companion.kind}</p>
                    )}
                  </div>
                  <div className="companion-card-actions">
                    <button
                      type="button"
                      className="companion-button"
                      onClick={() => setEditingId(companion.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={
                        isConfirming
                          ? "companion-button is-danger"
                          : "companion-button"
                      }
                      onClick={() => {
                        if (isConfirming) {
                          clearCustom(companion.id);
                          setConfirmingClearId(null);
                        } else {
                          setConfirmingClearId(companion.id);
                        }
                      }}
                      onBlur={() => setConfirmingClearId(null)}
                    >
                      {isConfirming ? "Click again to clear" : "Clear slot"}
                    </button>
                  </div>
                </header>

                <dl className="companion-stat-strip is-compact">
                  <div>
                    <dt>AC</dt>
                    <dd>{companion.ac}</dd>
                  </div>
                  <div>
                    <dt>Speed</dt>
                    <dd>{companion.speed} ft</dd>
                  </div>
                </dl>

                <CompanionHealth {...healthProps(companion)} />

                {companion.notes && (
                  <p className="companion-notes">{companion.notes}</p>
                )}
              </section>
            );
          }

          return (
            <section
              key={companion.id}
              className="companion-card"
              aria-label={companion.name}
            >
              <header className="companion-card-header">
                <div>
                  <h3>{companion.name}</h3>
                  <p className="companion-meta">
                    {companion.race} · {companion.classLevel}
                  </p>
                </div>
                <div className="companion-tags">
                  <span>{companion.alignment}</span>
                  <span>{companion.role}</span>
                </div>
              </header>

              <dl className="companion-stat-strip">
                <div>
                  <dt>AC</dt>
                  <dd>{companion.ac}</dd>
                </div>
                <div>
                  <dt>Speed</dt>
                  <dd>{companion.speed} ft</dd>
                </div>
                <div>
                  <dt>Init</dt>
                  <dd>{companion.initiative}</dd>
                </div>
                <div>
                  <dt>Hit Dice</dt>
                  <dd>{companion.hitDice}</dd>
                </div>
              </dl>

              <CompanionHealth {...healthProps(companion)} />

              <ul className="companion-abilities">
                {Object.entries(companion.abilities).map(([key, ability]) => (
                  <li key={key}>
                    <span className="companion-ability-label">{key}</span>
                    <strong>{ability.score}</strong>
                    <em>{ability.mod}</em>
                  </li>
                ))}
              </ul>

              {companion.attacks?.length > 0 && (
                <section className="companion-section">
                  <h4>Attacks</h4>
                  <ul className="companion-attack-list">
                    {companion.attacks.map((attack) => (
                      <CompanionAttack
                        key={attack.name}
                        companion={companion}
                        attack={attack}
                      />
                    ))}
                  </ul>
                </section>
              )}

              {companion.traits.length > 0 && (
                <section className="companion-section">
                  <h4>Traits</h4>
                  <ul className="companion-trait-list">
                    {companion.traits.map((trait) => (
                      <InformationPopup
                        key={trait.name}
                        title={trait.name}
                        description={trait.text}
                        positionPreference="vertical"
                      >
                        <li
                          className={[
                            "companion-trait",
                            trait.recharges ? "is-rechargeable" : "",
                            trait.isUsed ? "is-used" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {trait.recharges ? (
                            <button
                              type="button"
                              onClick={() =>
                                toggleTrait(companion.id, trait.name)
                              }
                              aria-pressed={trait.isUsed}
                              title={
                                trait.isUsed
                                  ? "Used — click to mark it ready again"
                                  : "Ready — click when it is used"
                              }
                            >
                              {trait.name}
                            </button>
                          ) : (
                            trait.name
                          )}
                        </li>
                      </InformationPopup>
                    ))}
                  </ul>
                </section>
              )}
            </section>
          );
        })}
      </div>
    </article>
  );
};

export default CompanionsPanel;
