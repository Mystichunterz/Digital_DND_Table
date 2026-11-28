import { useEffect, useMemo, useState } from "react";

const SORT_OPTIONS = [
  { value: "updated", label: "Last modified" },
  { value: "created", label: "Date created" },
  { value: "title", label: "Title" },
];

const formatRelative = (iso) => {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diffMs < minute) return "just now";
  if (diffMs < hour) return `${Math.floor(diffMs / minute)}m ago`;
  if (diffMs < day) return `${Math.floor(diffMs / hour)}h ago`;
  if (diffMs < 7 * day) return `${Math.floor(diffMs / day)}d ago`;
  return new Date(iso).toLocaleDateString();
};

const matchesSearch = (note, query) => {
  if (!query) return true;
  const haystack =
    `${note.title}\n${note.tags.join(" ")}\n${note.body}`.toLowerCase();
  return haystack.includes(query);
};

// A cleared (or all-whitespace) title shows, and sorts, as "Untitled".
const displayTitle = (note) => note.title.trim() || "Untitled";

const sortNotes = (notes, sortBy) => {
  const copy = [...notes];
  if (sortBy === "title") {
    // Numeric, so "Session 2" comes before "Session 10".
    copy.sort((a, b) =>
      displayTitle(a).localeCompare(displayTitle(b), undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    );
  } else {
    copy.sort((a, b) => (b[sortBy] || "").localeCompare(a[sortBy] || ""));
  }
  return copy;
};

const Sidebar = ({ notes, selectedId, onSelect, onCreate, loading }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("updated");
  const [tagFilter, setTagFilter] = useState(null);

  const allTags = useMemo(() => {
    const set = new Set();
    for (const note of notes) {
      for (const tag of note.tags) set.add(tag);
    }
    return Array.from(set).sort();
  }, [notes]);

  // The filtered tag can disappear (the last note carrying it is retagged or
  // deleted), and with no tags left the filter row is not even rendered.
  // Fall back to "All" rather than leave an empty list nobody can reset.
  const activeTag =
    tagFilter !== null && allTags.includes(tagFilter) ? tagFilter : null;

  useEffect(() => {
    if (tagFilter !== null && activeTag === null) setTagFilter(null);
  }, [tagFilter, activeTag]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visible = useMemo(() => {
    let list = notes;
    if (activeTag) list = list.filter((n) => n.tags.includes(activeTag));
    if (normalizedQuery) {
      list = list.filter((n) => matchesSearch(n, normalizedQuery));
    }
    return sortNotes(list, sortBy);
  }, [notes, activeTag, normalizedQuery, sortBy]);

  return (
    <aside className="journal-sidebar">
      <div className="journal-sidebar-header">
        <h2>Journal</h2>
        <button type="button" className="journal-new-button" onClick={onCreate}>
          + New
        </button>
      </div>

      <div className="journal-search">
        <input
          type="search"
          className="journal-search-input"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && searchQuery) {
              event.preventDefault();
              setSearchQuery("");
            }
          }}
          placeholder="Search journal..."
          aria-label="Search journal entries"
        />
        {searchQuery ? (
          <button
            type="button"
            className="journal-search-clear"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
          >
            ×
          </button>
        ) : null}
      </div>

      <div className="journal-sort">
        <label>
          Sort
          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {allTags.length > 0 ? (
        <div className="journal-tag-filter">
          <button
            type="button"
            className={`journal-tag-chip ${
              activeTag === null ? "is-active" : ""
            }`}
            onClick={() => setTagFilter(null)}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`journal-tag-chip ${
                activeTag === tag ? "is-active" : ""
              }`}
              onClick={() => setTagFilter(activeTag === tag ? null : tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}

      {loading && notes.length === 0 ? (
        <div className="journal-loading" role="status" aria-live="polite">
          <span className="journal-spinner" aria-hidden="true" />
          <span className="journal-loading-label">Loading entries…</span>
        </div>
      ) : visible.length === 0 ? (
        <p className="journal-empty">
          {normalizedQuery || activeTag
            ? "No entries match."
            : "No entries yet. Press + New to begin."}
        </p>
      ) : (
        <ul className="journal-note-list" role="listbox">
          {visible.map((note) => (
            <li
              key={note.id}
              role="option"
              aria-selected={note.id === selectedId}
              className={`journal-note-row ${
                note.id === selectedId ? "is-selected" : ""
              }`}
              onClick={() => onSelect(note.id)}
            >
              <div className="journal-note-row-title">{displayTitle(note)}</div>
              <div className="journal-note-row-meta">
                {note.tags[0] ? (
                  <span className="journal-tag-chip is-mini">
                    {note.tags[0]}
                  </span>
                ) : null}
                <span className="journal-note-row-time">
                  {formatRelative(note.updated)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
};

export default Sidebar;
