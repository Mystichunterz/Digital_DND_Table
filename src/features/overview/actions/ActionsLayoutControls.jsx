import { forwardRef } from "react";

// Spellbook toggle plus export/import of the action-bar layout. Sits in
// the panel header; the transfer result shows next to the buttons for a
// few seconds.
const ActionsLayoutControls = forwardRef(
  (
    {
      isSpellbookOpen,
      onToggleSpellbook,
      onExportLayout,
      onImportLayout,
      onImportFile,
      transferMessage,
    },
    fileInputRef,
  ) => (
    <div className="actions-layout-controls">
      <button
        type="button"
        className={isSpellbookOpen ? "is-active" : ""}
        onClick={onToggleSpellbook}
        aria-pressed={isSpellbookOpen}
      >
        Spellbook
      </button>
      <button
        type="button"
        onClick={onExportLayout}
        aria-label="Export Layout"
        title="Save the action-bar layout as a JSON file"
      >
        Export
      </button>
      <button
        type="button"
        onClick={onImportLayout}
        aria-label="Import Layout"
        title="Load an action-bar layout from a JSON file"
      >
        Import
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="actions-layout-file-input"
        onChange={onImportFile}
      />
      {transferMessage?.text && (
        <span
          className={
            transferMessage.type === "error"
              ? "actions-layout-status is-error"
              : "actions-layout-status"
          }
          role="status"
        >
          {transferMessage.text}
        </span>
      )}
    </div>
  ),
);

ActionsLayoutControls.displayName = "ActionsLayoutControls";

export default ActionsLayoutControls;
