import { afterEach, beforeEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { resetCharacterStoreForTests } from "@/state/characterStore";

// Every test starts with an empty, already-loaded character store that
// never writes to the network. A test that wants saved state calls
// resetCharacterStoreForTests({ document }) itself; one that wants to
// exercise loading passes { ready: false }.
beforeEach(() => {
  resetCharacterStoreForTests();
});

afterEach(() => {
  cleanup();
});
