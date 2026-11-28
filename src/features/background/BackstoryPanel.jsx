import { useState } from "react";
import AutoGrowTextarea from "./AutoGrowTextarea";
import { backstoryParagraphs } from "@/data/character/background";
import { defineSlice, useSlice } from "@/state/characterStore";
import { IS_BUILT_IN_CHARACTER } from "@/state/slices";

const MAX_LENGTH = 20_000;

const DEFAULT_BACKSTORY = IS_BUILT_IN_CHARACTER
  ? backstoryParagraphs.join("\n\n")
  : "";

// Saved as plain text; a blank line separates paragraphs.
const backstorySlice = defineSlice({
  key: "backstory",
  sanitize: (raw) =>
    typeof raw === "string" ? raw.slice(0, MAX_LENGTH) : DEFAULT_BACKSTORY,
});

const BackstoryPanel = () => {
  const [backstory, setBackstory] = useSlice(backstorySlice);
  const [isEditing, setIsEditing] = useState(false);

  const paragraphs = backstory
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <article className="panel backstory-panel">
      <header className="panel-header">
        <h2>Backstory</h2>
        <button
          type="button"
          className="backstory-edit-toggle"
          onClick={() => setIsEditing((value) => !value)}
          aria-pressed={isEditing}
        >
          {isEditing ? "Done" : "Edit"}
        </button>
      </header>

      {isEditing ? (
        <AutoGrowTextarea
          className="backstory-editor"
          value={backstory}
          onChange={(event) =>
            setBackstory(event.target.value.slice(0, MAX_LENGTH))
          }
          placeholder="Where they came from, and what set them on the road. Leave a blank line between paragraphs."
          aria-label="Backstory"
          autoFocus
        />
      ) : paragraphs.length > 0 ? (
        <div className="backstory-scroll">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      ) : (
        <p className="backstory-empty">
          No backstory yet — press Edit to write one.
        </p>
      )}
    </article>
  );
};

export default BackstoryPanel;
