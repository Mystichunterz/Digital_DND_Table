// Test-only: an in-memory stand-in for the journal API (server/journal.mjs),
// installed over global fetch. It keeps the two server rules the client has
// to respect (no empty title, restricted tag characters) and lets a test
// hold or fail individual requests through `api.intercept`.

const TAG_RE = /^[a-zA-Z0-9 _-]{1,40}$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const failWith = (status, message) => json({ message }, status);

// A promise the test resolves by hand, for holding a response open.
export const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

export const makeNote = (id, overrides = {}) => ({
  id,
  title: id,
  tags: [],
  body: "",
  created: "2026-01-01T00:00:00.000Z",
  updated: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

export const installFakeJournalApi = (vi, initialNotes = []) => {
  const api = {
    notes: new Map(initialNotes.map((note) => [note.id, { ...note }])),
    calls: [],
    // (call) => undefined | Response | Promise<undefined | Response>.
    // Returning a Response short-circuits the fake server.
    intercept: null,
    callsOf: (method) => api.calls.filter((call) => call.method === method),
  };
  let created = 0;
  let clock = Date.parse("2026-02-01T00:00:00.000Z");
  const now = () => new Date((clock += 1000)).toISOString();

  const respond = (call) => {
    const { method, id, body } = call;
    if (method === "GET") return json({ notes: [...api.notes.values()] });
    if (method === "POST") {
      const note = makeNote(`new-${(created += 1)}`, {
        ...body,
        created: now(),
        updated: now(),
      });
      api.notes.set(note.id, note);
      return json(note, 201);
    }
    const existing = api.notes.get(id);
    if (!existing) return failWith(404, "Note not found.");
    if (method === "DELETE") {
      api.notes.delete(id);
      return json({ deleted: id });
    }
    if (!String(body.title ?? "x").trim()) {
      return failWith(400, "title cannot be empty.");
    }
    const badTag = (body.tags ?? []).find((tag) => !TAG_RE.test(tag));
    if (badTag !== undefined) return failWith(400, `Invalid tag: ${badTag}`);
    const next = { ...existing, ...body, updated: now() };
    api.notes.set(id, next);
    return json(next);
  };

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init = {}) => {
      const call = {
        method: (init.method ?? "GET").toUpperCase(),
        id: decodeURIComponent(
          String(url).split("/notes")[1].split("?")[0].replace(/^\//, ""),
        ),
        body: init.body ? JSON.parse(init.body) : undefined,
      };
      api.calls.push(call);
      const override = await api.intercept?.(call);
      return override ?? respond(call);
    }),
  );

  return api;
};
