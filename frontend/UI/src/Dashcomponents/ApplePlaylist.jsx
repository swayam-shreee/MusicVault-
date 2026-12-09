import { useEffect, useState } from "react";
import { Music2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import "./TopSongs.css";
import "./ApplePlaylist.css";

export default function ApplePlaylist({ selectedSong, onSelectSong }) {
  const [state, setState] = useState({ loading: true, songs: [], error: "", previewLookupFailed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadPlaylist() {
      try {
        const response = await apiFetch("/api/v1/apple-playlist", { signal: controller.signal });
        if (!response.ok) throw new Error("Unable to load Apple's Top 10 songs.");
        const data = await response.json();
        if (!Array.isArray(data.songs)) throw new Error("Invalid chart response.");
        if (!controller.signal.aborted) setState({ loading: false, error: "", songs: data.songs, previewLookupFailed: data.previewLookupFailed });
      } catch {
        if (!controller.signal.aborted) setState({ loading: false, error: "Unable to load Apple's Top 10 songs. Please try again.", songs: [], previewLookupFailed: false });
      }
    }
    loadPlaylist();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    onSelectSong(null);
    setState(previous => ({ ...previous, loading: true, error: "" }));
    setAttempt(value => value + 1);
  }

  return (
    <section className="apple-playlist">
      <div className="top-heading"><h1>Apple Playlist</h1><span>Top 10 · USA</span></div>
      <p className="apple-description">Discover the most-played songs on Apple Music. Select a song, then press Play in the music player to hear its preview.</p>
      {state.loading && <p role="status">Loading Apple Playlist…</p>}
      {state.error && <p role="alert">{state.error} <button type="button" onClick={retry}>Retry</button></p>}
      {!state.loading && state.previewLookupFailed && <p role="alert">Preview lookup is temporarily unavailable. <button type="button" onClick={retry}>Retry</button></p>}
      {!state.loading && !state.error && state.songs.length === 0 && <p>No songs are available right now.</p>}
      {!state.loading && state.songs.length > 0 && (
        <div className="top-list">
          {state.songs.map(song => (
            <div className={`top-track apple-track ${selectedSong?.id === song.id ? "apple-selected" : ""}`} key={song.id}>
              <button className="apple-select" type="button" onClick={() => onSelectSong(song)} aria-pressed={selectedSong?.id === song.id} aria-label={`Select ${song.title} by ${song.artist}`}>
                <span className="top-number">{song.rank}</span>
                <span className="apple-cover">{song.albumCover ? <img src={song.albumCover} alt="" /> : <Music2 size={25} />}</span>
                <span className="top-info"><span className="top-title">{song.title}</span><span className="top-artist">{song.artist}</span></span>
                <span className="apple-preview-status">{song.previewUrl ? "Preview" : "Preview unavailable"}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
