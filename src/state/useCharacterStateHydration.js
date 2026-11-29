import { useLayoutEffect, useRef, useState } from "react";
import { useTrackHydration } from "./PersistenceStatusContext";
import {
  getCharacterDocument,
  isCharacterStoreReady,
  loadCharacterStore,
} from "./characterStore";

// Hands the saved character state to onHydrate once, then returns
// isHydrated = true. Callers only start persisting after that, so they
// never overwrite saved state they have not seen yet.
//
// The document comes from the shared character store, which loads it once
// per page. When it is already in memory (the normal case — the app shell
// waits for it) hydration happens before first paint, so panels never
// flash their defaults. isHydrated still flips when the server is down or
// nothing is saved; onHydrate is just not called.
//
// Prefer `useSlice` from ./characterStore for new code — this hook exists
// for panels that keep their own local copy of a slice.
export function useCharacterStateHydration(onHydrate) {
  const [isHydrated, setIsHydrated] = useState(false);

  // Latest callback without re-running the effect when it changes identity.
  const onHydrateRef = useRef(onHydrate);
  onHydrateRef.current = onHydrate;

  useLayoutEffect(() => {
    let isCancelled = false;

    const hydrate = () => {
      if (isCancelled) {
        return;
      }
      const saved = getCharacterDocument();
      if (Object.keys(saved).length > 0) {
        onHydrateRef.current(saved);
      }
      setIsHydrated(true);
    };

    if (isCharacterStoreReady()) {
      hydrate();
    } else {
      loadCharacterStore().then(hydrate);
    }

    return () => {
      isCancelled = true;
    };
  }, []);

  useTrackHydration(isHydrated);

  return isHydrated;
}
