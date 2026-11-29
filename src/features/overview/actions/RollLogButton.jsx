import { useRef, useState } from "react";
import AnchoredCard from "@/components/AnchoredCard";
import { useCombatSettings, useRollLog } from "@/state/combat";

const formatTime = (timestamp) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

// The list of recent rolls, newest first. Shared with the Calculator page.
export const RollLogList = ({ log, limit }) => {
  const entries = limit ? log.slice(0, limit) : log;

  if (entries.length === 0) {
    return (
      <p className="roll-log-empty">
        Nothing rolled yet. Click an action to roll it.
      </p>
    );
  }

  return (
    <ol className="roll-log-list">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className={
            entry.outcome
              ? `roll-log-entry is-${entry.outcome}`
              : "roll-log-entry"
          }
        >
          <strong className="roll-log-total">{entry.total}</strong>
          <div className="roll-log-body">
            <span className="roll-log-label">
              {entry.label}
              <small>
                {entry.kind}
                {entry.notes?.length ? ` · ${entry.notes.join(" · ")}` : ""}
              </small>
            </span>
            <span className="roll-log-text">{entry.text}</span>
          </div>
          <time
            className="roll-log-time"
            dateTime={new Date(entry.at).toISOString()}
          >
            {formatTime(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  );
};

// Header button that opens the roll log, with the "roll in the app"
// switch alongside.
const RollLogButton = () => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const { log, clearRollLog } = useRollLog();
  const { settings, updateSettings } = useCombatSettings();

  return (
    <div className="roll-log-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className={isOpen ? "roll-log-toggle is-active" : "roll-log-toggle"}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        title="Recent rolls"
      >
        Log
        {log.length > 0 && <span className="roll-log-count">{log.length}</span>}
      </button>

      {isOpen && (
        <AnchoredCard
          anchorRef={wrapperRef}
          onDismiss={() => setIsOpen(false)}
          className="roll-log-card"
          role="dialog"
          aria-label="Recent rolls"
        >
          <div className="roll-log-card-header">
            <span>Recent Rolls</span>
            <button
              type="button"
              onClick={clearRollLog}
              disabled={log.length === 0}
            >
              Clear
            </button>
          </div>

          <label className="roll-log-setting">
            <input
              type="checkbox"
              checked={settings.rollLocally}
              onChange={(event) =>
                updateSettings({ rollLocally: event.target.checked })
              }
            />
            <span>
              Roll here as well as copying the Avrae command
              <small>
                Click rolls the attack, Shift-click the damage, Alt+Shift a
                critical.
              </small>
            </span>
          </label>

          <RollLogList log={log} limit={12} />
        </AnchoredCard>
      )}
    </div>
  );
};

export default RollLogButton;
