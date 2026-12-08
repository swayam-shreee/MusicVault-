const recommendationService = require("../services/recommendationService");
const {
  EVENT_TYPES,
  recordEvents,
} = require("../services/recommendationEventService");
const { parseSongId } = require("../utils/songId");

// Impressions and favorites are logged by the server; clients report plays.
const CLIENT_EVENT_TYPES = new Set([EVENT_TYPES.PLAY]);
const MAX_POSITION = 49;
const FOREIGN_KEY_VIOLATION = "23503";

async function getRecommendations(req, res, next) {
  try {
    const { genre, mood, limit } = req.query;

    if (limit !== undefined) {
      const parsedLimit = Number(limit);

      if (
        !Number.isInteger(parsedLimit) ||
        parsedLimit < 1 ||
        parsedLimit > 50
      ) {
        return res.status(400).json({
          error: "limit must be an integer between 1 and 50",
        });
      }
    }

    const recommendations =
      await recommendationService.getRecommendations({
        genre,
        mood,
        limit,
        userId: req.user?.id,
        requestId: req.requestId,
      });

    res.status(200).json({
      recommendations,
      total: recommendations.length,
    });
  } catch (error) {
    next(error);
  }
}

function parsePosition(value) {
  if (value === undefined || value === null) {
    return { valid: true, position: null };
  }

  const valid = Number.isInteger(value) && value >= 0 && value <= MAX_POSITION;

  return { valid, position: valid ? value : null };
}

async function recordEvent(req, res, next) {
  const { eventType, songId: rawSongId, position: rawPosition } = req.body ?? {};

  if (!CLIENT_EVENT_TYPES.has(eventType)) {
    return res.status(400).json({ error: "eventType must be one of: play" });
  }

  const songId = parseSongId(rawSongId);

  if (!songId) {
    return res.status(400).json({ error: "songId must be a positive integer" });
  }

  const { valid, position } = parsePosition(rawPosition);

  if (!valid) {
    return res.status(400).json({
      error: `position must be an integer between 0 and ${MAX_POSITION}`,
    });
  }

  try {
    await recordEvents({
      userId: req.user.id,
      eventType,
      songIds: [songId],
      positions: [position],
      requestId: req.requestId,
    });

    res.status(204).end();
  } catch (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      return res.status(404).json({ error: "Song not found" });
    }

    next(error);
  }
}

module.exports = {
  getRecommendations,
  recordEvent,
};
