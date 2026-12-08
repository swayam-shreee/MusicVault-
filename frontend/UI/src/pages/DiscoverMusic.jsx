import { useState } from "react";
import { Heart } from "lucide-react";

import { apiFetch, getAccessToken } from "../lib/api";
import "./DiscoverMusic.css";

const RECOMMENDATION_LIMIT = "10";

// Values match the genres and moods stored in the songs table.
const GENRE_OPTIONS = [
  { value: "", label: "Any" },
  { value: "rock", label: "Rock" },
  { value: "pop", label: "Pop" },
  { value: "jazz", label: "Jazz" },
  { value: "hip-hop", label: "Hip-Hop" },
  { value: "electronic", label: "Electronic" },
  { value: "folk", label: "Folk" },
  { value: "r&b", label: "R&B" },
  { value: "indie", label: "Indie" },
];

const MOOD_OPTIONS = [
  { value: "", label: "Any" },
  { value: "energetic", label: "Energetic" },
  { value: "calm", label: "Calm" },
  { value: "happy", label: "Happy" },
  { value: "sad", label: "Sad" },
];

function buildQuery(genre, mood) {
  const params = new URLSearchParams({ limit: RECOMMENDATION_LIMIT });

  if (genre) params.set("genre", genre);
  if (mood) params.set("mood", mood);

  return params.toString();
}

function RecommendationCard({ song, canFavorite, isFavorite, onFavorite }) {
  return (
    <article className="recommendation-card">
      <div className="recommendation-artwork">♫</div>

      <h3>{song.title}</h3>
      <p className="recommendation-artist">{song.artist}</p>

      <div className="recommendation-details">
        <span>Genre: {song.genre || "Unknown"}</span>
        <span>Mood: {song.mood || "Unknown"}</span>
        <span>Popularity: {song.popularity ?? "N/A"}</span>
        <span>Match Score: {song.score}</span>
      </div>

      {canFavorite && (
        <button
          type="button"
          className="recommendation-favorite"
          aria-label={`Add ${song.title} to favorites`}
          aria-pressed={isFavorite}
          disabled={isFavorite}
          onClick={() => onFavorite(song)}
        >
          <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
          {isFavorite ? "Saved" : "Save"}
        </button>
      )}
    </article>
  );
}

function DiscoverMusic() {
  const [genre, setGenre] = useState("");
  const [mood, setMood] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [accessToken, setAccessToken] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());

  async function generateRecommendations() {
    setLoading(true);
    setError("");
    setRecommendations([]);
    setHasSearched(false);

    try {
      const token = await getAccessToken();
      setAccessToken(token);

      const response = await apiFetch(
        `/api/v1/recommendations?${buildQuery(genre, mood)}`,
        { token }
      );

      if (!response.ok) {
        throw new Error(
          `Recommendation request failed (${response.status})`
        );
      }

      const data = await response.json();

      if (!Array.isArray(data.recommendations)) {
        throw new Error("Invalid recommendation response");
      }

      setRecommendations(data.recommendations);
      setHasSearched(true);
    } catch (err) {
      setError(err.message || "Unable to load recommendations.");
    } finally {
      setLoading(false);
    }
  }

  async function saveFavorite(song) {
    setError("");

    try {
      const response = await apiFetch("/api/v1/me/favorites", {
        method: "POST",
        token: accessToken,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songId: song.id }),
      });

      if (!response.ok) {
        throw new Error(`Favorite request failed (${response.status})`);
      }

      setFavoriteIds((previous) => new Set([...previous, song.id]));
    } catch (err) {
      console.error("Saving favorite failed:", err);
      setError(`Could not save ${song.title} to favorites. Please try again.`);
    }
  }

  return (
    <section className="discover-container">
      <div className="discover-heading">
        <h1>Discover Music</h1>
      </div>

      <p className="discover-description">
        Explore music based on your favorite genres and moods.
        MusicVault prioritizes relevant songs while giving
        lesser-known tracks an opportunity to shine.
      </p>

      <div className="discover-controls">
        <div className="discover-field">
          <label htmlFor="discover-genre">Genre</label>
          <select
            id="discover-genre"
            value={genre}
            onChange={(event) => setGenre(event.target.value)}
          >
            {GENRE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="discover-field">
          <label htmlFor="discover-mood">Mood</label>
          <select
            id="discover-mood"
            value={mood}
            onChange={(event) => setMood(event.target.value)}
          >
            {MOOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="discover-button"
          onClick={generateRecommendations}
          disabled={loading}
        >
          {loading
            ? "Generating..."
            : "Generate Recommendations"}
        </button>
      </div>

      {loading && (
        <p role="status">Finding music for you...</p>
      )}

      {error && (
        <p className="discover-error" role="alert">
          {error}
        </p>
      )}

      {hasSearched && recommendations.length === 0 && (
        <p role="status">
          No matching songs found. Try another genre or mood.
        </p>
      )}

      {recommendations.length > 0 && (
        <div className="discover-results">
          <h2>Recommended For You</h2>

          <p>
            {recommendations.length} recommendations found
          </p>

          <div className="recommendation-grid">
            {recommendations.map((song) => (
              <RecommendationCard
                key={song.id}
                song={song}
                canFavorite={Boolean(accessToken)}
                isFavorite={favoriteIds.has(song.id)}
                onFavorite={saveFavorite}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default DiscoverMusic;
