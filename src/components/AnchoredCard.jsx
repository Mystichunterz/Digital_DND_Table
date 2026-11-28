import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";

const VIEWPORT_MARGIN = 10;
const ANCHOR_GAP = 7;

// A drop-down card attached to a button. It renders at the top of the
// document, so the panels around the button (which clip their overflow)
// can't cut it off, and it keeps itself inside the window: it opens below
// the anchor, flips above when there is more room there, and scrolls
// internally rather than running off screen.
//
// Closes on Esc and on a click anywhere outside the card and its anchor.
const AnchoredCard = ({
  anchorRef,
  onDismiss,
  align = "right",
  className = "",
  children,
  ...props
}) => {
  const cardRef = useRef(null);
  const [position, setPosition] = useState(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useLayoutEffect(() => {
    const place = () => {
      const anchor = anchorRef.current;
      const card = cardRef.current;
      if (!anchor || !card) return;

      const rect = anchor.getBoundingClientRect();
      const width = card.offsetWidth;
      const naturalHeight = card.scrollHeight;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const roomBelow =
        viewportHeight - rect.bottom - ANCHOR_GAP - VIEWPORT_MARGIN;
      const roomAbove = rect.top - ANCHOR_GAP - VIEWPORT_MARGIN;
      const openAbove = naturalHeight > roomBelow && roomAbove > roomBelow;
      const maxHeight = Math.max(120, openAbove ? roomAbove : roomBelow);
      const height = Math.min(naturalHeight, maxHeight);

      const preferredLeft = align === "left" ? rect.left : rect.right - width;
      const left = Math.max(
        VIEWPORT_MARGIN,
        Math.min(preferredLeft, viewportWidth - width - VIEWPORT_MARGIN),
      );
      const top = openAbove
        ? rect.top - ANCHOR_GAP - height
        : rect.bottom + ANCHOR_GAP;

      setPosition({ top, left, maxHeight });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchorRef, align]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      const target = event.target;
      if (cardRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onDismissRef.current?.();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onDismissRef.current?.();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [anchorRef]);

  return ReactDOM.createPortal(
    <div
      {...props}
      ref={cardRef}
      className={`anchored-card ${className}`.trim()}
      style={{
        position: "fixed",
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        maxHeight: position?.maxHeight,
        visibility: position ? "visible" : "hidden",
      }}
    >
      {children}
    </div>,
    document.body,
  );
};

export default AnchoredCard;
