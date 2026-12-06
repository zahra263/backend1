
const mongoose = require("mongoose");

const walletSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    balance: {
      type: Number,
      default: 5000,
      min: 0
    },
    transactions: [
      {
        booking: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Booking"
        },
        type: {
          type: String,
          enum: ["Credit", "Debit"],
          required: true
        },
        amount: {
          type: Number,
          required: true
        },
        idempotencyKey: {
          type: String,
          required: true
        },
        createdAt: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Wallet", walletSchema);
