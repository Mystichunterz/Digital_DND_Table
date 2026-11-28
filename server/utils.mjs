import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

// True when targetPath is parentPath itself or lies beneath it. `pathApi` is
// injectable so Windows semantics can be exercised on any platform.
export const isPathInside = (parentPath, targetPath, pathApi = path) => {
  const relativePath = pathApi.relative(parentPath, targetPath);

  if (relativePath === "") {
    return true;
  }

  // On Windows a target on another drive has no relative form, so
  // path.relative() hands back the absolute target.
  if (pathApi.isAbsolute(relativePath)) {
    return false;
  }

  return relativePath !== ".." && !relativePath.startsWith(`..${pathApi.sep}`);
};

// Windows refuses to replace a file that another process (a file watcher, an
// indexer, antivirus) has open at that instant; the condition clears quickly.
const RETRYABLE_RENAME_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);
const RENAME_ATTEMPTS = 5;

const renameWithRetry = async (fromPath, toPath) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await fs.rename(fromPath, toPath);
      return;
    } catch (error) {
      if (
        attempt >= RENAME_ATTEMPTS ||
        !RETRYABLE_RENAME_CODES.has(error.code)
      ) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
};

// Writes via a sibling temp file and a rename, so readers never see a
// half-written file. The temp file is removed if anything fails.
export const writeFileAtomic = async (filePath, content) => {
  const tempPath = `${filePath}.${process.pid}.${crypto
    .randomBytes(6)
    .toString("hex")}.tmp`;

  try {
    await fs.writeFile(tempPath, content, "utf8");
    await renameWithRetry(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
};

// Returns a function that runs async tasks one at a time, in call order.
// A failed task rejects for its caller without blocking the ones behind it.
export const createSerialQueue = () => {
  let tail = Promise.resolve();

  return (task) => {
    const run = tail.then(task);
    tail = run.catch(() => {});
    return run;
  };
};
