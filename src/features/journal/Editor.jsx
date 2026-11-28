import ReactMarkdown from "react-markdown";

// A link in a note would otherwise navigate this tab away from the app.
const MARKDOWN_COMPONENTS = {
  // eslint-disable-next-line no-unused-vars
  a: ({ node, children, ...props }) => (
    <a {...props} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
};

const Editor = ({ body, onChange, viewMode }) => {
  const showEditor = viewMode !== "preview";
  const showPreview = viewMode !== "edit";
  return (
    <div className={`journal-editor-split is-${viewMode}`}>
      {showEditor ? (
        <textarea
          className="journal-editor"
          value={body}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Begin your entry..."
          spellCheck
        />
      ) : null}
      {showPreview ? (
        <div className="journal-rendered">
          <ReactMarkdown components={MARKDOWN_COMPONENTS}>
            {body || "_Empty note._"}
          </ReactMarkdown>
        </div>
      ) : null}
    </div>
  );
};

export default Editor;
