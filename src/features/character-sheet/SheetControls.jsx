import { Suspense, lazy, useState } from "react";
import { canLevelUp } from "@/lib/rules/levelUp";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import "./sheet-controls.scss";

// Both dialogs are opened rarely, so they load on first use.
const LevelUpDialog = lazy(() => import("./LevelUpDialog"));
const SheetEditorDialog = lazy(() => import("./SheetEditorDialog"));

// The two buttons under the class lines in the sidebar.
const SheetControls = () => {
  const { sheet, totalLevel } = useCharacterStats();
  const [openDialog, setOpenDialog] = useState(null);
  const close = () => setOpenDialog(null);

  return (
    <div className="sheet-controls">
      <button
        type="button"
        className="sheet-control is-level-up"
        onClick={() => setOpenDialog("level-up")}
        title={
          canLevelUp(sheet)
            ? `Advance to level ${totalLevel + 1}`
            : "Level history"
        }
      >
        Level Up
      </button>
      <button
        type="button"
        className="sheet-control"
        onClick={() => setOpenDialog("edit")}
        title="Edit classes, ability scores, proficiencies and more"
      >
        Edit Sheet
      </button>

      <Suspense fallback={null}>
        {openDialog === "level-up" && <LevelUpDialog onClose={close} />}
        {openDialog === "edit" && <SheetEditorDialog onClose={close} />}
      </Suspense>
    </div>
  );
};

export default SheetControls;
