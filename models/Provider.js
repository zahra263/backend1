
const mongoose = require("mongoose");

const providerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    phone: {
      type: String,
      required: true
    },
    cnic: {
      type: String,
      required: true
    },
    address: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    documents: [
      {
        type: String
      }
    ],
    status: {
      type: String,
      enum: ["Pending", "Verified", "Rejected"],
      default: "Pending"
    },
    verifiedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Provider", providerSchema);
