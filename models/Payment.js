
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true
    },
    status: {
      type: String,
      enum: ["Paid", "Failed"],
      default: "Paid"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
