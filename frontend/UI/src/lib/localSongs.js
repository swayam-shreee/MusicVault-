import metadata from "../assets/local-songs/tracks.json";

// Vite serves these original MP3s in development and includes them in production builds.
const audioFiles = import.meta.glob("../../../../local-songs/*.mp3", {
  eager: true, query: "?url", import: "default",
});
const covers = import.meta.glob("../assets/local-songs/cover-*", {
  eager: true, query: "?url", import: "default",
});

export const localSongs = metadata.map(track => ({
  ...track,
  audioUrl: audioFiles[`../../../../local-songs/${track.filename}`] || null,
  albumCover: track.cover ? covers[`../assets/local-songs/${track.cover}`] || null : null,
}));
