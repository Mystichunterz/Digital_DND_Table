import { useEffect } from "react";
import {
  loadCharacterStore,
  useCharacterStoreStatus,
} from "@/state/characterStore";

// Holds the app back until the saved character state is in memory, so
// every panel can read its slice synchronously and nothing flashes its
// defaults first. On localhost this is a few milliseconds.
const CharacterStateGate = ({ children }) => {
  const { status } = useCharacterStoreStatus();

  useEffect(() => {
    loadCharacterStore();
  }, []);

  if (status !== "ready") {
    return (
      <div className="shell-loading" role="status" aria-live="polite">
        <span className="shell-loading-label">Loading saved state…</span>
      </div>
    );
  }

  return children;
};

export default CharacterStateGate;
