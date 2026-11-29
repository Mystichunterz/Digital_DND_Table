import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import multer from "multer";
import { badRequest, statusForError } from "./errors.mjs";
import { createSerialQueue, isPathInside, writeFileAtomic } from "./utils.mjs";

const VALID_CATEGORIES = new Set([
  "common",
  "paladin",
  "items",
  "passives",
  "custom",
]);
const VALID_SECTIONS = new Set(["mobility", "offense", "support"]);
const VALID_KINDS = new Set(["action", "bonus", "reaction", "utility"]);
const VALID_TIERS = new Set(["C", "I", "II", "III", "IV", "V"]);
const VALID_TONES = new Set([
  "steel",
  "red",
  "gold",
  "blue",
  "purple",
  "green",
  "neutral",
]);
const VALID_ICON_GROUPS = new Set([
  "common",
  "weapons",
  "spells",
  "items",
  "passives",
  "custom",
]);
const VALID_ICON_EXTENSIONS = new Set([".webp", ".png", ".jpg", ".jpeg"]);
const VALID_ICON_MIME_TYPES = new Set([
  "image/webp",
  "image/png",
  "image/jpeg",
]);

// The fields the Asset Manager form edits. Manifest entries also carry
// hand-authored ones (rolls, description, damageRows, ...) that never pass
// through the API and must survive it.
const EDITABLE_ABILITY_FIELDS = new Set([
  "id",
  "name",
  "short",
  "category",
  "section",
  "kind",
  "tier",
  "tone",
  "keybind",
  "icon",
]);

const withForwardSlashes = (value) => value.split(path.sep).join("/");

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const sanitizeFileNameStem = (rawName) => {
  const normalized = rawName
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_.-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || "icon";
};

const sanitizeAbilityId = (rawId) =>
  rawId
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

const normalizeIconKey = (iconKey) => iconKey.replace(/\\/g, "/").trim();

const validateAbilityShape = (rawAbility) => {
  if (!rawAbility || typeof rawAbility !== "object") {
    throw badRequest("Ability must be an object.");
  }

  const id = sanitizeAbilityId(String(rawAbility.id ?? ""));
  const name = String(rawAbility.name ?? "").trim();
  const short = String(rawAbility.short ?? "").trim();
  const category = String(rawAbility.category ?? "").trim();
  const section = String(rawAbility.section ?? "").trim();
  const kind = String(rawAbility.kind ?? "").trim();
  const tier = String(rawAbility.tier ?? "").trim();
  const tone = String(rawAbility.tone ?? "").trim();
  const keybind = String(rawAbility.keybind ?? "").trim();
  const icon = rawAbility.icon ? normalizeIconKey(String(rawAbility.icon)) : "";

  if (!id) throw badRequest("Ability id is required.");
  if (!name) throw badRequest("Ability name is required.");
  if (!short) throw badRequest("Ability short label is required.");
  if (!VALID_CATEGORIES.has(category))
    throw badRequest(`Invalid category: ${category}`);
  if (!VALID_SECTIONS.has(section))
    throw badRequest(`Invalid section: ${section}`);
  if (!VALID_KINDS.has(kind)) throw badRequest(`Invalid kind: ${kind}`);
  if (!VALID_TIERS.has(tier)) throw badRequest(`Invalid tier: ${tier}`);
  if (!VALID_TONES.has(tone)) throw badRequest(`Invalid tone: ${tone}`);

  if (icon) {
    if (icon.startsWith("/") || icon.includes("..")) {
      throw badRequest("Invalid icon path.");
    }
  }

  return {
    id,
    name,
    short,
    category,
    section,
    kind,
    tier,
    tone,
    ...(keybind ? { keybind } : {}),
    ...(icon ? { icon } : {}),
  };
};

const uneditableFieldsOf = (storedAbility) =>
  Object.fromEntries(
    Object.entries(storedAbility).filter(
      ([field]) => !EDITABLE_ABILITY_FIELDS.has(field),
    ),
  );

