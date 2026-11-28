// Whole-app backup: every character's saved state, moodboard snapshots
// and journal notes in one JSON file.

export const BACKUP_URL = "/api/backup";

const readMessage = async (response, fallback) => {
  try {
    const payload = await response.json();
    if (typeof payload?.message === "string" && payload.message) {
      return payload.message;
    }
  } catch {
    // Not JSON — use the fallback.
  }
  return fallback;
};

// Sends a backup file's text to the server. Resolves to
// { characters, snapshots, notes } — how many of each were restored.
export const restoreBackup = async (fileText) => {
  let parsed;
  try {
    parsed = JSON.parse(fileText);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }

  const response = await fetch(`${BACKUP_URL}/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed),
  });

  if (!response.ok) {
    throw new Error(
      await readMessage(
        response,
        response.status === 413
          ? "That backup is too large to restore through the app."
          : `Restore failed (HTTP ${response.status}).`,
      ),
    );
  }

  const payload = await response.json();
  return payload?.restored ?? { characters: 0, snapshots: 0, notes: 0 };
};
