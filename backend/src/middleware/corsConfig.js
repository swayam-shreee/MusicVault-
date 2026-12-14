// CORS settings for the browser frontend.
//
// Known frontend origins may send the session cookie (credentials) so the
// Home page can ask the backend for the connected Spotify account's data.
// Every other origin keeps the previous behavior: open CORS without cookies.

const DEFAULT_FRONTEND_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

function toOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function getAllowedFrontendOrigins() {
  const configured = [
    process.env.FRONTEND_URL,
    ...(process.env.CORS_ORIGINS || "").split(",")
  ]
    .map((value) => (value ? value.trim() : ""))
    .filter(Boolean)
    .map(toOrigin)
    .filter(Boolean);

  return new Set([...DEFAULT_FRONTEND_ORIGINS, ...configured]);
}

function corsOptionsDelegate(req, callback) {
  const origin = req.header("Origin");

  if (origin && getAllowedFrontendOrigins().has(origin)) {
    return callback(null, { origin: true, credentials: true });
  }

  return callback(null, { origin: "*" });
}

module.exports = { corsOptionsDelegate, getAllowedFrontendOrigins };
