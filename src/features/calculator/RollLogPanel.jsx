import { useRollLog } from "@/state/combat";
import { RollLogList } from "@/features/overview/actions/RollLogButton";

// Every roll made in the app — from the action bar, the attack calculator
// or the dice roller — newest first.
const RollLogPanel = () => {
  const { log, clearRollLog } = useRollLog();

  return (
    <article className="panel roll-log-panel">
      <header className="panel-header">
        <h2>Roll Log</h2>
        <button
          type="button"
          className="roll-log-clear"
          onClick={clearRollLog}
          disabled={log.length === 0}
        >
          Clear
        </button>
      </header>
      <RollLogList log={log} />
    </article>
  );
};

export default RollLogPanel;
