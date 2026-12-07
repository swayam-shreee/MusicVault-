import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import LikedSongs from "./LikedSongs";

afterEach(cleanup);

function searchFor(text) {
  fireEvent.change(screen.getByRole("textbox", { name: "Search liked songs" }), {
    target: { value: text },
  });
}

describe("Liked Songs search", () => {
  it("shows the initial liked songs", () => {
    render(<LikedSongs />);

    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
    expect(screen.getByText("2 tracks")).toBeInTheDocument();
  });

  it("filters songs by title without regard to case", () => {
    render(<LikedSongs />);

    searchFor("TALK TO ME");

    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();
  });

  it("filters by artist name and album name", () => {
    render(<LikedSongs />);

    searchFor("Mina Okabe");
    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();

    searchFor("IT'S GOING DOWN");
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
    expect(screen.queryByText("Talk To Me")).not.toBeInTheDocument();
  });

  it("shows an empty state when no songs match", () => {
    render(<LikedSongs />);

    searchFor("not a real song");

    expect(screen.getByText("No liked songs found.")).toBeInTheDocument();
    expect(screen.queryByText("Talk To Me")).not.toBeInTheDocument();
  });

  it("restores songs when the search field is cleared", () => {
    render(<LikedSongs />);

    searchFor("Mina");
    expect(screen.queryByText("IT'S GOING DOWN")).not.toBeInTheDocument();

    searchFor("");
    expect(screen.getByText("Talk To Me")).toBeInTheDocument();
    expect(screen.getByText("IT'S GOING DOWN")).toBeInTheDocument();
  });
});
