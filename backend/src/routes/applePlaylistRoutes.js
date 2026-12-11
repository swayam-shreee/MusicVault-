const express = require("express");
const { getApplePlaylist } = require("../services/applePlaylistService");

const router = express.Router();
// Coalesce concurrent requests and briefly cache metadata only, never audio bytes.
let cached;
let expiresAt = 0;
let pending;

router.get("/", async (req, res) => {
  try {
    if (!cached || Date.now() >= expiresAt) {
      if (!pending) {
        pending = getApplePlaylist().then(data => {
          cached = data;
          expiresAt = Date.now() + (data.previewLookupFailed ? 15000 : 60000);
          return data;
        }).finally(() => { pending = undefined; });
      }
      await pending;
    }
    res.set("Cache-Control", "no-store").json(cached);
  } catch {
    res.status(502).json({ error: "Apple's music chart is temporarily unavailable. Please try again." });
  }
});

module.exports = router;
