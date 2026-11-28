import { useState } from "react";
import { downscaleImageFile } from "@/lib/images";
import { defineSlice, useSlice } from "@/state/characterStore";

const IMAGE_SLOTS = [
  { key: "background", label: "Background", maxDimension: 1280 },
  { key: "left", label: "Left", title: "Left character", maxDimension: 640 },
  { key: "right", label: "Right", title: "Right character", maxDimension: 640 },
];

const isDataUrl = (value) =>
  typeof value === "string" && value.startsWith("data:image/");

// The scene images are saved with the character (as downscaled data URLs),
// so the stage survives a reload.
const environmentSlice = defineSlice({
  key: "environment",
  sanitize: (raw) => {
    const source = raw && typeof raw === "object" ? raw : {};
    return Object.fromEntries(
      IMAGE_SLOTS.map((slot) => [
        slot.key,
        isDataUrl(source[slot.key]) ? source[slot.key] : null,
      ]),
    );
  },
});

const EnvironmentPanel = () => {
  const [images, setImages] = useSlice(environmentSlice);
  const [error, setError] = useState("");

  const hasAnyImage = IMAGE_SLOTS.some((slot) => images[slot.key]);

  const handleFile = (slot) => async (event) => {
    const file = event.target.files?.[0];
    // Let the same file be picked again later.
    event.target.value = "";
    if (!file) return;

    try {
      const { dataUrl } = await downscaleImageFile(file, slot.maxDimension);
      setImages((current) => ({ ...current, [slot.key]: dataUrl }));
      setError("");
    } catch {
      setError(`Could not read ${file.name}.`);
    }
  };

  const clearAll = () => {
    setImages(Object.fromEntries(IMAGE_SLOTS.map((slot) => [slot.key, null])));
    setError("");
  };

  return (
    <article className="panel environment-panel">
      <header className="panel-header environment-header">
        <h2>Environment</h2>

        <div className="environment-controls">
          {IMAGE_SLOTS.map((slot) => (
            <label
              key={slot.key}
              className={images[slot.key] ? "is-set" : ""}
              title={`Choose the ${(slot.title ?? slot.label).toLowerCase()} image`}
            >
              {slot.label}
              <input
                type="file"
                accept="image/*"
                aria-label={`${slot.title ?? slot.label} image`}
                onChange={handleFile(slot)}
              />
            </label>
          ))}
          {hasAnyImage && (
            <button
              type="button"
              className="environment-clear"
              onClick={clearAll}
              title="Remove all scene images"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      <div className="environment-stage">
        {images.background ? (
          <img
            src={images.background}
            alt="Environment background"
            className="environment-background"
          />
        ) : (
          <p className="environment-empty">
            {error || "Set the scene — add a background and character art."}
          </p>
        )}

        {images.left && (
          <img
            src={images.left}
            alt="Left character"
            className="environment-character environment-character-left"
          />
        )}

        {images.right && (
          <img
            src={images.right}
            alt="Right character"
            className="environment-character environment-character-right"
          />
        )}

        {error && images.background && (
          <p className="environment-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  );
};

export default EnvironmentPanel;
