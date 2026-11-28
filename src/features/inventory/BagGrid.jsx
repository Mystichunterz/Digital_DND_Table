import { useMemo } from "react";
import SlotTile from "./SlotTile";

// Empty cells shown after the items so the bag reads as a bag; more rows
// are added once it is nearly full.
const MIN_CELLS = 40;
const CELLS_PER_ROW = 8;

const BagGrid = ({
  items = [],
  totalCount,
  activeCategory = "All",
  searchQuery = "",
  selectedId,
  isUnequipTarget,
  onSelect,
  onActivate,
  onDragStart,
  onDragEnd,
  onDropUnequip,
}) => {
  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) {
        return false;
      }
      if (query && !item.name.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [items, activeCategory, searchQuery]);

  const isFiltering = activeCategory !== "All" || searchQuery.trim() !== "";
  const cellCount = Math.max(
    MIN_CELLS,
    Math.ceil((filtered.length + 1) / CELLS_PER_ROW) * CELLS_PER_ROW,
  );
  const padding = cellCount - filtered.length;

  return (
    <article
      className={
        isUnequipTarget
          ? "panel inventory-bag-panel is-drop-target"
          : "panel inventory-bag-panel"
      }
      onDragOver={(event) => {
        if (isUnequipTarget) event.preventDefault();
      }}
      onDrop={(event) => {
        if (isUnequipTarget) {
          event.preventDefault();
          onDropUnequip();
        }
      }}
    >
      <header className="panel-header">
        <h2>Bag</h2>
        <span className="bag-capacity-readout">
          {isFiltering
            ? `${filtered.length} of ${totalCount} shown`
            : `${totalCount} item${totalCount === 1 ? "" : "s"}`}
        </span>
      </header>

      {isFiltering && filtered.length === 0 ? (
        <p className="bag-empty">Nothing in the bag matches.</p>
      ) : (
        <div className="bag-grid" aria-label="Bag contents">
          {filtered.map((item) => (
            <SlotTile
              key={item.id}
              item={item}
              isSelected={item.id === selectedId}
              onSelect={onSelect}
              onActivate={onActivate}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
          {Array.from({ length: padding }).map((_, index) => (
            <SlotTile key={`empty-${index}`} slotLabel="bag slot" />
          ))}
        </div>
      )}
    </article>
  );
};

export default BagGrid;
