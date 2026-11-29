import { useEffect, useRef, useState } from "react";
import AnchoredCard from "@/components/AnchoredCard";
import {
  CHARACTER_ID,
  DEFAULT_CHARACTER_ID,
  deleteCharacterState,
  listCharacters,
  putCharacterState,
  switchActiveCharacter,
} from "@/api/characterState";
import { BACKUP_URL, restoreBackup } from "@/api/backup";
import { SARIEL_SHEET } from "@/data/character/sheet";
import {
  flushCharacterStore,
  setCharacterStorePersistence,
} from "@/state/characterStore";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import NewCharacterDialog from "./NewCharacterDialog";
import { buildNewCharacterState, characterIdFromName } from "./newCharacter";
import "./character-menu.scss";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// The menu behind the button beside the character's name: switch
// character, create or delete one, and back everything up.
const CharacterMenu = () => {
  const { sheet } = useCharacterStats();
  const [isOpen, setIsOpen] = useState(false);
  const [saved, setSaved] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [status, setStatus] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const wrapperRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setIsConfirmingDelete(false);
      return undefined;
    }

    let isCancelled = false;
    setSaved(null);
    listCharacters()
      .then((list) => {
        if (!isCancelled) setSaved(list);
      })
      .catch(() => {
        if (!isCancelled) {
          setSaved([]);
          setStatus({
            kind: "error",
            text: "Couldn't reach the API server to list characters.",
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen]);

  // The built-in character is always offered, even before anything of
  // hers has been saved.
  const others = (saved ?? []).filter(
    (entry) => entry.id !== DEFAULT_CHARACTER_ID,
  );
  const builtIn = (saved ?? []).find(
    (entry) => entry.id === DEFAULT_CHARACTER_ID,
  );
  const rows = [
    { id: DEFAULT_CHARACTER_ID, name: builtIn?.name ?? SARIEL_SHEET.name },
    ...others.map((entry) => ({ id: entry.id, name: entry.name ?? entry.id })),
  ].map((row) =>
    row.id === CHARACTER_ID
      ? { ...row, name: sheet.name, isActive: true }
      : row,
  );
  if (!rows.some((row) => row.isActive)) {
    // Created this session and not saved yet.
    rows.push({ id: CHARACTER_ID, name: sheet.name, isActive: true });
  }

  const fail = (error) => {
    setIsBusy(false);
    setStatus({
      kind: "error",
      text: error instanceof Error ? error.message : "Something went wrong.",
    });
  };

  const switchTo = async (characterId) => {
    if (characterId === CHARACTER_ID || isBusy) return;
    setIsBusy(true);
    await flushCharacterStore();
    switchActiveCharacter(characterId);
  };

  const createCharacter = async ({ name, classId }) => {
    setIsBusy(true);
    try {
      const characterId = characterIdFromName(
        name,
        rows.map((row) => row.id),
      );
      await putCharacterState(
        characterId,
        buildNewCharacterState({ name, classId }),
      );
      await flushCharacterStore();
      switchActiveCharacter(characterId);
    } catch (error) {
      setIsCreating(false);
      fail(error);
    }
  };

  const deleteActive = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      return;
    }
    setIsBusy(true);
    // Nothing may save this character again once it is gone.
    setCharacterStorePersistence(false);
    try {
      await deleteCharacterState(CHARACTER_ID);
      switchActiveCharacter(DEFAULT_CHARACTER_ID);
    } catch (error) {
      setCharacterStorePersistence(true);
      fail(error);
    }
  };

  const exportBackup = async () => {
    await flushCharacterStore();
    // The response is an attachment, so this downloads without leaving
    // the page.
    window.location.assign(BACKUP_URL);
  };

  const importBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsBusy(true);
    setStatus({ kind: "info", text: `Restoring ${file.name}…` });
    // What is on screen is about to be replaced; don't let it save over
    // the restored copy on the way out.
    setCharacterStorePersistence(false);
    try {
      const restored = await restoreBackup(await file.text());
      setStatus({
        kind: "info",
        text: `Restored ${plural(restored.characters, "character")}, ${plural(restored.snapshots, "snapshot")} and ${plural(restored.notes, "note")}. Reloading…`,
      });
      setTimeout(() => window.location.reload(), 1200);
    } catch (error) {
      setCharacterStorePersistence(true);
      fail(error);
    }
  };

  return (
    <div className="character-menu" ref={wrapperRef}>
      <button
        type="button"
        className={
          isOpen ? "character-menu-toggle is-active" : "character-menu-toggle"
        }
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label="Characters and backup"
        title="Characters and backup"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6.5h16v2H4zm0 4.5h16v2H4zm0 4.5h16v2H4z" />
        </svg>
      </button>

      {isOpen && (
        <AnchoredCard
          anchorRef={wrapperRef}
          onDismiss={() => {
            if (!isCreating) setIsOpen(false);
          }}
          align="left"
          className="character-menu-card"
          role="dialog"
          aria-label="Characters and backup"
        >
          <section className="character-menu-section">
            <h3>Characters</h3>
            <ul className="character-menu-list">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className={
                      row.isActive
                        ? "character-menu-row is-active"
                        : "character-menu-row"
                    }
                    onClick={() => switchTo(row.id)}
                    disabled={isBusy || row.isActive}
                    aria-current={row.isActive ? "true" : undefined}
                  >
                    <span>{row.name}</span>
                    {row.isActive && <small>Playing</small>}
                  </button>
                </li>
              ))}
              {saved === null && (
                <li className="character-menu-loading">Loading…</li>
              )}
            </ul>

            <div className="character-menu-actions">
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                disabled={isBusy}
              >
                + New character
              </button>
              {CHARACTER_ID !== DEFAULT_CHARACTER_ID && (
                <button
                  type="button"
                  className={isConfirmingDelete ? "is-danger" : ""}
                  onClick={deleteActive}
                  onBlur={() => setIsConfirmingDelete(false)}
                  disabled={isBusy}
                >
                  {isConfirmingDelete
                    ? `Click again to delete ${sheet.name}`
                    : "Delete this character"}
                </button>
              )}
            </div>
            <p className="character-menu-note">
              Each character has their own sheet, hit points, inventory and
              boards. The ability list and the journal are shared.
            </p>
          </section>

          <section className="character-menu-section">
            <h3>Backup</h3>
            <div className="character-menu-actions">
              <button type="button" onClick={exportBackup} disabled={isBusy}>
                Export everything…
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
              >
                Restore from a file…
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="character-menu-file"
                onChange={importBackup}
              />
            </div>
            <p className="character-menu-note">
              One file with every character, moodboard snapshot and journal
              note. Restoring replaces the characters and notes in the file and
              leaves the rest alone.
            </p>
          </section>

          {status && (
            <p
              className={`character-menu-status is-${status.kind}`}
              role="status"
            >
              {status.text}
            </p>
          )}
        </AnchoredCard>
      )}

      {isCreating && (
        <NewCharacterDialog
          isBusy={isBusy}
          onCreate={createCharacter}
          onClose={() => setIsCreating(false)}
        />
      )}
    </div>
  );
};

export default CharacterMenu;