const storedAbilityId = (storedAbility) =>
  isPlainObject(storedAbility)
    ? sanitizeAbilityId(String(storedAbility.id ?? ""))
    : "";

const manifestVersion = (rawVersion) => {
  const version = Number(rawVersion ?? 1);

  return Number.isFinite(version) ? version : 1;
};

const serializeManifest = (manifest) =>
  `${JSON.stringify(manifest, null, 2)}\n`;

// Writes under the first free name: stem.ext, stem-2.ext, stem-3.ext, ...
// The exclusive flag makes the existence check and the write a single step,
// so simultaneous uploads cannot overwrite each other.
const writeUnderFreeName = async (directoryPath, stem, extension, content) => {
  for (let counter = 1; ; counter += 1) {
    const fileName =
      counter === 1 ? `${stem}${extension}` : `${stem}-${counter}${extension}`;

    try {
      await fs.writeFile(path.join(directoryPath, fileName), content, {
        flag: "wx",
      });
      return fileName;
    } catch (error) {
      if (error.code !== "EEXIST") {
        throw error;
      }
    }
  }
};

export const createAssetManagerStore = ({
  manifestPath,
  assetRoot,
  logger = console,
}) => {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: 50,
      fileSize: 5 * 1024 * 1024,
    },
    fileFilter: (request, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();

      if (
        !VALID_ICON_EXTENSIONS.has(extension) ||
        !VALID_ICON_MIME_TYPES.has(file.mimetype)
      ) {
        callback(badRequest(`Unsupported image type for ${file.originalname}`));
        return;
      }

      callback(null, true);
    },
  });

  // The manifest exactly as it is on disk, unknown fields and all.
  const readManifestFile = async () => {
    const parsed = JSON.parse(await fs.readFile(manifestPath, "utf8"));

    return isPlainObject(parsed) ? parsed : {};
  };

  // The manifest as the Asset Manager sees it: editable fields only, minus
  // the entries that fail validation.
  const readManifest = async () => {
    const parsed = await readManifestFile();
    const rawAbilities = Array.isArray(parsed.abilities)
      ? parsed.abilities
      : [];

    const abilities = [];
    for (const candidate of rawAbilities) {
      try {
        abilities.push(validateAbilityShape(candidate));
      } catch (error) {
        const id = candidate?.id ?? "<unknown>";
        logger.warn(
          `[asset-manager-api] dropping malformed ability "${id}": ${
            error instanceof Error ? error.message : "unknown error"
          }`,
        );
      }
    }

    return {
      version: manifestVersion(parsed.version),
      abilities,
    };
  };

  const writeManifest = (manifest) =>
    writeFileAtomic(manifestPath, serializeManifest(manifest));

  // A save is a read-modify-write of one file, so saves run one at a time.
  const runExclusive = createSerialQueue();

  // Adds the (already validated) ability to the manifest file, or replaces
  // the editable fields of the entry with the same id. Everything else is
  // written back as it was: the other entries, including ones the API
  // considers malformed, and the fields the form does not edit.
  const saveAbility = (ability) =>
    runExclusive(async () => {
      const manifest = await readManifestFile();
      const abilities = Array.isArray(manifest.abilities)
        ? [...manifest.abilities]
        : [];
      const existingIndex = abilities.findIndex(
        (candidate) => storedAbilityId(candidate) === ability.id,
      );

      if (existingIndex === -1) {
        abilities.push(ability);
      } else {
        abilities[existingIndex] = {
          ...ability,
          ...uneditableFieldsOf(abilities[existingIndex]),
        };
      }

      await writeManifest({
        ...manifest,
        version: manifestVersion(manifest.version),
        abilities,
      });

      return existingIndex === -1 ? "created" : "updated";
    });

  const getAllIconKeys = async () => {
    const collected = [];

    const walk = async (directoryPath) => {
      const entries = await fs.readdir(directoryPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(directoryPath, entry.name);

        if (entry.isDirectory()) {
          await walk(fullPath);
          continue;
        }

        const extension = path.extname(entry.name).toLowerCase();

        if (!VALID_ICON_EXTENSIONS.has(extension)) {
          continue;
        }

        const relativeKey = withForwardSlashes(
          path.relative(assetRoot, fullPath),
        );
        collected.push(relativeKey);
      }
    };

    await walk(assetRoot);
    collected.sort((a, b) => a.localeCompare(b));

    return collected;
  };

  const ensureManifestExists = () => {
    fsSync.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fsSync.mkdirSync(assetRoot, { recursive: true });

    if (!fsSync.existsSync(manifestPath)) {
      fsSync.writeFileSync(
        manifestPath,
        serializeManifest({ version: 1, abilities: [] }),
        "utf8",
      );
    }
  };

  const validateAbilityPayload = async (rawAbility) => {
    const shape = validateAbilityShape(rawAbility);

    if (shape.icon) {
      const iconAbsolutePath = path.resolve(assetRoot, shape.icon);

      if (!isPathInside(assetRoot, iconAbsolutePath)) {
        throw badRequest("Icon path escapes assets directory.");
      }

      const iconStats = await fs.stat(iconAbsolutePath).catch(() => null);

      if (!iconStats?.isFile()) {
        throw badRequest(`Icon file not found: ${shape.icon}`);
      }
    }

    return shape;
  };

  return {
    assetRoot,
    upload,
    readManifest,
    saveAbility,
    getAllIconKeys,
    ensureManifestExists,
    validateAbilityPayload,
  };
};

