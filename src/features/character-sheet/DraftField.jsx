import { useEffect, useState } from "react";

// A text or number input that edits a local draft and commits valid values
// as they are typed. An invalid draft (an empty name, a non-number) stays
// in the box while it has focus and snaps back to the saved value on blur,
// so a field can be cleared and retyped without the old value fighting
// back mid-edit.
const DraftField = ({
  value,
  onCommit,
  type = "text",
  parse = (text) => text,
  isValid = () => true,
  ...inputProps
}) => {
  const [draft, setDraft] = useState(String(value ?? ""));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value ?? ""));
    }
  }, [value, isFocused]);

  const handleChange = (event) => {
    const text = event.target.value;
    setDraft(text);
    const parsed = parse(text);
    if (isValid(parsed, text)) {
      onCommit(parsed);
    }
  };

  return (
    <input
      {...inputProps}
      type={type}
      value={draft}
      onChange={handleChange}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        setDraft(String(value ?? ""));
      }}
    />
  );
};

export default DraftField;
