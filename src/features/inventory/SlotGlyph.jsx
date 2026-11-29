// Faint silhouettes that mark what each empty equipment slot is for.
const PATHS = {
  head: "M5 14a7 7 0 0 1 14 0v5h-4v-4H9v4H5z",
  chest: "M8 4l4 2 4-2 3.5 3-2 3.2V20h-11v-9.8L4.5 7z",
  gloves:
    "M8 21v-6l-2.2-3.4 1.6-1.1L9.5 13V5.5h2V11h1V4.5h2V11h1V6.5h2V15L16 21z",
  boots: "M8 3.5h5.5v9l5.5 3.2V20H8z",
  cloak: "M12 3.5l5 3L19.5 20h-15L7 6.5z",
  amulet:
    "M5.5 4h1.8c.3 4.6 2 7.3 4.7 8.6 2.700-1.300 4.400-4 4.700-8.600h1.800c-.300 5-2.200 8.300-5.400 10.100A3.200 3.200 0 1 1 10.900 14.100C7.700 12.300 5.800 9 5.500 4z",
  ring1:
    "M9.500 4.500L12 2.500l2.500 2-1.600 2.900a6.500 6.500 0 1 1-1.800 0zM12 9.500a4.300 4.300 0 1 0 0 8.600 4.300 4.300 0 0 0 0-8.600z",
  trinket:
    "M12 3l2.600 5.600 6.100.700-4.500 4.200 1.200 6-5.400-3-5.400 3 1.200-6L3.300 9.300l6.100-.700z",
  mainHand:
    "M19 3l2 2-9.500 9.500 1.500 1.500-1.400 1.400-1.500-1.500-3.600 3.600-2-2 3.600-3.600-1.500-1.500 1.400-1.400 1.500 1.500z",
  offHand: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",
  ranged:
    "M5 3.500c9.500 1 14.500 7 15.500 16.500h-2C17.500 12 13.500 7 5 5.500zM5.300 3.800L20.200 19.700l-1.100 1L4.200 4.800z",
};

PATHS.ring2 = PATHS.ring1;

const SlotGlyph = ({ slot }) => {
  const path = PATHS[slot];
  if (!path) return null;

  return (
    <svg
      className="slot-tile-glyph"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={path} fillRule="evenodd" />
    </svg>
  );
};

export default SlotGlyph;
