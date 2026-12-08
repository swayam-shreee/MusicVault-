const pool = require("../config/database");

// Interaction log for measuring recommendations later (see
// public.recommendation_events in supabase/setup.sql).
const EVENT_TYPES = Object.freeze({
  IMPRESSION: "impression",
  FAVORITE: "favorite",
  PLAY: "play",
});

async function recordEvents({
  userId,
  eventType,
  songIds,
  positions = songIds.map(() => null),
  requestId = null,
}) {
  if (songIds.length === 0) {
    return;
  }

  await pool.query(
    `
      INSERT INTO recommendation_events
        (user_id, event_type, request_id, song_id, position)
      SELECT $1, $2, $3, event.song_id, event.position
      FROM unnest($4::bigint[], $5::integer[]) AS event(song_id, position)
    `,
    [userId, eventType, requestId, songIds, positions]
  );
}

// For logging that happens as a side effect of another request: a failure is
// reported but never breaks the request the user actually made.
async function recordEventsSafely(event) {
  try {
    await recordEvents(event);
  } catch (error) {
    console.error("Failed to record recommendation events", {
      eventType: event.eventType,
      count: event.songIds.length,
      requestId: event.requestId ?? null,
      message: error.message,
    });
  }
}

module.exports = {
  EVENT_TYPES,
  recordEvents,
  recordEventsSafely,
};
