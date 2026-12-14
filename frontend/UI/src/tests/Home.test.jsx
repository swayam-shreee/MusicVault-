import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach, vi } from "vitest";
import Home from "../pages/Home.jsx";

afterEach(() => {
  cleanup();
});

describe("Homepage Rendering", () => {
  it("displays the Music Vault branding", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { name: /music vault/i })
    ).toBeInTheDocument();

    expect(screen.getByText("♫")).toBeInTheDocument();
  });

  it("displays the homepage subtitle", () => {
    render(<Home />);

    expect(
      screen.getByText(
        /discover music beyond the usual recommendations/i
      )
    ).toBeInTheDocument();
  });

  it("displays the homepage description", () => {
    render(<Home />);

    expect(
      screen.getByText(
        /music vault helps you explore personalized songs/i
      )
    ).toBeInTheDocument();
  });

  it("renders the primary homepage buttons", () => {
    render(<Home />);

    expect(
      screen.getByRole("button", { name: /connect to spotify/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /continue with music vault/i })
    ).toBeInTheDocument();
  });
});

describe("Homepage Interactions", () => {
  it("allows users to click Connect to Spotify", () => {
    render(<Home />);

    const spotifyButton = screen.getByRole("button", {
      name: /connect to spotify/i,
    });

    expect(spotifyButton).toBeEnabled();

    fireEvent.click(spotifyButton);

    expect(spotifyButton).toBeInTheDocument();
  });

  it("navigates to Login when Continue with Music Vault is clicked", () => {
    const goToLogin = vi.fn();

    render(<Home goToLogin={goToLogin} />);

    fireEvent.click(
      screen.getByRole("button", { name: /continue with music vault/i })
    );

    expect(goToLogin).toHaveBeenCalledOnce();
  });
});
describe("Homepage Spotify connection result", () => {
  afterEach(() => {
    window.history.pushState({}, "", "/");
    vi.restoreAllMocks();
  });

  it("shows the connected state and the user's top tracks", async () => {
    window.history.pushState({}, "", "/?spotify=connected");

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        count: 2,
        tracks: [
          { id: "1", name: "First Song", artists: [{ name: "Artist A" }] },
          {
            id: "2",
            name: "Second Song",
            artists: [{ name: "Artist B" }, { name: "Artist C" }],
          },
        ],
      }),
    });

    render(<Home />);

    expect(screen.getByText(/connected to spotify/i)).toBeInTheDocument();

    expect(await screen.findByText("First Song")).toBeInTheDocument();
    expect(screen.getByText("Second Song")).toBeInTheDocument();
    expect(screen.getByText(/artist b, artist c/i)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/spotify/top-tracks"),
      expect.objectContaining({ credentials: "include" })
    );

    expect(
      screen.queryByRole("button", { name: /connect to spotify/i })
    ).not.toBeInTheDocument();
  });

  it("says so when the account has no listening history", async () => {
    window.history.pushState({}, "", "/?spotify=connected");

    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, count: 0, tracks: [] }),
    });

    render(<Home />);

    expect(
      await screen.findByText(/no listening history/i)
    ).toBeInTheDocument();
  });

  it("shows an error when the top tracks cannot be loaded", async () => {
    window.history.pushState({}, "", "/?spotify=connected");

    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        message: "Spotify account is not connected",
      }),
    });

    render(<Home />);

    expect(
      await screen.findByText(/spotify account is not connected/i)
    ).toBeInTheDocument();
  });

  it("shows a readable message when Spotify authorization fails", () => {
    window.history.pushState(
      {},
      "",
      "/?spotify=error&reason=SPOTIFY_AUTH_DENIED"
    );

    const fetchMock = vi.spyOn(globalThis, "fetch");

    render(<Home />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /spotify authorization was denied/i
    );

    expect(
      screen.getByRole("button", { name: /connect to spotify/i })
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call the backend when no Spotify result is present", () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    render(<Home />);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
