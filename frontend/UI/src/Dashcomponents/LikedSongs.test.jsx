import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import LikedSongs from "./LikedSongs";

afterEach(cleanup);
const favorites = { songs: [
  { id: "1", title: "IT'S GOING DOWN", artist: "The Vanished People, WaMi", album: "IT'S GOING DOWN", liked_at: "2026-10-28" },
  { id: "2", title: "Talk To Me", artist: "Mina Okabe", album: "Spinning Around", liked_at: "2026-11-01" },
], toggleLike: vi.fn(), loading: false, disabled: false, error: "" };

function searchFor(text) {
  fireEvent.change(screen.getByRole("textbox", { name: "Search liked songs" }), {
    target: { value: text },
  });
}

describe("Liked Songs search", () => {
  it("shows the initial liked songs", () => {
    render(<LikedSongs favorites={favorites} />);

    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
    expect(screen.getByText("2 tracks")).toBeInTheDocument();
  });

  it("filters songs by title without regard to case", () => {
    render(<LikedSongs favorites={favorites} />);

    searchFor("TALK TO ME");

    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();
  });

  it("filters by artist name and album name", () => {
    render(<LikedSongs favorites={favorites} />);

    searchFor("Mina Okabe");
    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();

    searchFor("IT'S GOING DOWN");
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
    expect(screen.queryByText("Talk To Me")).not.toBeInTheDocument();
  });

  it("shows an empty state when no songs match", () => {
    render(<LikedSongs favorites={favorites} />);

    searchFor("not a real song");

    expect(screen.getByText("No liked songs found.")).toBeInTheDocument();
    expect(screen.queryByText("Talk To Me")).not.toBeInTheDocument();
  });

  it("restores songs when the search field is cleared", () => {
    render(<LikedSongs favorites={favorites} />);

    searchFor("Mina");
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();

    searchFor("");
    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
  });
});

it("calls the shared unlike handler", () => {
  render(<LikedSongs favorites={favorites} />);
  fireEvent.click(screen.getByRole("button", { name: "Unlike Talk To Me" }));
  expect(favorites.toggleLike).toHaveBeenCalledWith("2");
});
it("shows an empty playlist without placeholder songs", () => {
  render(<LikedSongs favorites={{ ...favorites, songs: [] }} />);
  expect(screen.getByText("No liked songs found.")).toBeInTheDocument();
  expect(screen.getByText("0 tracks")).toBeInTheDocument();
});
