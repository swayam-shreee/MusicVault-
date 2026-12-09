import { useEffect, useRef, useState } from "react";
import { Shuffle, SkipBack, Play, Pause, SkipForward, Repeat2, Heart, Volume2, VolumeX, Music2 } from "lucide-react";
import "./MusicPlayer.css";

function formatTime(seconds) {
  const whole = Math.floor(Number.isFinite(seconds) ? seconds : 0);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function TrackPlayer({ song, volume, setVolume, toggleMute }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const isLocal = Boolean(song?.audioUrl);
  const audioUrl = song?.audioUrl || song?.previewUrl;
  const [duration, setDuration] = useState(isLocal ? song.durationSeconds || 0 : song?.previewUrl ? 30 : 0);
  const [error, setError] = useState("");
  const playable = Boolean(audioUrl);

  useEffect(() => {
    const audio = audioRef.current;
    // Explicitly stop the old track when changing tracks or leaving the tab.
    return () => { if (audio) audio.pause(); };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
  }, [volume]);

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setError("");
    try {
      if (audio.ended) audio.currentTime = 0;
      await audio.play();
    } catch (err) {
      if (err?.name !== "AbortError") setError(isLocal ? "Song could not play. Try again." : "Preview could not play. Try again.");
    }
  }

  function seek(event) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Number(event.target.value), audio.duration);
    setProgress(audio.currentTime);
  }

  return (
    <footer className="music-player">
      {playable && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="none"
          onLoadedMetadata={event => {
            const length = event.currentTarget.duration;
            if (Number.isFinite(length) && length > 0) setDuration(length);
          }}
          onTimeUpdate={event => setProgress(event.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onError={() => {
            setIsPlaying(false);
            setError(isLocal ? "This song is unavailable. Try again." : "This preview is unavailable. Try again.");
          }}
        />
      )}
      <div className="player-song">
        <div className="player-album">
          {song?.albumCover ? <img src={song.albumCover} alt="Album cover" /> : <Music2 size={28} />}
        </div>
        <div className="player-song-info">
          <span className="player-song-title">{song?.title || "No song selected"}</span>
          <span className="player-song-artist">{song?.artist || "Select a song in Spotify Playlist 1 or Spotify2"}</span>
          {song && <span className="player-preview-note">{isLocal ? "Full song" : playable ? "Song preview" : "Preview unavailable"}</span>}
        </div>
        <button className="player-icon-button player-like" aria-label="Like song" type="button" disabled title="This song is not part of the saved catalog"><Heart size={19} /></button>
      </div>
      <div className="player-center">
        <div className="player-controls">
          <button className="player-icon-button" aria-label="Shuffle" type="button" disabled><Shuffle size={19} /></button>
          <button className="player-icon-button" aria-label="Previous song" type="button" disabled><SkipBack size={21} fill="currentColor" /></button>
          <button className="player-play-button" onClick={togglePlayback} aria-label={isPlaying ? "Pause" : "Play"} title={isPlaying ? (isLocal ? "Pause song" : "Pause preview") : (isLocal ? "Play song" : "Play preview")} type="button" disabled={!playable}>
            {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button className="player-icon-button" aria-label="Next song" type="button" disabled><SkipForward size={21} fill="currentColor" /></button>
          <button className="player-icon-button" aria-label="Repeat" type="button" disabled><Repeat2 size={19} /></button>
        </div>
        <div className="player-progress">
          <span className="player-time">{formatTime(progress)}</span>
          <input type="range" min="0" max={duration || 30} step="0.1" value={Math.min(progress, duration)} onChange={seek} disabled={!playable} className="player-slider" style={{ "--slider-progress": `${duration ? Math.min(progress / duration, 1) * 100 : 0}%` }} aria-label="Song progress" />
          <span className="player-time">{formatTime(duration)}</span>
        </div>
        {error && <span role="alert" className="player-preview-error">{error}</span>}
      </div>
      <div className="player-right">
        <button className="player-icon-button" onClick={toggleMute} aria-label={volume === 0 ? "Unmute" : "Mute"} type="button">
          {volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <input type="range" min="0" max="100" value={volume} onChange={event => setVolume(Number(event.target.value))} className="player-slider player-volume-slider" style={{ "--slider-progress": `${volume}%` }} aria-label="Volume" />
      </div>
    </footer>
  );
}

export default function MusicPlayer({ song = null }) {
  const [volume, setVolume] = useState(70);
  const [previousVolume, setPreviousVolume] = useState(70);

  function toggleMute() {
    if (volume > 0) {
      setPreviousVolume(volume);
      setVolume(0);
    } else {
      setVolume(previousVolume || 70);
    }
  }

  return <TrackPlayer key={`${song?.id ?? "none"}:${song?.audioUrl ?? song?.previewUrl ?? ""}`} song={song} volume={volume} setVolume={setVolume} toggleMute={toggleMute} />;
}
