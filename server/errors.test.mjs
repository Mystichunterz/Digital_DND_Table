// @vitest-environment node
import express from "express";
import multer from "multer";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  HttpError,
  badRequest,
  createErrorHandler,
  notFound,
  notFoundHandler,
  statusForError,
} from "./errors.mjs";
import { createClient, createRecordingLogger, listen } from "./test-utils.mjs";

const withStatus = (fields) => Object.assign(new Error("boom"), fields);

describe("HttpError", () => {
  it("is an Error that carries its status", () => {
    const error = new HttpError(409, "Already exists.");

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("HttpError");
    expect(error.status).toBe(409);
    expect(error.message).toBe("Already exists.");
  });

  it("has shorthands for the common cases", () => {
    expect(badRequest("Nope.")).toMatchObject({
      status: 400,
      message: "Nope.",
    });
    expect(notFound("Gone.")).toMatchObject({ status: 404, message: "Gone." });
    expect(badRequest("Nope.")).toBeInstanceOf(HttpError);
  });
});

describe("statusForError", () => {
  it("is 500 for an error nobody classified", () => {
    expect(statusForError(new Error("boom"))).toBe(500);
    expect(statusForError(new TypeError("x is not a function"))).toBe(500);
    expect(statusForError("a thrown string")).toBe(500);
    expect(statusForError(undefined)).toBe(500);
    expect(statusForError(null)).toBe(500);
  });

  it("honours an explicit status or statusCode", () => {
    expect(statusForError(badRequest("x"))).toBe(400);
    expect(statusForError(withStatus({ status: 413 }))).toBe(413);
    expect(statusForError(withStatus({ statusCode: 404 }))).toBe(404);
    expect(statusForError(withStatus({ status: 503 }))).toBe(503);
  });

  it.each([200, 302, 399, 600, 0, -1, 404.5, "404", "ENOENT", NaN, null])(
    "ignores the non-error status %s",
    (status) => {
      expect(statusForError(withStatus({ status }))).toBe(500);
    },
  );

  it("falls back to statusCode when status is unusable", () => {
    expect(
      statusForError(withStatus({ status: "nope", statusCode: 422 })),
    ).toBe(422);
  });

  it("maps multer's errors: 413 for an oversized file, otherwise 400", () => {
    expect(statusForError(new multer.MulterError("LIMIT_FILE_SIZE"))).toBe(413);
    expect(statusForError(new multer.MulterError("LIMIT_FILE_COUNT"))).toBe(
      400,
    );
    expect(
      statusForError(new multer.MulterError("LIMIT_UNEXPECTED_FILE")),
    ).toBe(400);
  });
});

describe("error middleware", () => {
  let logger;
  let server;
  let client;

  beforeEach(async () => {
    logger = createRecordingLogger();

    const app = express();
    app.use(express.json({ limit: "1kb" }));
    app.get("/throws", () => {
      throw new Error("secret detail: /home/someone/data/state.db");
    });
    app.get("/rejects", async () => {
      throw new TypeError("Cannot read properties of undefined");
    });
    app.get("/throws-string", () => {
      throw "not even an Error";
    });
    app.get("/bad-request", () => {
      throw badRequest("That id is not valid.");
    });
    app.get("/not-found", (request, response, next) => {
      next(notFound("No such thing."));
    });
    app.get("/unavailable", () => {
      throw new HttpError(503, "Try again shortly.");
    });
    app.get("/foreign-status", () => {
      throw withStatus({ statusCode: 409 });
    });
    app.get("/foreign-500", () => {
      throw Object.assign(new Error("upstream said: password=hunter2"), {
        status: 502,
      });
    });
    app.get("/too-many-files", () => {
      throw new multer.MulterError("LIMIT_FILE_COUNT");
    });
    app.get("/file-too-large", () => {
      throw new multer.MulterError("LIMIT_FILE_SIZE", "icons");
    });
    app.get("/half-sent", (request, response) => {
      response.write("partial");
      throw new Error("after the headers went out");
    });
    app.post("/echo", (request, response) => {
      response.json({ received: request.body });
    });
    app.use(notFoundHandler);
    app.use(createErrorHandler({ logger }));

    server = await listen(app);
    client = createClient(server.baseUrl);
  });

  afterEach(async () => {
    await server.stop();
  });

  it.each(["/throws", "/rejects", "/throws-string"])(
    "answers an unexpected failure in %s with a generic 500",
    async (pathname) => {
      const response = await client.get(pathname);

      expect(response.status).toBe(500);
      expect(response.headers.get("content-type")).toMatch(/application\/json/);
      expect(response.body).toEqual({ message: "Internal server error." });
    },
  );

  it("logs unexpected failures, with the request they belong to", async () => {
    await client.get("/throws?x=1");

    expect(logger.calls.error).toHaveLength(1);
    const [label, error] = logger.calls.error[0];
    expect(label).toContain("GET /throws?x=1");
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toContain("secret detail");
  });

  it("never sends the stack or the internal message to the client", async () => {
    const response = await client.request("GET", "/throws");

    expect(JSON.stringify(response.body)).not.toMatch(/secret|state\.db|at /);
    expect(Object.keys(response.body)).toEqual(["message"]);
  });

  it("passes deliberate client errors through with their message", async () => {
    const bad = await client.get("/bad-request");
    const missing = await client.get("/not-found");
    const foreign = await client.get("/foreign-status");

    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({ message: "That id is not valid." });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ message: "No such thing." });
    expect(foreign.status).toBe(409);
    expect(foreign.body).toEqual({ message: "boom" });
    expect(logger.calls.error).toEqual([]);
  });

  it("lets a deliberate 5xx keep its message, and logs it", async () => {
    const response = await client.get("/unavailable");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ message: "Try again shortly." });
    expect(logger.calls.error).toHaveLength(1);
  });

  it("hides the message of a 5xx it did not raise itself", async () => {
    const response = await client.get("/foreign-500");

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ message: "Internal server error." });
  });

  it("answers malformed JSON with 400", async () => {
    const response = await client.request("POST", "/echo", {
      body: '{"unterminated": ',
      headers: { "Content-Type": "application/json" },
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: "Request body is not valid JSON.",
    });
    expect(logger.calls.error).toEqual([]);
  });

  it("answers an oversized JSON body with 413", async () => {
    const response = await client.post("/echo", { padding: "x".repeat(2048) });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ message: "Request body is too large." });
    expect(logger.calls.error).toEqual([]);
  });

  it("answers an unsupported body encoding with 415", async () => {
    const response = await client.request("POST", "/echo", {
      body: "{}",
      headers: {
        "Content-Type": "application/json",
        "Content-Encoding": "compress",
      },
    });

    expect(response.status).toBe(415);
    expect(response.body).toEqual({ message: expect.any(String) });
  });

  it("answers multer limit errors with 413 or 400", async () => {
    const tooLarge = await client.get("/file-too-large");
    const tooMany = await client.get("/too-many-files");

    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body).toEqual({ message: "File too large" });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body).toEqual({ message: "Too many files" });
  });

  it("answers an unknown route with a JSON 404", async () => {
    const response = await client.request("DELETE", "/nowhere/at/all?x=1");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "Not found: DELETE /nowhere/at/all",
    });
  });

  it("leaves a response that has already started to Express", async () => {
    // The body is cut short rather than finished with an error document.
    await expect(client.get("/half-sent")).rejects.toThrow();
  });
});
