
const express = require("express");
const router = express.Router();

const {
  getProviderApplications,
  updateProviderStatus
} = require("../controllers/adminController");

const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

router.get(
  "/providers",
  protect,
  authorizeRoles("Admin"),
  getProviderApplications
);

router.patch(
  "/providers/:id/status",
  protect,
  authorizeRoles("Admin"),
  updateProviderStatus
);

module.exports = router;
