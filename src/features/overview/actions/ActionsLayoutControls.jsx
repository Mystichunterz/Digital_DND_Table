import { forwardRef } from "react";

// The Spellbook toggle in the panel header. Also owns the hidden file
// input the layout import uses (the Export/Import buttons themselves live
// in the gear menu) and shows the result of a transfer for a few seconds.
const ActionsLayoutControls = forwardRef(
  (
    { isSpellbookOpen, onToggleSpellbook, onImportFile, transferMessage },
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
