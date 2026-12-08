import { useState } from "react";
import { Heart, Music2, Search } from "lucide-react";

import "./LikedSongs.css";

function LikedSongs({ favorites }) {
  const { songs, toggleLike, disabled, loading, error } = favorites;
  const [sortMode, setSortMode] = useState("all");
  const [search, setSearch] = useState("");

  const visibleSongs = songs
    .filter((song) => {
      const query = search.toLowerCase();

      return (
        song.title.toLowerCase().includes(query) ||
        song.artist.toLowerCase().includes(query) ||
        (song.album || "").toLowerCase().includes(query)
      );
    })
    .sort((a, b) => {
      if (sortMode === "recent") {
        return (Date.parse(b.liked_at) || 0) - (Date.parse(a.liked_at) || 0);
      }
      return 0;
    });

  const likedCount = songs.length;

  return (
    <section className="liked-page">
      <div className="liked-heading">
        <h1>Liked Songs</h1>
        <span>{likedCount} tracks</span>
      </div>

      {/* FILTER AND SEARCH CONTROLS */}
      <div className="liked-toolbar">
        <div className="liked-filters">
          <button
            type="button"
            className={`liked-filter ${sortMode === "all" ? "selected" : ""}`}
            onClick={() => setSortMode("all")}
          >
            All Songs
          </button>

          <button
            type="button"
            className={`liked-filter ${sortMode === "recent" ? "selected" : ""}`}
            onClick={() => setSortMode("recent")}
          >
            Recently Added
          </button>
        </div>

        <div className="liked-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search liked songs"
            aria-label="Search liked songs"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {/* SONG LIST */}
      {loading ? (
        <p role="status">Loading liked songs...</p>
      ) : error && songs.length === 0 ? null : visibleSongs.length > 0 ? (
        <div className="liked-list">
          {visibleSongs.map((song, index) => (
            <div className="liked-track" key={song.id}>
              <span className="liked-number">{index + 1}</span>

              <div className="liked-cover">
                <Music2 size={20} className="liked-cover-fallback" />

                {song.cover_url && (
                  <img
                    src={song.cover_url}
                    alt={`${song.album} cover`}
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>

              <div className="liked-info">
                <span className="liked-title">{song.title}</span>
                <span className="liked-artist">
                  {song.artist}{song.album ? ` • ${song.album}` : ""}
                </span>
              </div>

              <span className="liked-duration">{song.tempo ? `${song.tempo} BPM` : "—"}</span>

              <button
                type="button"
                className="liked-like"
                onClick={() => toggleLike(song.id)}
                disabled={disabled}
                aria-label={`Unlike ${song.title}`}
                title="Remove from liked songs"
              >
                <Heart size={20} fill="currentColor" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="liked-empty">
          <Music2 size={36} />
          <p>No liked songs found.</p>
        </div>
      )}
    </section>
  );
}

export default LikedSongs;