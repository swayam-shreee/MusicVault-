import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Dashboard from "../pages/Dashboard";

vi.mock("../lib/supabase", () => ({ supabase: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) } } }));
vi.mock("../lib/useFavorites", () => ({ useFavorites: () => ({ songs: [], likedIds: [], loading: false, error: "", disabled: false, toggleLike: vi.fn(), retry: vi.fn() }) }));
vi.mock("../lib/api", () => ({ apiFetch: vi.fn(), getAccessToken: vi.fn(), API_BASE_URL: "http://localhost:3001" }));
import { apiFetch } from "../lib/api";

const tracks = [
  { id: "1", rank: 1, title: "First Song", artist: "First Artist", previewUrl: "https://audio-ssl.itunes.apple.com/first.m4a", storeUrl: "https://itunes.apple.com/us/song/first" },
  { id: "2", rank: 2, title: "Second Song", artist: "Second Artist", previewUrl: null, appleMusicUrl: "https://music.apple.com/us/song/second" },
];
const success = () => ({ ok: true, json: async () => ({ songs: tracks, previewLookupFailed: false }) });

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("Spotify Playlist 1 playback", () => {
  it("loads the chart, selects without autoplay, plays the exact preview and stops when leaving", async () => {
    apiFetch.mockResolvedValue(success());
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { container } = render(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Spotify Playlist 1" }));
    expect(screen.getByRole("heading", { name: "Spotify Playlist 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Spotify Playlist 1" }).querySelector(".sidebar-icon").textContent).toBe(screen.getByRole("button", { name: "Playlists" }).querySelector(".sidebar-icon").textContent);
    expect(screen.queryByText(/Discover the most-played songs on Apple Music/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Spotify Playlist 1" })).toHaveAttribute("aria-current", "page");
    const first = await screen.findByRole("button", { name: "Select First Song by First Artist" });
    expect(apiFetch).toHaveBeenCalledWith("/api/v1/apple-playlist", expect.objectContaining({ signal: expect.anything() }));
    expect(screen.queryByRole("link", { name: /iTunes Store|Apple Music/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/courtesy of iTunes/i)).not.toBeInTheDocument();
    fireEvent.click(first);
    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(play).not.toHaveBeenCalled();
    const player = screen.getByRole("contentinfo");
    expect(within(player).getByText("First Song")).toBeInTheDocument();
    expect(within(player).queryByRole("link", { name: /iTunes Store|Apple Music/i })).not.toBeInTheDocument();
    expect(within(player).queryByText(/courtesy of iTunes/i)).not.toBeInTheDocument();
    const audio = container.querySelector("audio");
    expect(audio).toHaveAttribute("src", tracks[0].previewUrl);
    fireEvent.click(within(player).getByRole("button", { name: "Play" }));
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.play(audio);
    expect(within(player).getByRole("button", { name: "Pause" })).toBeInTheDocument();
    fireEvent.ended(audio);
    expect(within(player).getByRole("button", { name: "Play" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select Second Song by Second Artist" }));
    expect(pause).toHaveBeenCalled();
    expect(container.querySelector("audio")).toBeNull();
    expect(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Play" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.getByText("No song selected")).toBeInTheDocument();
  });
  it("offers retry when loading the chart fails", async () => {
    apiFetch.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce(success());
    render(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Spotify Playlist 1" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: "Select First Song by First Artist" })).toBeInTheDocument();
  });
});