export const registerAssetManagerRoutes = (
  app,
  {
    assetRoot,
    upload,
    readManifest,
    saveAbility,
    getAllIconKeys,
    validateAbilityPayload,
  },
) => {
  const parseIconUpload = upload.array("icons");

  // multer and the multipart parser beneath it only fail because of the
  // request (limits, the file filter, broken framing), so whatever they
  // raise without a client-error status of its own becomes a 400.
  const receiveIcons = (request, response, next) => {
    parseIconUpload(request, response, (error) => {
      if (error && statusForError(error) >= 500) {
        next(badRequest(error.message || "Malformed upload."));
        return;
      }

      next(error);
    });
  };

  app.get("/api/asset-manager/manifest", async (request, response, next) => {
    try {
      const manifest = await readManifest();
      response.json(manifest);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/asset-manager/icons", async (request, response, next) => {
    try {
      const icons = await getAllIconKeys();
      response.json({ icons });
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/asset-manager/upload-icons",
    receiveIcons,
    async (request, response, next) => {
      try {
        // There is no body at all when the request was not multipart.
        const targetGroup = String(request.body?.group ?? "").trim();

        if (!VALID_ICON_GROUPS.has(targetGroup)) {
          response.status(400).json({
            message:
              "Invalid icon group. Use common, weapons, spells, items, passives, or custom.",
          });
          return;
        }

        const files = Array.isArray(request.files) ? request.files : [];

        if (files.length === 0) {
          response.status(400).json({
            message: "No files uploaded.",
          });
          return;
        }

        const destinationDirectory = path.join(assetRoot, targetGroup);
        await fs.mkdir(destinationDirectory, { recursive: true });

        const uploaded = [];

        for (const file of files) {
          // Strip the extension as the client spelled it (path.basename
          // compares case-sensitively), then store it lowercased.
          const originalExtension = path.extname(file.originalname);
          const baseName = sanitizeFileNameStem(
            path.basename(file.originalname, originalExtension),
          );
          const fileName = await writeUnderFreeName(
            destinationDirectory,
            baseName,
            originalExtension.toLowerCase(),
            file.buffer,
          );

          uploaded.push({
            fileName,
            iconKey: withForwardSlashes(path.join(targetGroup, fileName)),
          });
        }

        response.json({
          uploaded,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  app.post("/api/asset-manager/abilities", async (request, response, next) => {
    try {
      const validatedAbility = await validateAbilityPayload(request.body);
      const mode = await saveAbility(validatedAbility);

      response.json({
        mode,
        ability: validatedAbility,
      });
    } catch (error) {
      next(error);
    }
  });
};
