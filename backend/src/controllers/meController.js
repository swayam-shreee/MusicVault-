const userService = require("../services/userService");
const { parseSongId } = require("../utils/songId");
const {
  EVENT_TYPES,
  recordEventsSafely,
} = require("../services/recommendationEventService");

const FOREIGN_KEY_VIOLATION = "23503";
const INVALID_SONG_ID = "songId must be a positive integer";

async function getFavorites(req, res, next) {
  try {
    const songs = await userService.getFavoriteSongs(req.user.id);

    res.status(200).json({
      songs,
      total: songs.length,
    });
  } catch (error) {
    next(error);
  }
}

async function addFavorite(req, res, next) {
  const songId = parseSongId(req.body?.songId);

  if (!songId) {
    return res.status(400).json({ error: INVALID_SONG_ID });
  }

  try {
    const favorite = await userService.addFavoriteSong(req.user.id, songId);

    await recordEventsSafely({
      userId: req.user.id,
      eventType: EVENT_TYPES.FAVORITE,
      songIds: [songId],
      requestId: req.requestId,
    });

    res.status(201).json({ favorite });
  } catch (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      return res.status(404).json({ error: "Song not found" });
    }

    next(error);
  }
}

async function removeFavorite(req, res, next) {
  const songId = parseSongId(req.params.songId);

  if (!songId) {
    return res.status(400).json({ error: INVALID_SONG_ID });
  }

  try {
    await userService.removeFavoriteSong(req.user.id, songId);

    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getFavorites,
  addFavorite,
  removeFavorite,
};
