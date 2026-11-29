// @vitest-environment node
import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTempDir, removeDir } from "./test-utils.mjs";
import { createSerialQueue, isPathInside, writeFileAtomic } from "./utils.mjs";

describe("isPathInside", () => {
  describe.each([
    ["posix", path.posix, "/srv/app/notes", (...parts) => parts.join("/")],
    ["win32", path.win32, "C:\\app\\notes", (...parts) => parts.join("\\")],
  ])("with %s paths", (_name, pathApi, root, join) => {
    const inside = (target) => isPathInside(root, target, pathApi);

    it("accepts the directory itself and anything beneath it", () => {
      expect(inside(root)).toBe(true);
      expect(inside(join(root, "note.md"))).toBe(true);
      expect(inside(join(root, "deep", "er", "note.md"))).toBe(true);
    });

    it("accepts names that merely start with dots", () => {
      expect(inside(join(root, "..hidden"))).toBe(true);
      expect(inside(join(root, "...", "note.md"))).toBe(true);
      expect(inside(join(root, ".config"))).toBe(true);
    });

    it("rejects the parent, siblings and anything reached through ..", () => {
      expect(inside(join(root, ".."))).toBe(false);
      expect(inside(join(root, "..", "secret.md"))).toBe(false);
      expect(inside(join(root, "..", "..", "etc", "passwd"))).toBe(false);
      expect(inside(join(root, "deep", "..", "..", "secret.md"))).toBe(false);
    });

    it("rejects a sibling whose name extends the directory's", () => {
      expect(inside(`${root}-backup`)).toBe(false);
      expect(inside(join(`${root}2`, "note.md"))).toBe(false);
    });
  });

  it("rejects a path on another Windows drive", () => {
    // path.relative() cannot express this one relatively and returns the
    // absolute target, which used to pass for "inside".
    expect(isPathInside("C:\\app\\assets", "D:\\loot.png", path.win32)).toBe(
      false,
    );
    expect(
      isPathInside("C:\\app\\assets", "\\\\server\\share\\x.png", path.win32),
    ).toBe(false);
  });

  it("uses the platform's own path rules by default", () => {
    const root = path.resolve("some", "root");

    expect(isPathInside(root, path.join(root, "child"))).toBe(true);
    expect(isPathInside(root, path.dirname(root))).toBe(false);
  });
});

describe("writeFileAtomic", () => {
  let directory;

  beforeEach(async () => {
    directory = await makeTempDir();
  });

  afterEach(async () => {
    await removeDir(directory);
  });

  it("creates the file", async () => {
    const filePath = path.join(directory, "note.md");

    await writeFileAtomic(filePath, "h\u00e9llo\n");

    expect(await fs.readFile(filePath, "utf8")).toBe("h\u00e9llo\n");
  });

  it("replaces an existing file and leaves no temp file behind", async () => {
    const filePath = path.join(directory, "note.md");
    await fs.writeFile(filePath, "old", "utf8");

    await writeFileAtomic(filePath, "new");

    expect(await fs.readFile(filePath, "utf8")).toBe("new");
    expect(await fs.readdir(directory)).toEqual(["note.md"]);
  });

  it("cleans up and leaves the target alone when the write cannot land", async () => {
    // The target is a directory, so the final rename has to fail.
    const target = path.join(directory, "taken");
    await fs.mkdir(target);
    await fs.writeFile(path.join(target, "inner.txt"), "kept", "utf8");

    await expect(writeFileAtomic(target, "new")).rejects.toThrow();

    expect(await fs.readdir(directory)).toEqual(["taken"]);
    expect(await fs.readFile(path.join(target, "inner.txt"), "utf8")).toBe(
      "kept",
    );
  });

  it("rejects when the directory does not exist", async () => {
    const filePath = path.join(directory, "missing", "note.md");

    await expect(writeFileAtomic(filePath, "x")).rejects.toMatchObject({
      code: "ENOENT",
    });
  });

  describe("when the rename is refused", () => {
    const refusal = (code) => Object.assign(new Error(code), { code });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("retries while another process briefly holds the file", async () => {
      const filePath = path.join(directory, "note.md");
      await fs.writeFile(filePath, "old", "utf8");
      // Fails twice, then falls through to the real rename.
      const rename = vi
        .spyOn(fs, "rename")
        .mockRejectedValueOnce(refusal("EPERM"))
        .mockRejectedValueOnce(refusal("EBUSY"));

      await writeFileAtomic(filePath, "new");

      expect(rename).toHaveBeenCalledTimes(3);
      expect(await fs.readFile(filePath, "utf8")).toBe("new");
      expect(await fs.readdir(directory)).toEqual(["note.md"]);
    });

    it("gives up after a few attempts, keeping the old content", async () => {
      const filePath = path.join(directory, "note.md");
      await fs.writeFile(filePath, "old", "utf8");
      const rename = vi.spyOn(fs, "rename").mockRejectedValue(refusal("EPERM"));

      await expect(writeFileAtomic(filePath, "new")).rejects.toMatchObject({
        code: "EPERM",
      });

      expect(rename).toHaveBeenCalledTimes(5);
      expect(await fs.readFile(filePath, "utf8")).toBe("old");
      expect(await fs.readdir(directory)).toEqual(["note.md"]);
    });

    it("does not retry an error that waiting will not fix", async () => {
      const filePath = path.join(directory, "note.md");
      const rename = vi
        .spyOn(fs, "rename")
        .mockRejectedValue(refusal("ENOSPC"));

      await expect(writeFileAtomic(filePath, "new")).rejects.toMatchObject({
        code: "ENOSPC",
      });

      expect(rename).toHaveBeenCalledTimes(1);
      expect(await fs.readdir(directory)).toEqual([]);
    });
  });
});

describe("createSerialQueue", () => {
  const deferred = () => {
    let resolve;
    const promise = new Promise((resolvePromise) => {
      resolve = resolvePromise;
    });
    return { promise, resolve };
  };

  it("runs tasks one at a time, in the order they were queued", async () => {
    const enqueue = createSerialQueue();
    const events = [];
    const gate = deferred();

    const first = enqueue(async () => {
      events.push("first:start");
      await gate.promise;
      events.push("first:end");
      return 1;
    });
    const second = enqueue(async () => {
      events.push("second:start");
      return 2;
    });

    // Give the second task every chance to jump the queue.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(events).toEqual(["first:start"]);

    gate.resolve();

    expect(await Promise.all([first, second])).toEqual([1, 2]);
    expect(events).toEqual(["first:start", "first:end", "second:start"]);
  });

  it("reports a failure to its caller and carries on with the next task", async () => {
    const enqueue = createSerialQueue();

    const failing = enqueue(async () => {
      throw new Error("first failed");
    });
    const following = enqueue(() => "still ran");

    await expect(failing).rejects.toThrow("first failed");
    await expect(following).resolves.toBe("still ran");
  });

  it("keeps separate queues independent", async () => {
    const slow = createSerialQueue();
    const fast = createSerialQueue();
    const gate = deferred();

    const blocked = slow(() => gate.promise);
    await expect(fast(() => "free")).resolves.toBe("free");

    gate.resolve("released");
    await expect(blocked).resolves.toBe("released");
  });
});
