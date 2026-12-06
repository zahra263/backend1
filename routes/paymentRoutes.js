
const express = require("express");
const router = express.Router();

const {
  getWallet,
  payForBooking,
  getReceipt
} = require("../controllers/paymentController");

const { protect, authorizeRoles } = require("../middleware/authMiddleware");

router.get("/wallet", protect, authorizeRoles("Customer"), getWallet);

router.post(
  "/pay/:bookingId",
  protect,
  authorizeRoles("Customer"),
  payForBooking
);

router.get(
  "/receipt/:bookingId",
  protect,
  authorizeRoles("Customer"),
  getReceipt
);

module.exports = router;
