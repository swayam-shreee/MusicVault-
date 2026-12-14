import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Dashboard from "../pages/Dashboard";
import { localSongs } from "../lib/localSongs";

vi.mock("../lib/supabase", () => ({ supabase: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) } } }));
vi.mock("../lib/useFavorites", () => ({ useFavorites: () => ({ songs: [], likedIds: [], loading: false, error: "", disabled: false, toggleLike: vi.fn(), retry: vi.fn() }) }));
vi.mock("../lib/api", () => ({ apiFetch: vi.fn(), getAccessToken: vi.fn(), API_BASE_URL: "http://localhost:3001" }));

// Keep real metadata and cover assets, but do not require ignored MP3 files in CI.
vi.mock("../lib/localSongs", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    localSongs: actual.localSongs.map(song => ({
      ...song,
      audioUrl: `/test-audio/${encodeURIComponent(song.filename)}`,
    })),
  };
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Spotify2 local playback", () => {
  it("lists three tagged tracks and requests playback through MusicPlayer using mocked audio URLs", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { container } = render(<Dashboard />);
    const tab = screen.getByRole("button", { name: "Spotify2" });
    expect(tab.querySelector(".sidebar-icon").textContent).toBe(screen.getByRole("button", { name: "Playlists" }).querySelector(".sidebar-icon").textContent);
    fireEvent.click(tab);
    expect(tab).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Spotify2" })).toBeInTheDocument();
    expect(localSongs).toHaveLength(3);
    expect(localSongs.map(song => song.title)).toEqual(["Danger Zone", "Ultimate Cheeseburger", "Hold On"]);
    for (const [index, song] of localSongs.entries()) {
      expect(song.audioUrl).toBeTruthy();
      expect(song.albumCover).toBeTruthy();
      const row = screen.getByRole("button", { name: `Select ${song.title} by ${song.artist}` });
      expect(row).toHaveTextContent(song.album);
      expect(row.querySelector("img")).toHaveAttribute("src", song.albumCover);
      fireEvent.click(row);
      expect(row).toHaveAttribute("aria-pressed", "true");
      expect(play).toHaveBeenCalledTimes(index);
      const player = screen.getByRole("contentinfo");
      expect(within(player).getByText(song.title)).toBeInTheDocument();
      expect(within(player).getByText("Full song")).toBeInTheDocument();
      expect(Number(within(player).getByRole("slider", { name: "Song progress" }).max)).toBeGreaterThan(180);
      const audio = container.querySelector("audio");
      expect(audio).toHaveAttribute("src", song.audioUrl);
      fireEvent.click(within(player).getByRole("button", { name: "Play" }));
      expect(play).toHaveBeenCalledTimes(index + 1);
      fireEvent.play(audio);
      expect(within(player).getByRole("button", { name: "Pause" })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(pause).toHaveBeenCalled();
    expect(container.querySelector("audio")).toBeNull();
    expect(screen.getByText("No song selected")).toBeInTheDocument();
  });
});
