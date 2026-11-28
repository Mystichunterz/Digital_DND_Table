import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import JournalPage from "./JournalPage";
import { installFakeJournalApi, makeNote } from "./journal.test-utils";

const renderJournal = async (notes) => {
  const api = installFakeJournalApi(vi, notes);
  render(<JournalPage />);
  await screen.findByRole("listbox");
  return api;
};

// Scoped to the note list: the sort <select> has options of its own.
const noteRows = () =>
  within(screen.getByRole("listbox")).getAllByRole("option");

const rowTitles = () =>
  noteRows().map(
    (row) => row.querySelector(".journal-note-row-title").textContent,
  );

const openNote = (title) =>
  fireEvent.click(noteRows().find((row) => row.textContent.includes(title)));

describe("JournalPage", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("refuses a custom tag the server would reject, and says why", async () => {
    const api = await renderJournal([makeNote("a", { title: "Vallaki" })]);
    openNote("Vallaki");

    const input = screen.getByLabelText("Custom tag");
    fireEvent.change(input, { target: { value: "Fey'ri" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(screen.getByRole("alert").textContent).toMatch(/letters, numbers/);
    expect(screen.queryByLabelText("Remove tag Fey'ri")).toBeNull();
    // The draft stays so it can be corrected; fixing it clears the message.
    expect(input.value).toBe("Fey'ri");
    fireEvent.change(input, { target: { value: "Feyri" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByLabelText("Remove tag Feyri")).toBeTruthy();
    expect(input.value).toBe("");
    expect(api.callsOf("PUT")).toHaveLength(0);
  });

  it("falls back to All when the filtered tag disappears", async () => {
    await renderJournal([
      makeNote("a", { title: "Strahd", tags: ["Lore"] }),
      makeNote("b", { title: "Shopping list" }),
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Lore" }));
    expect(rowTitles()).toEqual(["Strahd"]);

    // Removing the only "Lore" tag also removes the whole filter row, so
    // nothing would be left on screen to reset the filter with.
    openNote("Strahd");
    fireEvent.click(screen.getByLabelText("Remove tag Lore"));

    expect(rowTitles().sort()).toEqual(["Shopping list", "Strahd"]);
  });

  it("sorts titles numerically and treats a blank title as Untitled", async () => {
    await renderJournal([
      makeNote("a", { title: "Session 10" }),
      makeNote("b", { title: "Session 2" }),
      makeNote("c", { title: "   " }),
    ]);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "title" },
    });

    expect(rowTitles()).toEqual(["Session 2", "Session 10", "Untitled"]);
  });

  it("does not carry a half-typed tag over to the next note", async () => {
    await renderJournal([
      makeNote("a", { title: "Vallaki" }),
      makeNote("b", { title: "Krezk" }),
    ]);

    openNote("Vallaki");
    fireEvent.change(screen.getByLabelText("Custom tag"), {
      target: { value: "half-typed" },
    });
    openNote("Krezk");

    expect(screen.getByLabelText("Custom tag").value).toBe("");
  });

  it("shows a load failure in a banner that a click dismisses", async () => {
    const api = installFakeJournalApi(vi, []);
    api.intercept = () =>
      new Response(JSON.stringify({ message: "Notes folder missing." }), {
        status: 500,
      });
    render(<JournalPage />);

    const banner = await screen.findByRole("button", {
      name: "Notes folder missing.",
    });
    fireEvent.click(banner);

    expect(
      within(document.body).queryByText("Notes folder missing."),
    ).toBeNull();
  });
});
