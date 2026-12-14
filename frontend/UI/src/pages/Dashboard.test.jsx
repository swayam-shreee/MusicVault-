import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Dashboard from "./Dashboard";

// DiscoverMusic imports the Supabase client, which throws without env vars (as in CI).
vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  },
}));
vi.mock("../lib/useFavorites", () => ({ useFavorites: () => ({ songs: [], likedIds: [], loading: false, error: "", disabled: false, toggleLike, retry: vi.fn() }) }));
const { toggleLike } = vi.hoisted(() => ({ toggleLike: vi.fn() }));
const song = { id: "42", title: "Catalog Song", artist: "Catalog Artist", album: "Catalog Album" };
const secondSong = { id: "43", title: "Second Page Song", artist: "Catalog Artist" };

beforeEach(() => {
  toggleLike.mockClear();
  vi.stubGlobal("fetch", vi.fn(async (url) => ({
    ok: true,
    json: async () => url.endsWith("/songs/42")
      ? { song }
      : { songs: [url.includes("page=2") ? secondSong : song], pagination: { total: 21, totalPages: 2 } },
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Dashboard", () => {
  it("renders the Home page and its main interface", async () => {
    render(<Dashboard />);

    expect(
      screen.getByRole("heading", { name: "Home", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recently Played" })
    ).toBeInTheDocument();
    expect(await screen.findByText("21 tracks")).toBeInTheDocument();
    expect(screen.getByText("Catalog Song")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Dashboard navigation" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Search music" })
    ).toBeInTheDocument();
  });

  it("allows typing into the header search field", () => {
    render(<Dashboard />);

    const search = screen.getByRole("textbox", { name: "Search music" });
    fireEvent.change(search, { target: { value: "Mina Okabe" } });

    expect(search).toHaveValue("Mina Okabe");
    // NOTE: The current Header has no search handler, so do NOT assert
    // that matching songs are fetched or filtered here.
  });

  it("switches to Liked Songs using the sidebar", () => {
    render(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "Liked Songs" }));

    expect(
      screen.getByRole("heading", { name: "Liked Songs", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Search liked songs" })
    ).toBeInTheDocument();
  });

  it("uses the same catalog, details, favorites and pagination on Home and Browse", async () => {
    render(<Dashboard />);

    for (const section of ["Home", "Browse"]) {
      if (section === "Browse") {
        fireEvent.click(screen.getByRole("button", { name: "Browse" }));
      }
      expect(screen.getByRole("heading", {
        name: section === "Home" ? "Recently Played" : "Browse Music Catalog",
      })).toBeInTheDocument();
      const like = await screen.findByRole("button", { name: "Like Catalog Song" });
      expect(like).toBeEnabled();
      fireEvent.click(like);
      expect(toggleLike).toHaveBeenLastCalledWith("42");
      fireEvent.click(screen.getByRole("button", { name: "View details for Catalog Song" }));
      expect(await screen.findByRole("heading", { name: "Catalog Song" })).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Song details" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Close song details" }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(await screen.findByText("Second Page Song")).toBeInTheDocument();
      expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    }
    expect(toggleLike).toHaveBeenCalledTimes(2);
  });
});
