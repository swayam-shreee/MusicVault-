import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Dashboard from "./Dashboard";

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

  it("toggles the like button on a recently played track", () => {
    render(<Dashboard />);

    const likeButton = screen.getByRole("button", { name: "Like Talk To Me" });
    expect(likeButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(likeButton);

    const unlikeButton = screen.getByRole("button", {
      name: "Unlike Talk To Me",
    });
    expect(unlikeButton).toHaveAttribute("aria-pressed", "true");
  });
});
