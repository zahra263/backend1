
const express = require("express");
const router = express.Router();

const {
  applyProvider,
  getProviderStatus
} = require("../controllers/providerController");

const { protect } = require("../middleware/authMiddleware");

router.post("/apply", protect, applyProvider);
router.get("/status", protect, getProviderStatus);

module.exports = router;
