const express = require("express");
const userController = require("../controllers/userController");

const requireAccount = require("../authentication/requireAccount");

const router = express.Router();

router.get("/:userId/profile", requireAccount, userController.getProfile);
router.put("/:userId/profile", requireAccount, userController.updateProfile);

router.get("/:userId/preferences", requireAccount, userController.getPreferences);
router.put("/:userId/preferences", requireAccount, userController.savePreferences);

router.get("/:userId/favorites", requireAccount, userController.getFavoriteSongs);
router.post("/:userId/favorites", requireAccount, userController.addFavoriteSong);

router.delete(
  "/:userId/favorites/:songId",
  requireAccount,
  userController.removeFavoriteSong
);

module.exports = router;
