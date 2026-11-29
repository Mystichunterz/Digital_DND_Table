import { useState } from "react";
import Dialog from "@/components/dialog/Dialog";
import { ITEM_CATEGORIES, ITEM_SLOT_CHOICES } from "@/state/inventory";

const EMPTY_DRAFT = {
  name: "",
  category: "Misc",
  quantity: 1,
  weight: 0,
  value: 0,
  slot: "",
  description: "",
};

// Adds an item the data file doesn't know about: loot, a quest item, a
// spare weapon. It gets a place in the bag and counts toward weight.
const AddItemDialog = ({ onAdd, onClose }) => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const set = (key) => (event) =>
    setDraft((current) => ({ ...current, [key]: event.target.value }));

  const name = draft.name.trim();

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name) return;
    onAdd({
      ...draft,
      name,
      quantity: Number(draft.quantity),
      weight: Number(draft.weight),
      value: Number(draft.value),
    });
    onClose();
  };

  return (
    <Dialog
      title="Add Item"
      subtitle="It goes into the bag."
      onClose={onClose}
      size="small"
      className="add-item-dialog"
      footer={
        <>
          <button type="button" className="dialog-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-item-form"
            className="dialog-button is-primary"
            disabled={!name}
          >
            Add to bag
          </button>
        </>
      }
    >
      <form
        id="add-item-form"
        className="add-item-form"
        onSubmit={handleSubmit}
      >
        <label className="add-item-field is-wide">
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
        <label className="add-item-field">
          <span>Category</span>
          <select value={draft.category} onChange={set("category")}>
            {ITEM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className="add-item-field">
          <span>Equips to</span>
          <select value={draft.slot} onChange={set("slot")}>
            {ITEM_SLOT_CHOICES.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
        <label className="add-item-field">
          <span>Quantity</span>
          <input
            type="number"
            min="1"
            max="9999"
            value={draft.quantity}
            onChange={set("quantity")}
          />
        </label>
        <label className="add-item-field">
          <span>Weight each (lb)</span>
          <input
            type="number"
            min="0"
            step="0.1"
            value={draft.weight}
            onChange={set("weight")}
          />
        </label>
        <label className="add-item-field is-wide">
          <span>Notes</span>
          <textarea
            rows={2}
            value={draft.description}
            onChange={set("description")}
            maxLength={300}
          />
        </label>
      </form>
    </Dialog>
  );
};

export default AddItemDialog;
