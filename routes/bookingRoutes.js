
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getMyBookings,
  acceptBooking,
  getAvailableBookings,
  updateBookingStatus
} = require("../controllers/bookingController");

const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

// CUSTOMER: Create booking
router.post(
  "/",
  protect,
  authorizeRoles("Customer"),
  createBooking
);

// CUSTOMER / PROVIDER: View own bookings
router.get(
  "/my",
  protect,
  authorizeRoles("Customer", "Provider"),
  getMyBookings
);

// PROVIDER: View available jobs
router.get(
  "/available",
  protect,
  authorizeRoles("Provider"),
  getAvailableBookings
);

// PROVIDER: Accept a booking
router.patch(
  "/:id/accept",
  protect,
  authorizeRoles("Provider"),
  acceptBooking
);

// CUSTOMER / PROVIDER: Update booking status
router.patch(
  "/:id/status",
  protect,
  authorizeRoles("Customer", "Provider"),
  updateBookingStatus
);

module.exports = router;
