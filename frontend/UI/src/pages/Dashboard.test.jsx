import { afterEach, describe, expect, it, vi } from "vitest";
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
vi.mock("../lib/useFavorites", () => ({ useFavorites: () => ({ songs: [], likedIds: [], loading: false, error: "", disabled: false, toggleLike: vi.fn(), retry: vi.fn() }) }));
afterEach(cleanup);

describe("Dashboard", () => {
  it("renders the Home page and its main interface", () => {
    render(<Dashboard />);

    expect(
      screen.getByRole("heading", { name: "Home", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recently Played" })
    ).toBeInTheDocument();
    expect(screen.getByText("5 tracks")).toBeInTheDocument();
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

  it("does not allow liking hardcoded recently played tracks", () => {
    render(<Dashboard />);
    expect(screen.queryByRole("button", { name: "Like Talk To Me" })).not.toBeInTheDocument();
  });
});
