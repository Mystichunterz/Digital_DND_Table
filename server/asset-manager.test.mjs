// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startTestServer } from "./test-utils.mjs";

const MANIFEST = "/api/asset-manager/manifest";
const ICONS = "/api/asset-manager/icons";
const ABILITIES = "/api/asset-manager/abilities";
const UPLOAD = "/api/asset-manager/upload-icons";

// What the manifest looks like in the real repo: besides the fields the
// Asset Manager form edits, entries carry hand-authored ones.
const DASH = {
  id: "dash",
  name: "Dash",
  short: "DA",
  category: "common",
  section: "mobility",
  kind: "action",
  tier: "I",
  tone: "steel",
  keybind: "Z",
  icon: "common/Dash.webp",
  class: "common",
  spellbookRow: "common-action",
  description: "Double your movement speed.",
  rolls: [{ label: "Speed", value: "x2" }],
};
const SMITE = {
  id: "smite",
  name: "Divine Smite",
  short: "DS",
  category: "paladin",
  section: "offense",
  kind: "action",
  tier: "II",
  tone: "gold",
};
// Fails validation: "sorcerer" is not a category the API knows.
const TWINNED = {
  id: "twinned",
  name: "Twinned Spell",
  short: "TW",
  category: "sorcerer",
  section: "support",
  kind: "utility",
  tier: "I",
  tone: "purple",
  description: "Target a second creature.",
};

const EDITABLE_DASH = {
  id: "dash",
  name: "Dash",
  short: "DA",
  category: "common",
  section: "mobility",
  kind: "action",
  tier: "I",
  tone: "steel",
  keybind: "Z",
  icon: "common/Dash.webp",
};

const VALID_ABILITY = {
  id: "guiding-bolt",
  name: "Guiding Bolt",
  short: "GB",
  category: "custom",
  section: "offense",
  kind: "action",
  tier: "I",
  tone: "gold",
};

const seedCatalog = async ({ manifestPath, assetRoot }) => {
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });
  await fs.writeFile(
    manifestPath,
    `${JSON.stringify(
      { version: 3, note: "hand-edited", abilities: [DASH, TWINNED, SMITE] },
      null,
      2,
    )}\n`,
    "utf8",
  );

  await fs.mkdir(path.join(assetRoot, "common"), { recursive: true });
  await fs.mkdir(path.join(assetRoot, "spells", "fire"), { recursive: true });
  await fs.writeFile(path.join(assetRoot, "common", "Dash.webp"), "webp");
  await fs.writeFile(path.join(assetRoot, "spells", "Bolt.PNG"), "png");
  await fs.writeFile(path.join(assetRoot, "spells", "fire", "Ball.jpg"), "jpg");
  await fs.writeFile(path.join(assetRoot, "spells", "readme.txt"), "text");
};

let api;

const readManifestFile = async () =>
  JSON.parse(await fs.readFile(api.paths.manifestPath, "utf8"));

afterEach(async () => {
  await api.stop();
});

describe("on a fresh install", () => {
  beforeEach(async () => {
    api = await startTestServer();
  });

  it("creates an empty manifest and the asset directory", async () => {
    expect(await readManifestFile()).toEqual({ version: 1, abilities: [] });
    expect((await fs.stat(api.paths.assetRoot)).isDirectory()).toBe(true);
    expect((await api.get(MANIFEST)).body).toEqual({
      version: 1,
      abilities: [],
    });
    expect((await api.get(ICONS)).body).toEqual({ icons: [] });
  });
});

