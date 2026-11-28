import { useRef, useState } from "react";
import ItemHoverPopup from "@/components/popups/ItemHoverPopup";
import SlotGlyph from "./SlotGlyph";

const RARITY_CLASS = {
  common: "is-rarity-common",
  uncommon: "is-rarity-uncommon",
  rare: "is-rarity-rare",
  veryRare: "is-rarity-very-rare",
  legendary: "is-rarity-legendary",
};

// One square of the inventory: a bag cell or an equipment slot, with or
// without an item in it. A filled tile can be selected (click), dragged,
// and shows the item's details on hover; any tile can be a drop target.
const SlotTile = ({
  item,
  slotId,
  slotLabel,
  size,
  equippedBy = null,
  popupPosition = "horizontal",
  isSelected = false,
  isDropTarget = false,
  onSelect,
  onActivate,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const tileRef = useRef(null);

  const className = [
    "slot-tile",
    item ? "is-filled" : "is-empty",
    size ? `is-size-${size}` : "is-size-flex",
    item ? (RARITY_CLASS[item.rarity] ?? "") : "",
    isSelected ? "is-selected" : "",
    isDropTarget ? "is-drop-target" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const dropProps = {
    onDragOver: (event) => {
      if (onDragOver?.(event)) {
        event.preventDefault();
      }
    },
    onDrop: (event) => {
      if (onDrop) {
        event.preventDefault();
        onDrop(event);
      }
    },
  };

  if (!item) {
    return (
      <div
        ref={tileRef}
        className={className}
        role="img"
        aria-label={`Empty ${slotLabel ?? "slot"}`}
        title={slotLabel}
        {...dropProps}
      >
        {slotId && <SlotGlyph slot={slotId} />}
      </div>
    );
  }

  return (
    <button
      ref={tileRef}
      type="button"
      className={className}
      aria-label={item.stack > 1 ? `${item.name}, ${item.stack}` : item.name}
      aria-pressed={isSelected}
      draggable={Boolean(onDragStart)}
      onClick={() => onSelect?.(item)}
      onDoubleClick={() => onActivate?.(item)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onDragStart={(event) => {
        setIsHovered(false);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", item.id);
        onDragStart?.(item);
      }}
      onDragEnd={onDragEnd}
      {...dropProps}
    >
      {item.icon ? (
        <img
          src={item.icon}
          alt=""
          className="slot-tile-icon"
          draggable={false}
        />
      ) : (
        <span className="slot-tile-fallback">{item.short ?? "??"}</span>
      )}
      {item.stack > 1 && <span className="slot-tile-stack">{item.stack}</span>}

      {(isHovered || isPinned) && (
        <ItemHoverPopup
          item={item}
          equippedBy={equippedBy}
          triggerRef={tileRef}
          onPinChange={setIsPinned}
          positionPreference={popupPosition}
        />
      )}
    </button>
  );
};

export default SlotTile;
