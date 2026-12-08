const express = require("express");
const meController = require("../controllers/meController");
const { requireAuth } = require("../middleware/authenticate");

const router = express.Router();

router.use(requireAuth);

router.get("/favorites", meController.getFavorites);
router.post("/favorites", meController.addFavorite);
router.delete("/favorites/:songId", meController.removeFavorite);

module.exports = router;
