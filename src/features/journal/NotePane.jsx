import { useState } from "react";
import Editor from "./Editor";

const PRESET_TAGS = [
  "Lore",
  "Quest",
  "NPC",
  "Location",
  "Item",
  "Combat",
  "Session",
  "Player",
];

const STATUS_LABEL = {
  saving: "Saving...",
  saved: "Saved",
  error: "Save failed - retry",
};

const TitleField = ({ value, onChange }) => (
  <div className="journal-title-input-wrap">
    <input
      type="text"
      className="journal-title-input"
      value={value}
      maxLength={200}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Untitled"
    />
  </div>
);

// Mirror the server's tag rules (server/journal.mjs). A tag it rejects fails
// the whole save, so the title and body would stop saving along with it.
const TAG_PATTERN = /^[a-zA-Z0-9 _-]{1,40}$/;
const MAX_TAGS = 20;

const tagProblem = (tag, tags) => {
  if (tags.length >= MAX_TAGS) {
    return `A note can have at most ${MAX_TAGS} tags.`;
  }
  if (!TAG_PATTERN.test(tag)) {
    return "Tags can only use letters, numbers, spaces, - and _.";
  }
  return null;
};

const TagField = ({ tags, onChange }) => {
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState(null);

  // Returns false when the tag was refused, so the draft can stay editable.
  const addTag = (tag) => {
    const trimmed = tag.trim();
    if (!trimmed || tags.includes(trimmed)) return true;
    const refusal = tagProblem(trimmed, tags);
    setProblem(refusal);
    if (refusal) return false;
    onChange([...tags, trimmed]);
    return true;
  };

  const removeTag = (tag) => {
    setProblem(null);
    onChange(tags.filter((existing) => existing !== tag));
  };

  const submit = (event) => {
    event.preventDefault();
    if (addTag(draft)) setDraft("");
  };

  return (
    <div className="journal-tag-input">
      <div className="journal-tag-row">
        {tags.map((tag) => (
          <span key={tag} className="journal-tag-chip is-active">
            {tag}
            <button
              type="button"
              className="journal-tag-remove"
              onClick={() => removeTag(tag)}
              aria-label={`Remove tag ${tag}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="journal-tag-presets">
        {PRESET_TAGS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`journal-tag-chip ${
              tags.includes(preset) ? "is-disabled" : ""
            }`}
            onClick={() => addTag(preset)}
            disabled={tags.includes(preset)}
          >
            + {preset}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="journal-tag-form">
        <input
          type="text"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setProblem(null);
          }}
          placeholder="Add custom tag..."
          aria-label="Custom tag"
          maxLength={40}
        />
        <button type="submit" disabled={!draft.trim()}>
          Add
        </button>
      </form>
      {problem ? (
        <p className="journal-tag-problem" role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
};

const SaveIndicator = ({ status, error, onRetry }) => {
  const label = STATUS_LABEL[status];
  if (!label) return <span className="journal-status" aria-live="polite" />;
  if (status === "error") {
    return (
      <button
        type="button"
        className={`journal-status journal-status-${status}`}
        onClick={onRetry}
        title={error || "Save failed"}
      >
        {label}
      </button>
    );
  }
  return (
    <span
      className={`journal-status journal-status-${status}`}
      aria-live="polite"
    >
      {label}
    </span>
  );
};

const VIEW_MODES = [
  { value: "edit", label: "Edit" },
  { value: "split", label: "Both" },
  { value: "preview", label: "Preview" },
];

const ViewToggle = ({ value, onChange }) => (
  <div
    className="journal-view-toggle"
    role="group"
    aria-label="Editor view mode"
  >
    {VIEW_MODES.map((mode) => (
      <button
        key={mode.value}
        type="button"
        className={value === mode.value ? "is-active" : ""}
        aria-pressed={value === mode.value}
        onClick={() => onChange(mode.value)}
      >
        {mode.label}
      </button>
    ))}
  </div>
);

const NotePane = ({ note, status, error, actions }) => {
  const [viewMode, setViewMode] = useState("split");

  if (!note) {
    return (
      <div className="journal-empty-pane">
        <p>Select a note from the sidebar, or press + New to start one.</p>
      </div>
    );
  }

  return (
    // Keyed on note.id so everything below remounts when switching notes:
    // the previous note's title doesn't flash for a frame, and its editor
    // scroll position and half-typed tag don't carry over to the next note.
    <article className="journal-note-view" key={note.id}>
      <header className="journal-note-header">
        <TitleField
          value={note.title}
          onChange={(value) => actions.setField(note.id, "title", value)}
        />
        <div className="journal-note-actions">
          <SaveIndicator
            status={status}
            error={error}
            onRetry={() => actions.retry(note.id)}
          />
          <ViewToggle value={viewMode} onChange={setViewMode} />
          <button
            type="button"
            className="journal-delete-button"
            onClick={() => actions.remove(note.id)}
          >
            Delete
          </button>
        </div>
      </header>

      <TagField
        tags={note.tags}
        onChange={(tags) => actions.setField(note.id, "tags", tags)}
      />

      <div className="journal-body">
        <Editor
          body={note.body}
          onChange={(value) => actions.setField(note.id, "body", value)}
          viewMode={viewMode}
        />
      </div>
    </article>
  );
};

export default NotePane;
