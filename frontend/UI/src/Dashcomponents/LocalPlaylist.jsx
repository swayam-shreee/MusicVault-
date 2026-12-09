import { Music2 } from "lucide-react";
import { localSongs } from "../lib/localSongs";
import "./TopSongs.css";
import "./ApplePlaylist.css";

function formatDuration(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export default function LocalPlaylist({ selectedSong, onSelectSong }) {
  return (
    <section className="local-playlist">
      <div className="top-heading"><h1>Spotify2</h1><span>{localSongs.length} tracks</span></div>
      <div className="top-list">
        {localSongs.map(song => (
          <div className={`top-track apple-track ${selectedSong?.id === song.id ? "apple-selected" : ""}`} key={song.id}>
            <button className="apple-select" type="button" onClick={() => onSelectSong(song)} aria-pressed={selectedSong?.id === song.id} aria-label={`Select ${song.title} by ${song.artist}`}>
              <span className="top-number">{song.rank}</span>
              <span className="apple-cover">{song.albumCover ? <img src={song.albumCover} alt="" /> : <Music2 size={25} />}</span>
              <span className="top-info"><span className="top-title">{song.title}</span><span className="top-artist">{song.artist} · {song.album}</span></span>
              <span className="top-duration">{song.audioUrl ? formatDuration(song.durationSeconds) : "Unavailable"}</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
