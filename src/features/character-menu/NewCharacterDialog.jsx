import { useState } from "react";
import Dialog from "@/components/dialog/Dialog";
import { CLASS_CATALOG, CLASS_IDS } from "@/lib/rules/classes";

// Name and starting class are enough to make a 1st-level character; the
// rest is filled in afterwards with Edit Sheet and Level Up.
const NewCharacterDialog = ({ onCreate, onClose, isBusy }) => {
  const [name, setName] = useState("");
  const [classId, setClassId] = useState("fighter");
  const trimmed = name.trim();
  const definition = CLASS_CATALOG[classId];

  return (
    <Dialog
      title="New Character"
      subtitle="Starts at 1st level with a blank sheet."
      onClose={onClose}
      size="small"
      className="new-character-dialog"
      footer={
        <>
          <button type="button" className="dialog-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="new-character-form"
            className="dialog-button is-primary"
            disabled={!trimmed || isBusy}
          >
            {isBusy ? "Creating…" : "Create and switch"}
          </button>
        </>
      }
    >
      <form
        id="new-character-form"
        className="new-character-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed && !isBusy) onCreate({ name: trimmed, classId });
        }}
      >
        <label>
          <span>Name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoFocus
            required
          />
        </label>
        <label>
          <span>Class</span>
          <select
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
          >
            {CLASS_IDS.map((id) => (
              <option key={id} value={id}>
                {CLASS_CATALOG[id].name}
              </option>
            ))}
          </select>
        </label>
        <p className="new-character-summary">
          d{definition.hitDie} hit die · saves in{" "}
          {definition.saves.join(" and ")}
          {definition.castingAbility
            ? ` · casts with ${definition.castingAbility}`
            : ""}
        </p>
      </form>
    </Dialog>
  );
};

export default NewCharacterDialog;
