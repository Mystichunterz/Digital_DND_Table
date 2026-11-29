import { useCallback, useMemo, useRef, useState } from "react";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { performRoll } from "@/state/combat";
import { diceStats, parseDice } from "@/lib/dice";
import { TOKEN_LABELS, substituteTokens } from "@/lib/formulas";

const HISTORY_LIMIT = 8;
const TOKEN_KEYS = [
  "STR",
  "DEX",
  "CON",
  "INT",
  "WIS",
  "CHA",
  "PROF",
  "SPELL_ATK",
  "SPELL_DC",
];

const QUICK_DICE = [
  "1d4",
  "1d6",
  "1d8",
  "1d10",
  "1d12",
  "1d20",
  "2d6",
  "1d100",
];

const buildCommand = (expression) => {
  const trimmed = expression.trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.startsWith("!") ? trimmed : `!roll ${trimmed}`;
};

const formatAverage = (value) => (Math.round(value * 10) / 10).toFixed(1);

// Free-form dice: type an expression, roll it here, or copy it as an
// Avrae command for Discord.
const CalculatorPanel = () => {
  const [expression, setExpression] = useState("1d20+{PROF}+{STR}");
  const [history, setHistory] = useState([]);
  const [copyStatus, setCopyStatus] = useState("idle");
  const [lastRoll, setLastRoll] = useState(null);
  const inputRef = useRef(null);
  const { tokenValues } = useCharacterStats();

  const resolved = useMemo(
    () => substituteTokens(expression, tokenValues),
    [expression, tokenValues],
  );

  const command = useMemo(() => buildCommand(resolved), [resolved]);

  // Only plain dice can be rolled here; an expression Avrae understands
  // but this roller doesn't can still be copied.
  const parsed = useMemo(
    () => (resolved.trim().startsWith("!") ? null : parseDice(resolved)),
    [resolved],
  );
  const canRoll = Boolean(parsed) && !parsed.error;
  const stats = useMemo(
    () => (canRoll ? diceStats(parsed) : null),
    [canRoll, parsed],
  );

  const insertAtCursor = useCallback((text) => {
    const input = inputRef.current;
    if (!input) {
      setExpression((current) => `${current}${text}`);
      return;
    }

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;

    setExpression((current) => {
      const before = current.slice(0, start);
      const after = current.slice(end);
      return `${before}${text}${after}`;
    });

    requestAnimationFrame(() => {
      input.focus();
      const cursor = start + text.length;
      input.setSelectionRange(cursor, cursor);
    });
  }, []);

  const remember = useCallback((entry) => {
    setHistory((current) => {
      if (current[0] === entry) {
        return current;
      }
      return [entry, ...current.filter((item) => item !== entry)].slice(
        0,
        HISTORY_LIMIT,
      );
    });
  }, []);

  const handleCopy = useCallback(async () => {
    if (!command) {
      return;
    }

    try {
      await navigator.clipboard.writeText(command);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }

    remember(command);

    setTimeout(() => setCopyStatus("idle"), 1400);
  }, [command, remember]);

  const handleRoll = useCallback(() => {
    if (!canRoll) {
      return;
    }
    const entry = performRoll({
      label: expression.trim(),
      kind: "roll",
      roll: parsed,
      command,
    });
    setLastRoll(entry);
    remember(command);
  }, [canRoll, parsed, expression, command, remember]);

  const handleClear = useCallback(() => {
    setExpression("");
    setLastRoll(null);
    inputRef.current?.focus();
  }, []);

  const handleHistoryReplay = useCallback((entry) => {
    const stripped = entry.startsWith("!roll ") ? entry.slice(6) : entry;
    setExpression(stripped);
    setLastRoll(null);
  }, []);

  return (
    <article className="panel calculator-panel">
      <header className="panel-header">
        <h2>Dice Roller</h2>
      </header>

      <div className="calculator-body">
        <label className="calculator-input-row">
          <span className="calculator-label">Expression</span>
          <input
            ref={inputRef}
            type="text"
            spellCheck={false}
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleRoll();
              }
            }}
            placeholder="1d20+{PROF}+{STR}"
            className="calculator-input"
          />
        </label>

        <div className="calculator-chips" aria-label="Quick dice">
          <span className="calculator-chip-group-label">Dice</span>
          {QUICK_DICE.map((die) => (
            <button
              key={die}
              type="button"
              className="calculator-chip"
              onClick={() => insertAtCursor(die)}
            >
              {die}
            </button>
          ))}
        </div>

        <div className="calculator-chips" aria-label="Tokens">
          <span className="calculator-chip-group-label">Tokens</span>
          {TOKEN_KEYS.map((key) => {
            const value = tokenValues?.[key];
            return (
              <button
                key={key}
                type="button"
                className="calculator-chip calculator-chip-token"
                onClick={() => insertAtCursor(`{${key}}`)}
                title={TOKEN_LABELS[key] ?? key}
              >
                <span>{key}</span>
                {value !== undefined && (
                  <span className="calculator-chip-value">{value}</span>
                )}
              </button>
            );
          })}
        </div>

        <output
          className="calculator-output"
          aria-live="polite"
          aria-label="Resolved command"
        >
          <span className="calculator-output-label">Command</span>
          <code className="calculator-output-command">{command || "—"}</code>
          {stats && (
            <span
              className="calculator-output-range"
              title="Lowest – highest, and the average"
            >
              {stats.min}–{stats.max}
              {stats.average !== null &&
                ` · avg ${formatAverage(stats.average)}`}
            </span>
          )}
        </output>

        {command && parsed?.error && (
          <p className="calculator-hint">
            Can&rsquo;t roll this here ({parsed.error.replace(/\.$/, "")}) — it
            can still be copied for Avrae.
          </p>
        )}

        <div className="calculator-actions">
          <button
            type="button"
            className="calculator-action"
            onClick={handleRoll}
            disabled={!canRoll}
          >
            Roll
          </button>
          <button
            type="button"
            className="calculator-action is-secondary"
            onClick={handleCopy}
            disabled={!command}
          >
            {copyStatus === "copied"
              ? "Copied!"
              : copyStatus === "error"
                ? "Copy failed"
                : "Copy command"}
          </button>
          <button
            type="button"
            className="calculator-action is-secondary"
            onClick={handleClear}
            disabled={!expression}
          >
            Clear
          </button>
        </div>

        {lastRoll && (
          <p className="calculator-result" role="status" aria-live="polite">
            <strong>{lastRoll.total}</strong>
            <code>{lastRoll.text}</code>
          </p>
        )}

        <section className="calculator-history" aria-label="Recent commands">
          <h3>Recent</h3>
          {history.length === 0 ? (
            <p className="calculator-history-empty">
              Rolled and copied commands appear here.
            </p>
          ) : (
            <ol className="calculator-history-list">
              {history.map((entry, index) => (
                <li key={`${entry}-${index}`}>
                  <button
                    type="button"
                    className="calculator-history-entry"
                    onClick={() => handleHistoryReplay(entry)}
                    title="Click to load into the editor"
                  >
                    <code>{entry}</code>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
};

export default CalculatorPanel;
