import { useMemo } from "react";
import NotePane from "./NotePane";
import Sidebar from "./Sidebar";
import { useJournal } from "./state";
import "./journal.scss";

const JournalPage = () => {
  const { state, actions } = useJournal();

  const notes = useMemo(
    () => state.order.map((id) => state.byId[id]).filter(Boolean),
    [state.order, state.byId],
  );

  const selectedNote = state.selectedId
    ? (state.byId[state.selectedId] ?? null)
    : null;
  const selectedStatus = state.selectedId
    ? (state.status[state.selectedId] ?? "idle")
    : "idle";
  const selectedError = state.selectedId
    ? (state.errors[state.selectedId] ?? null)
    : null;

  // Ctrl+S / Cmd+S saves the open note now, instead of waiting out the
  // auto-save delay (and instead of the browser's "save page" dialog).
  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (state.selectedId) {
        actions.flushNow(state.selectedId);
      }
    }
  };

  return (
    <div className="journal" onKeyDown={handleKeyDown}>
      <Sidebar
        notes={notes}
        selectedId={state.selectedId}
        onSelect={actions.select}
        onCreate={actions.create}
        loading={state.loading}
      />
      <section className="journal-main">
        {state.globalError ? (
          <button
            type="button"
            className="journal-error"
            onClick={actions.dismissError}
            title="Dismiss"
          >
            {state.globalError}
          </button>
        ) : null}
        <NotePane
          note={selectedNote}
          status={selectedStatus}
          error={selectedError}
          actions={actions}
        />
      </section>
    </div>
  );
};

export default JournalPage;
