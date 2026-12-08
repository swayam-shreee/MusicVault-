const express = require("express");
const recommendationController = require("../controllers/recommendationController");
const { optionalAuth, requireAuth } = require("../middleware/authenticate");

const router = express.Router();

router.get("/", optionalAuth, recommendationController.getRecommendations);
router.post("/events", requireAuth, recommendationController.recordEvent);

module.exports = router;
