const pool = require("../config/database");
const userService = require("./userService");
const {
  EVENT_TYPES,
  recordEventsSafely,
} = require("./recommendationEventService");

const DEFAULT_ENGINE_URL = "http://127.0.0.1:8000/rank";
const ENGINE_TIMEOUT_MS = 5000;
const DEFAULT_LIMIT = 10;
const MIN_LIMIT = 1;
const MAX_LIMIT = 50;
// Upper bound on songs sent to the ranking engine per request.
const CANDIDATE_LIMIT = 500;

// Must match normalize() in recommendation-engine/src/scoring.py.
function normalizeTerm(value) {
  return typeof value === "string"
    ? value.toLowerCase().replace(/[\s\-_/]+/g, " ").trim()
    : "";
}

function normalizedColumn(column) {
  return `trim(regexp_replace(lower(coalesce(${column}, '')), '[[:space:]_/-]+', ' ', 'g'))`;
}

function clampLimit(limit) {
  return Math.min(
    Math.max(parseInt(limit, 10) || DEFAULT_LIMIT, MIN_LIMIT),
    MAX_LIMIT
  );
}

// Keeps songs sharing a genre word or the mood; the engine applies the exact
// scoring. When the cap applies, lesser-known songs are kept first.
function buildCandidateQuery({ genre, mood }) {
  const genreWords = normalizeTerm(genre).split(" ").filter(Boolean);
  const moodTerm = normalizeTerm(mood);

  const filters = [
    genreWords.length > 0 && {
      param: genreWords,
      condition: (n) => `string_to_array(${normalizedColumn("genre")}, ' ') && $${n}::text[]`,
    },
    moodTerm && {
      param: moodTerm,
      condition: (n) => `${normalizedColumn("mood")} = $${n}`,
    },
  ].filter(Boolean);

  const where = filters.length
    ? `WHERE ${filters.map((filter, index) => filter.condition(index + 1)).join(" OR ")}`
    : "";

  return {
    text: `
      SELECT id, title, artist, album, genre, mood, tempo, audio_url, popularity
      FROM songs
      ${where}
      ORDER BY popularity ASC NULLS LAST, id
      LIMIT $${filters.length + 1}
    `,
    params: [...filters.map((filter) => filter.param), CANDIDATE_LIMIT],
  };
}

async function loadTaste(userId) {
  const [preferences, favorites] = await Promise.all([
    userService.getPreferences(userId),
    userService.getFavoriteSongs(userId),
  ]);

  return {
    defaultGenre: preferences?.favorite_genres?.[0],
    defaultMood: preferences?.favorite_moods?.[0],
    favorites,
  };
}

async function rankWithEngine(payload) {
  const response = await fetch(
    process.env.RECOMMENDATION_ENGINE_URL || DEFAULT_ENGINE_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(ENGINE_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Recommendation engine returned ${response.status}`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data?.recommendations)) {
    throw new Error("Recommendation engine returned an invalid response");
  }

  return data.recommendations;
}

async function getRecommendations({
  genre,
  mood,
  limit = DEFAULT_LIMIT,
  userId,
  requestId,
} = {}) {
  const taste = userId ? await loadTaste(userId) : null;
  const filters = {
    genre: genre || taste?.defaultGenre,
    mood: mood || taste?.defaultMood,
  };

  const candidateQuery = buildCandidateQuery(filters);
  const candidates = await pool.query(candidateQuery.text, candidateQuery.params);

  const recommendations = await rankWithEngine({
    songs: candidates.rows,
    ...filters,
    limit: clampLimit(limit),
    profile: taste ? { favorites: taste.favorites } : undefined,
  });

  if (userId) {
    await recordEventsSafely({
      userId,
      eventType: EVENT_TYPES.IMPRESSION,
      songIds: recommendations.map((song) => String(song.id)),
      positions: recommendations.map((_song, index) => index),
      requestId,
    });
  }

  return recommendations;
}

module.exports = {
  getRecommendations,
};
