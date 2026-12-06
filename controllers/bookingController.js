
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");
const Notification = require("../models/Notification");

// CREATE AND SEND NOTIFICATION
const sendNotification = async ({
  recipient,
  title,
  message,
  type = "Booking",
  booking = null,
  io
}) => {
  const notification = await Notification.create({
    recipient,
    title,
    message,
    type,
    booking
  });

  if (io) {
    io.to(`user:${recipient}`).emit("newNotification", notification);
  }

  return notification;
};

// GENERATE TRACKING NUMBER
const generateTrackingNumber = async () => {
  const year = new Date().getFullYear();

  const lastBooking = await Booking.findOne({
    trackingNumber: new RegExp(`^SH-${year}-`)
  }).sort({ createdAt: -1 });

  let nextNumber = 1;

  if (lastBooking?.trackingNumber) {
    const lastNumber = Number(lastBooking.trackingNumber.split("-")[2]);
    nextNumber = lastNumber + 1;
  }

  return `SH-${year}-${String(nextNumber).padStart(4, "0")}`;
};

// CREATE BOOKING
const createBooking = async (req, res) => {
  try {
    const {
      category,
      service,
      area,
      address,
      description
    } = req.body;

    if (!category || !service || !area || !address) {
      return res.status(400).json({
        message: "Please fill all required fields"
      });
    }

    const amount = Number(req.body.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        message: "Invalid booking amount"
      });
    }

    const trackingNumber = await generateTrackingNumber();

    const booking = await Booking.create({
      trackingNumber,
      customer: req.user.id,
      category,
      service,
      area,
      address,
      description: description || "",
      amount,
      status: "Requested",
      paymentStatus: "Unpaid",
      statusHistory: [{
        status: "Requested",
        changedBy: req.user.id
      }]
    });

    // Notify all verified providers
    const verifiedProviders = await Provider.find({
      status: "Verified"
    }).select("user");

    const io = req.app.get("io");

    for (const provider of verifiedProviders) {
      await sendNotification({
        recipient: provider.user,
        title: "New Service Request",
        message: `A new ${service} booking is available in ${area}.`,
        type: "Booking",
        booking: booking._id,
        io
      });
    }

    res.status(201).json({
      message: "Booking created successfully",
      booking
    });

  } catch (error) {
    res.status(500).json({
      message: "Booking creation failed",
      error: error.message
    });
  }
};

// GET MY BOOKINGS
const getMyBookings = async (req, res) => {
  try {
    let filter = {};

    if (req.user.role === "Customer") {
      filter.customer = req.user.id;
    } else if (req.user.role === "Provider") {
      filter.provider = req.user.id;
    } else {
      return res.status(403).json({
        message: "Not authorized"
      });
    }

    const bookings = await Booking.find(filter)
      .populate("customer", "name email")
      .populate("provider", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      total: bookings.length,
      bookings
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch bookings",
      error: error.message
    });
  }
};

// PROVIDER ACCEPTS A BOOKING
const acceptBooking = async (req, res) => {
  try {
    const provider = await Provider.findOne({
      user: req.user.id,
      status: "Verified"
    });

    if (!provider) {
      return res.status(403).json({
        message: "Only verified providers can accept bookings"
      });
    }

    // Atomic assignment prevents two providers accepting the same job
    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "Requested",
        provider: null
      },
      {
        $set: {
          provider: req.user.id,
          status: "Accepted"
        },
        $push: {
          statusHistory: {
            status: "Accepted",
            changedBy: req.user.id,
            changedAt: new Date()
          }
        }
      },
      { new: true }
    );

    if (!booking) {
      return res.status(409).json({
        message: "Booking is no longer available"
      });
    }

    const io = req.app.get("io");

    await sendNotification({
      recipient: booking.customer,
      title: "Booking Accepted",
      message: `Your ${booking.service} booking has been accepted by a provider.`,
      type: "Booking",
      booking: booking._id,
      io
    });

    res.status(200).json({
      message: "Booking accepted successfully",
      booking
    });

  } catch (error) {
    res.status(500).json({
      message: "Booking acceptance failed",
      error: error.message
    });
  }
};

// PROVIDER AVAILABLE BOOKINGS
const getAvailableBookings = async (req, res) => {
  try {
    const provider = await Provider.findOne({
      user: req.user.id,
      status: "Verified"
    });

    if (!provider) {
      return res.status(403).json({
        message: "Verified provider access required"
      });
    }

    const bookings = await Booking.find({
      provider: null,
      status: "Requested"
    }).sort({ createdAt: -1 });

    res.status(200).json({
      total: bookings.length,
      bookings
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch available bookings",
      error: error.message
    });
  }
};

// UPDATE BOOKING STATUS
const updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found"
      });
    }

    if (req.user.role === "Customer") {
      if (
        String(booking.customer) !== req.user.id ||
        status !== "Cancelled"
      ) {
        return res.status(403).json({
          message: "Customers can only cancel their own bookings"
        });
      }
    } else if (req.user.role === "Provider") {
      if (String(booking.provider) !== req.user.id) {
        return res.status(403).json({
          message: "You do not own this booking"
        });
      }
    } else {
      return res.status(403).json({
        message: "Not authorized"
      });
    }

    const transitions = {
      Requested: ["Cancelled"],
      Accepted: ["On the way", "Cancelled"],
      "On the way": ["In Progress", "Cancelled"],
      "In Progress": ["Completed"],
      Completed: [],
      Cancelled: []
    };

    if (!transitions[booking.status]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot change booking from ${booking.status} to ${status}`
      });
    }

    if (
      booking.paymentStatus !== "Paid" &&
      status !== "Cancelled"
    ) {
      return res.status(400).json({
        message: "Please complete payment before service progress"
      });
    }

    booking.status = status;

    booking.statusHistory.push({
      status,
      changedBy: req.user.id,
      changedAt: new Date()
    });

    await booking.save();

    const io = req.app.get("io");

    // Notify the other party
    const recipient =
      req.user.role === "Provider"
        ? booking.customer
        : booking.provider;

    if (recipient) {
      await sendNotification({
        recipient,
        title: `Booking ${status}`,
        message: `Your ${booking.service} booking is now ${status}.`,
        type: "Booking",
        booking: booking._id,
        io
      });
    }

    // Emit booking update to customer and assigned provider
    if (io) {
      io.to(`user:${booking.customer}`).emit(
        "bookingUpdated",
        booking
      );

      if (booking.provider) {
        io.to(`user:${booking.provider}`).emit(
          "bookingUpdated",
          booking
        );
      }
    }

    res.status(200).json({
      message: "Booking status updated successfully",
      booking
    });

  } catch (error) {
    res.status(500).json({
      message: "Status update failed",
      error: error.message
    });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  acceptBooking,
  getAvailableBookings,
  updateBookingStatus
};
