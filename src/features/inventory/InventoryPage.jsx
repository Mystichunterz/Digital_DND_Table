import { useMemo, useState } from "react";
import InventoryFilterBar from "./InventoryFilterBar";
import PaperDoll from "./PaperDoll";
import BagGrid from "./BagGrid";
import ItemDetailBar from "./ItemDetailBar";
import AddItemDialog from "./AddItemDialog";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import {
  EQUIPMENT_SLOTS,
  slotsForItem,
  useInventory,
  weaponProfile,
} from "@/state/inventory";
import "./inventory.scss";

const SLOT_LABELS = Object.fromEntries(
  EQUIPMENT_SLOTS.map((slot) => [slot.id, slot.label]),
);

const InventoryPage = () => {
  const {
    inventory,
    catalog,
    items,
    equippedIds,
    weight,
    equip,
    unequip,
    setQuantity,
    adjustQuantity,
    addItem,
  } = useInventory();
  const {
    sheet,
    modifiers,
    proficiencyBonus,
    carryingCapacity,
    armorClass,
    armorClassSources,
  } = useCharacterStats();

  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const [isAdding, setIsAdding] = useState(false);

  const isOffHandFree = !inventory.equipped.offHand;

  // Weapons show this character's own numbers in their hover popup.
  const displayItems = useMemo(
    () =>
      items.map((item) => {
        const profile = weaponProfile(item, {
          modifiers,
          proficiencyBonus,
          offHandFree: item.slot === "mainHand" && isOffHandFree,
        });
        if (!profile) return item;
        const type = profile.damageType
          ? ` ${profile.damageType[0].toUpperCase()}${profile.damageType.slice(1)}`
          : "";
        return {
          ...item,
          hero: {
            kind: "effect",
            headline: `${profile.damage}${type}`,
            formula: [
              `${profile.attack} to hit`,
              profile.range ? `Range ${profile.range}` : null,
            ]
              .filter(Boolean)
              .join(" · "),
          },
        };
      }),
    [items, modifiers, proficiencyBonus, isOffHandFree],
  );

  const itemById = useMemo(
    () => Object.fromEntries(displayItems.map((item) => [item.id, item])),
    [displayItems],
  );
  const bagItems = useMemo(
    () => displayItems.filter((item) => !equippedIds.has(item.id)),
    [displayItems, equippedIds],
  );

  const selectedItem = itemById[selectedId] ?? null;
  const draggedItem = itemById[draggedId] ?? null;
  const slotOf = (itemId) =>
    Object.keys(inventory.equipped).find(
      (slotId) => inventory.equipped[slotId] === itemId,
    ) ?? null;
  const selectedSlot = selectedItem ? slotOf(selectedItem.id) : null;

  const weaponContext = {
    modifiers,
    proficiencyBonus,
    offHandFree: isOffHandFree,
  };
  const offHandItem = catalog[inventory.equipped.offHand];
  const combat = {
    melee: weaponProfile(catalog[inventory.equipped.mainHand], weaponContext),
    // A thrown or fired weapon doesn't get bigger for a free off hand.
    ranged: weaponProfile(catalog[inventory.equipped.ranged], {
      ...weaponContext,
      offHandFree: false,
    }),
    offHandText: offHandItem
      ? offHandItem.acBonus
        ? `+${offHandItem.acBonus} AC`
        : offHandItem.name
      : null,
    armorClass,
    armorSources: armorClassSources,
  };

  const toggleSelect = (item) =>
    setSelectedId((current) => (current === item.id ? null : item.id));

  const handleRemove = (itemId) => {
    setQuantity(itemId, 0);
    setSelectedId(null);
  };

  const handleAdjust = (itemId, delta) => {
    const remaining = (inventory.quantities[itemId] ?? 0) + delta;
    adjustQuantity(itemId, delta);
    if (remaining <= 0) {
      setSelectedId(null);
    }
  };

  // Double-click: equip from the bag when the item has somewhere to go.
  const activateBagItem = (item) => {
    if (slotsForItem(item).length > 0) {
      equip(item.id);
    }
  };

  return (
    <section className="page inventory-page">
      <InventoryFilterBar
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        currentWeight={weight}
        maxWeight={carryingCapacity}
        onAddItem={() => setIsAdding(true)}
      />

      <div className="inventory-grid">
        <PaperDoll
          characterName={sheet.name}
          equipped={inventory.equipped}
          catalog={itemById}
          selectedId={selectedId}
          draggedItem={draggedItem}
          onSelect={toggleSelect}
          onUnequip={unequip}
          onEquipToSlot={(itemId, slotId) => {
            equip(itemId, slotId);
            setDraggedId(null);
          }}
          onDragStart={(item) => setDraggedId(item.id)}
          onDragEnd={() => setDraggedId(null)}
          combat={combat}
        />

        <div className="inventory-bag-column">
          <BagGrid
            items={bagItems}
            totalCount={bagItems.length}
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            selectedId={selectedId}
            isUnequipTarget={Boolean(draggedId) && equippedIds.has(draggedId)}
            onSelect={toggleSelect}
            onActivate={activateBagItem}
            onDragStart={(item) => setDraggedId(item.id)}
            onDragEnd={() => setDraggedId(null)}
            onDropUnequip={() => {
              const slotId = slotOf(draggedId);
              if (slotId) unequip(slotId);
              setDraggedId(null);
            }}
          />

          <ItemDetailBar
            item={selectedItem}
            equippedSlotLabel={selectedSlot ? SLOT_LABELS[selectedSlot] : null}
            canEquip={
              selectedItem ? slotsForItem(selectedItem).length > 0 : false
            }
            onEquip={equip}
            onUnequip={() => selectedSlot && unequip(selectedSlot)}
            onAdjust={handleAdjust}
            onSetQuantity={setQuantity}
            onRemove={handleRemove}
            onClose={() => setSelectedId(null)}
          />
        </div>
      </div>

      {isAdding && (
        <AddItemDialog onAdd={addItem} onClose={() => setIsAdding(false)} />
      )}
    </section>
  );
};

export default InventoryPage;
