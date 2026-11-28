import Sariel_PFP from "@/assets/layout/left_display/sariel_pfp.webp";
import { EQUIPMENT_SLOTS, slotsForItem } from "@/state/inventory";
import { IS_BUILT_IN_CHARACTER } from "@/state/slices";
import SlotTile from "./SlotTile";
import CombatReadout from "./CombatReadout";

const LEFT_RAIL = ["head", "chest", "gloves", "boots", "cloak"];
const RIGHT_RAIL = ["amulet", "ring1", "ring2", "trinket"];
const SLOT_LABELS = Object.fromEntries(
  EQUIPMENT_SLOTS.map((slot) => [slot.id, slot.label]),
);

const PORTRAIT = IS_BUILT_IN_CHARACTER ? Sariel_PFP : null;

// What the character is wearing: armour and accessory slots either side
// of the portrait, weapons and the combat numbers underneath.
const PaperDoll = ({
  characterName,
  equipped,
  catalog,
  selectedId,
  draggedItem,
  onSelect,
  onUnequip,
  onEquipToSlot,
  onDragStart,
  onDragEnd,
  combat,
}) => {
  const droppableSlots = draggedItem ? slotsForItem(draggedItem) : [];

  const renderSlot = (slotId, size = "small") => {
    const item = catalog[equipped[slotId]] ?? null;
    const canDrop = droppableSlots.includes(slotId);

    return (
      <SlotTile
        key={slotId}
        slotId={slotId}
        slotLabel={SLOT_LABELS[slotId]}
        size={size}
        item={item}
        equippedBy={item ? characterName : null}
        isSelected={Boolean(item) && item.id === selectedId}
        isDropTarget={canDrop}
        onSelect={onSelect}
        onActivate={() => onUnequip(slotId)}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={() => canDrop}
        onDrop={
          canDrop ? () => onEquipToSlot(draggedItem.id, slotId) : undefined
        }
      />
    );
  };

  return (
    <article className="panel inventory-doll-panel">
      <div className="doll-stage">
        <div className="doll-rail is-left" aria-label="Armour slots">
          {LEFT_RAIL.map((slotId) => renderSlot(slotId))}
        </div>

        <div className="doll-portrait" aria-hidden="true">
          {PORTRAIT ? (
            <img src={PORTRAIT} alt="" className="doll-portrait-image" />
          ) : (
            <span className="doll-portrait-placeholder">{characterName}</span>
          )}
        </div>

        <div className="doll-rail is-right" aria-label="Accessory slots">
          {RIGHT_RAIL.map((slotId) => renderSlot(slotId))}
        </div>
      </div>

      <CombatReadout
        combat={combat}
        mainHandTile={renderSlot("mainHand", "large")}
        offHandTile={renderSlot("offHand", "large")}
        rangedTile={renderSlot("ranged", "large")}
      />
    </article>
  );
};

export default PaperDoll;