describe("with a catalog in place", () => {
  beforeEach(async () => {
    api = await startTestServer({ seed: seedCatalog });
  });

  describe("GET /api/asset-manager/manifest", () => {
    it("returns the editable fields of every valid ability", async () => {
      const response = await api.get(MANIFEST);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        version: 3,
        abilities: [EDITABLE_DASH, SMITE],
      });
    });

    it("leaves out entries that fail validation, with a warning", async () => {
      const { abilities } = (await api.get(MANIFEST)).body;

      expect(abilities.map((ability) => ability.id)).not.toContain("twinned");
      expect(api.logger.calls.warn).toHaveLength(1);
      expect(api.logger.calls.warn[0][0]).toContain('"twinned"');
      expect(api.logger.calls.warn[0][0]).toContain("Invalid category");
    });

    it("does not touch the manifest file", async () => {
      const before = await fs.readFile(api.paths.manifestPath, "utf8");

      await api.get(MANIFEST);

      expect(await fs.readFile(api.paths.manifestPath, "utf8")).toBe(before);
    });
  });

  describe("GET /api/asset-manager/icons", () => {
    it("lists image files as sorted, forward-slashed keys", async () => {
      const response = await api.get(ICONS);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        icons: ["common/Dash.webp", "spells/Bolt.PNG", "spells/fire/Ball.jpg"],
      });
    });
  });

  describe("POST /api/asset-manager/abilities", () => {
    it("adds a new ability to the manifest", async () => {
      const response = await api.post(ABILITIES, {
        ...VALID_ABILITY,
        keybind: " Q ",
        icon: "spells\\Bolt.PNG",
      });

      const stored = {
        ...VALID_ABILITY,
        keybind: "Q",
        icon: "spells/Bolt.PNG",
      };
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ mode: "created", ability: stored });
      expect((await api.get(MANIFEST)).body.abilities).toEqual([
        EDITABLE_DASH,
        SMITE,
        stored,
      ]);
      expect((await readManifestFile()).abilities.at(-1)).toEqual(stored);
    });

    it("derives a clean id and ignores fields it does not know", async () => {
      const response = await api.post(ABILITIES, {
        ...VALID_ABILITY,
        id: "  Holy Smite!! (2024) ",
        description: "not editable through this route",
      });

      expect(response.status).toBe(200);
      expect(response.body.ability).toEqual({
        ...VALID_ABILITY,
        id: "holy-smite-2024",
      });
    });

    it("updates an existing ability in place", async () => {
      const response = await api.post(ABILITIES, {
        ...SMITE,
        name: "Improved Divine Smite",
        tier: "III",
      });

      expect(response.status).toBe(200);
      expect(response.body.mode).toBe("updated");
      expect((await api.get(MANIFEST)).body.abilities).toEqual([
        EDITABLE_DASH,
        { ...SMITE, name: "Improved Divine Smite", tier: "III" },
      ]);
    });

    it("keeps hand-authored fields when an ability is edited", async () => {
      // The form sends the editable fields only, and drops an emptied
      // keybind or icon entirely.
      const { keybind: _keybind, icon: _icon, ...edited } = EDITABLE_DASH;

      const response = await api.post(ABILITIES, { ...edited, short: "DSH" });

      expect(response.body).toEqual({
        mode: "updated",
        ability: { ...edited, short: "DSH" },
      });
      const stored = (await readManifestFile()).abilities[0];
      expect(stored).toEqual({
        ...edited,
        short: "DSH",
        class: "common",
        spellbookRow: "common-action",
        description: "Double your movement speed.",
        rolls: [{ label: "Speed", value: "x2" }],
      });
      expect(stored).not.toHaveProperty("keybind");
      expect(stored).not.toHaveProperty("icon");
    });

    it("writes every other part of the manifest back untouched", async () => {
      await api.post(ABILITIES, VALID_ABILITY);
      await api.post(ABILITIES, { ...SMITE, tone: "red" });

      expect(await readManifestFile()).toEqual({
        version: 3,
        note: "hand-edited",
        abilities: [DASH, TWINNED, { ...SMITE, tone: "red" }, VALID_ABILITY],
      });
    });

    it("keeps every ability when several are saved at once", async () => {
      const abilities = Array.from({ length: 12 }, (_, index) => ({
        ...VALID_ABILITY,
        id: `parallel-${index}`,
        name: `Parallel ${index}`,
      }));

      const responses = await Promise.all(
        abilities.map((ability) => api.post(ABILITIES, ability)),
      );

      expect(responses.map((response) => response.status)).toEqual(
        abilities.map(() => 200),
      );
      const storedIds = (await readManifestFile()).abilities.map(
        (ability) => ability.id,
      );
      expect(storedIds).toHaveLength(3 + abilities.length);
      expect(storedIds).toEqual(
        expect.arrayContaining(abilities.map((ability) => ability.id)),
      );
    });

    it.each([
      ["no id", { id: " !! " }, "Ability id is required."],
      ["no name", { name: "  " }, "Ability name is required."],
      ["no short label", { short: "" }, "Ability short label is required."],
      [
        "an unknown category",
        { category: "wizard" },
        "Invalid category: wizard",
      ],
      [
        "an unknown section",
        { section: "healing" },
        "Invalid section: healing",
      ],
      ["an unknown kind", { kind: "free" }, "Invalid kind: free"],
      ["an unknown tier", { tier: "VI" }, "Invalid tier: VI"],
      ["an unknown tone", { tone: "pink" }, "Invalid tone: pink"],
      [
        "an icon that climbs out of the asset directory",
        { icon: "../../../package.json" },
        "Invalid icon path.",
      ],
      ["an absolute icon path", { icon: "/etc/passwd" }, "Invalid icon path."],
      [
        "an icon that does not exist",
        { icon: "spells/Missing.png" },
        "Icon file not found: spells/Missing.png",
      ],
      [
        "an icon that is a directory",
        { icon: "spells" },
        "Icon file not found: spells",
      ],
    ])("rejects %s with 400", async (_label, overrides, message) => {
      const before = await fs.readFile(api.paths.manifestPath, "utf8");

      const response = await api.post(ABILITIES, {
        ...VALID_ABILITY,
        ...overrides,
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message });
      expect(await fs.readFile(api.paths.manifestPath, "utf8")).toBe(before);
    });

    it("rejects a body that is not an ability object", async () => {
      const array = await api.post(ABILITIES, [VALID_ABILITY]);
      const missing = await api.request("POST", ABILITIES);

      expect(array.status).toBe(400);
      expect(array.body).toEqual({ message: "Ability id is required." });
      expect(missing.status).toBe(400);
      expect(missing.body).toEqual({ message: "Ability must be an object." });
    });
  });

  describe("POST /api/asset-manager/upload-icons", () => {
    const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

    const image = (name, { type = "image/png", bytes = PNG_BYTES } = {}) => ({
      name,
      blob: new Blob([bytes], { type }),
    });

    const upload = (group, files) => {
      const form = new FormData();
      if (group !== undefined) form.append("group", group);
      for (const { name, blob } of files) form.append("icons", blob, name);
      return api.request("POST", UPLOAD, { body: form });
    };

    it("stores the files under the chosen group", async () => {
      const response = await upload("spells", [
        image("My Fancy Icon!.png"),
        image("Shield.webp", { type: "image/webp" }),
      ]);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        uploaded: [
          {
            fileName: "My_Fancy_Icon.png",
            iconKey: "spells/My_Fancy_Icon.png",
          },
          { fileName: "Shield.webp", iconKey: "spells/Shield.webp" },
        ],
      });
      const stored = await fs.readFile(
        path.join(api.paths.assetRoot, "spells", "My_Fancy_Icon.png"),
      );
      expect(new Uint8Array(stored)).toEqual(PNG_BYTES);
      expect((await api.get(ICONS)).body.icons).toEqual(
        expect.arrayContaining([
          "spells/My_Fancy_Icon.png",
          "spells/Shield.webp",
        ]),
      );
    });

    it("lowercases the extension instead of doubling it", async () => {
      const response = await upload("items", [image("Potion.PNG")]);

      expect(response.body).toEqual({
        uploaded: [{ fileName: "Potion.png", iconKey: "items/Potion.png" }],
      });
    });

    it("numbers a file whose name is already taken", async () => {
      const original = new Uint8Array([1, 1, 1]);
      await upload("custom", [image("Rune.png", { bytes: original })]);

      const second = await upload("custom", [image("Rune.png")]);
      const third = await upload("custom", [image("Rune.png")]);

      expect(second.body.uploaded[0].fileName).toBe("Rune-2.png");
      expect(third.body.uploaded[0].iconKey).toBe("custom/Rune-3.png");
      const first = await fs.readFile(
        path.join(api.paths.assetRoot, "custom", "Rune.png"),
      );
      expect(new Uint8Array(first)).toEqual(original);
    });

    it("gives same-named files in one upload distinct names", async () => {
      const response = await upload("custom", [
        image("Twin.png"),
        image("Twin.png"),
      ]);

      expect(
        response.body.uploaded.map((entry) => entry.fileName).sort(),
      ).toEqual(["Twin-2.png", "Twin.png"]);
    });

    it("makes an uploaded icon usable by an ability", async () => {
      const { uploaded } = (await upload("custom", [image("Fresh.png")])).body;

      const response = await api.post(ABILITIES, {
        ...VALID_ABILITY,
        icon: uploaded[0].iconKey,
      });

      expect(response.status).toBe(200);
      expect(response.body.ability.icon).toBe("custom/Fresh.png");
    });

    it("rejects an unknown or missing group", async () => {
      const unknown = await upload("metamagic", [image("a.png")]);
      const traversal = await upload("../outside", [image("a.png")]);
      const missing = await upload(undefined, [image("a.png")]);

      for (const response of [unknown, traversal, missing]) {
        expect(response.status).toBe(400);
        expect(response.body.message).toMatch(/^Invalid icon group\./);
      }
      expect(await fs.readdir(api.rootDir)).not.toContain("outside");
    });

    it("rejects an upload without files", async () => {
      const response = await upload("spells", []);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "No files uploaded." });
    });

    it("rejects files that are not images", async () => {
      const wrongExtension = await upload("spells", [image("notes.txt")]);
      const wrongType = await upload("spells", [
        image("script.png", { type: "text/html" }),
      ]);

      expect(wrongExtension.status).toBe(400);
      expect(wrongExtension.body).toEqual({
        message: "Unsupported image type for notes.txt",
      });
      expect(wrongType.status).toBe(400);
      // Nothing was added next to the seeded files.
      const stored = await fs.readdir(path.join(api.paths.assetRoot, "spells"));
      expect(stored.sort()).toEqual(["Bolt.PNG", "fire", "readme.txt"]);
    });

    it("rejects a file over 5 MB with 413", async () => {
      const response = await upload("spells", [
        image("Huge.png", { bytes: new Uint8Array(5 * 1024 * 1024 + 1) }),
      ]);

      expect(response.status).toBe(413);
      expect(response.body).toEqual({ message: "File too large" });
    });

    it("rejects more than 50 files with 400", async () => {
      const response = await upload(
        "spells",
        Array.from({ length: 51 }, (_, index) => image(`icon-${index}.png`)),
      );

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Too many files" });
    });

    it("rejects a file sent under another field name", async () => {
      const form = new FormData();
      form.append("group", "spells");
      form.append(
        "avatar",
        new Blob([PNG_BYTES], { type: "image/png" }),
        "a.png",
      );

      const response = await api.request("POST", UPLOAD, { body: form });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Unexpected file field" });
    });

    it("rejects a request that is not multipart with 400", async () => {
      const json = await api.post(UPLOAD, { group: "spells" });
      const empty = await api.request("POST", UPLOAD);

      // The second case used to crash reading `group` off a missing body.
      expect(json.status).toBe(400);
      expect(json.body).toEqual({ message: "No files uploaded." });
      expect(empty.status).toBe(400);
      expect(empty.body.message).toMatch(/^Invalid icon group\./);
    });

    it("rejects broken multipart framing with 400", async () => {
      const truncated = await api.request("POST", UPLOAD, {
        headers: { "Content-Type": "multipart/form-data; boundary=xyz" },
        body: '--xyz\r\nContent-Disposition: form-data; name="group"\r\n\r\nspells',
      });
      const noBoundary = await api.request("POST", UPLOAD, {
        headers: { "Content-Type": "multipart/form-data" },
        body: "anything",
      });

      expect(truncated.status).toBe(400);
      expect(truncated.body).toEqual({ message: expect.any(String) });
      expect(noBoundary.status).toBe(400);
      expect(api.logger.calls.error).toEqual([]);
    });
  });
});
