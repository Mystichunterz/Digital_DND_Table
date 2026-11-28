import { useEffect, useState } from "react";

const formatWeight = (value) => `${Math.round(value * 10) / 10} lb`;

// What can be done with the selected item: change how many there are,
// use one, equip or unequip it, or remove it.
const ItemDetailBar = ({
  item,
  equippedSlotLabel,
  canEquip,
  onEquip,
  onUnequip,
  onAdjust,
  onSetQuantity,
  onRemove,
  onClose,
}) => {
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);

  // A different item means a fresh question.
  useEffect(() => {
    setIsConfirmingRemove(false);
  }, [item?.id]);

  if (!item) {
    return (
      <footer className="item-detail-bar is-empty">
        <p>
          Select an item to equip, use or count it. Drag an item onto a slot to
          equip it, or double-click.
        </p>
      </footer>
    );
  }

  if (item.isCoinPouch) {
    return (
      <footer className="item-detail-bar">
        <div className="item-detail-heading">
          <strong>{item.name}</strong>
          <span>{item.stack.toLocaleString("en-US")} gp</span>
        </div>
        <p className="item-detail-note">
          Coins are counted on the Background tab, under Identity.
        </p>
        <button
          type="button"
          className="item-detail-close"
          onClick={onClose}
          aria-label="Deselect"
        >
          ×
        </button>
      </footer>
    );
  }

  const isConsumable = item.category === "Consumables";
  const isEquipped = Boolean(equippedSlotLabel);

  const handleRemove = () => {
    if (!isConfirmingRemove) {
      setIsConfirmingRemove(true);
      return;
    }
    onRemove(item.id);
  };

  return (
    <footer className="item-detail-bar">
      <div className="item-detail-heading">
        <strong>{item.name}</strong>
        <span>
          {isEquipped ? `Equipped · ${equippedSlotLabel}` : item.subtitle}
          {item.weight > 0 && ` · ${formatWeight(item.weight * item.quantity)}`}
        </span>
      </div>

      <div className="item-detail-quantity" role="group" aria-label="Quantity">
        <button
          type="button"
          onClick={() => onAdjust(item.id, -1)}
          disabled={item.quantity <= 1}
          aria-label="One fewer"
        >
          −
        </button>
        <input
          type="number"
          min="1"
          max="9999"
          value={item.quantity}
          onChange={(event) => {
            const value = Math.floor(Number(event.target.value));
            if (value >= 1) onSetQuantity(item.id, value);
          }}
          aria-label={`Number of ${item.name}`}
        />
        <button
          type="button"
          onClick={() => onAdjust(item.id, 1)}
          aria-label="One more"
        >
          +
        </button>
      </div>

      <div className="item-detail-actions">
        {isConsumable && (
          <button
            type="button"
            className="is-primary"
            onClick={() => onAdjust(item.id, -1)}
            title={
              item.quantity === 1
                ? "Use the last one"
                : `Use one — ${item.quantity - 1} left after`
            }
          >
            Use one
          </button>
        )}
        {isEquipped ? (
          <button type="button" onClick={onUnequip}>
            Unequip
          </button>
        ) : (
          canEquip && (
            <button
              type="button"
              className="is-primary"
              onClick={() => onEquip(item.id)}
            >
              Equip
            </button>
          )
        )}
        <button
          type="button"
          className={isConfirmingRemove ? "is-danger" : ""}
          onClick={handleRemove}
          onBlur={() => setIsConfirmingRemove(false)}
        >
          {isConfirmingRemove ? "Click again to remove" : "Remove"}
        </button>
      </div>

      <button
        type="button"
        className="item-detail-close"
        onClick={onClose}
        aria-label="Deselect"
      >
        ×
      </button>
    </footer>
  );
};

export default ItemDetailBar;
