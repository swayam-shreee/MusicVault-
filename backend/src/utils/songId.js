// songs.id is a Postgres bigint. Accept positive integers up to 18 digits
// (always within bigint range) and return them as strings, which is also
// how the pg driver returns bigint values.
const SONG_ID_PATTERN = /^[1-9]\d{0,17}$/;

function parseSongId(value) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return String(value);
  }

  if (typeof value === "string" && SONG_ID_PATTERN.test(value)) {
    return value;
  }

  return null;
}

module.exports = {
  parseSongId,
};
