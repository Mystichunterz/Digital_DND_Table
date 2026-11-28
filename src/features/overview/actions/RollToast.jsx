const KIND_LABELS = {
  attack: "Attack",
  damage: "Damage",
  roll: "Roll",
};

const OUTCOME_LABELS = {
  crit: "Critical hit!",
  fumble: "Natural 1",
};

// The pop-up that confirms an action-bar click: what was rolled (when
// rolling in the app is on) and the Avrae command that was copied.
const RollToast = ({ toast }) => {
  if (!toast) {
    return null;
  }

  const { title, kind, command, entry, notes = [], mode, copied } = toast;
  const outcome = entry?.outcome ?? null;

  return (
    <div
      key={toast.id}
      className={
        outcome ? `actions-roll-toast is-${outcome}` : "actions-roll-toast"
      }
      role="status"
      aria-live="polite"
    >
      <div className="actions-roll-toast-head">
        {kind && (
          <span className="actions-roll-toast-kind">
            {KIND_LABELS[kind] ?? kind}
          </span>
        )}
        <span className="actions-roll-toast-title">{title}</span>
        {mode && mode !== "normal" && (
          <span className={`actions-roll-toast-tag is-${mode}`}>
            {mode === "advantage" ? "Adv" : "Dis"}
          </span>
        )}
        {notes.map((note) => (
          <span key={note} className="actions-roll-toast-tag">
            {note}
          </span>
        ))}
      </div>

      {entry && (
        <div className="actions-roll-toast-result">
          <strong className="actions-roll-toast-total">{entry.total}</strong>
          <span className="actions-roll-toast-detail">
            {outcome && (
              <em className="actions-roll-toast-outcome">
                {OUTCOME_LABELS[outcome]}
              </em>
            )}
            {entry.text}
          </span>
        </div>
      )}

      {command ? (
        <div className="actions-roll-toast-command-row">
          <span className="actions-roll-toast-copied">
            {copied === false ? "Copy failed" : "Copied"}
          </span>
          <code className="actions-roll-toast-command">{command}</code>
        </div>
      ) : (
        !entry && <div className="actions-roll-toast-plain">Used.</div>
      )}
    </div>
  );
};

export default RollToast;
