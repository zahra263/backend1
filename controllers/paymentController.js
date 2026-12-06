const mongoose = require("mongoose");
const Wallet = require("../models/Wallet");
const Payment = require("../models/Payment");
const Booking = require("../models/Booking");

const getWallet = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ user: req.user.id });

    if (!wallet) {
      wallet = await Wallet.create({
        user: req.user.id,
        balance: 5000
      });
    }

    res.status(200).json({ wallet });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const payForBooking = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { bookingId } = req.params;
    const idempotencyKey = req.headers["idempotency-key"];

    if (!idempotencyKey) {
      return res.status(400).json({
        message: "Idempotency-Key header is required"
      });
    }

    const existingPayment = await Payment.findOne({ idempotencyKey });

    if (existingPayment) {
      if (existingPayment.customer.toString() !== req.user.id) {
        return res.status(403).json({ message: "Invalid payment key" });
      }

      return res.status(200).json({
        message: "Payment already processed",
        payment: existingPayment
      });
    }

    let result;

    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: bookingId,
        customer: req.user.id
      }).session(session);

      if (!booking) {
        throw new Error("Booking not found");
      }

      if (booking.status === "Cancelled") {
        throw new Error("Cancelled booking cannot be paid");
      }

      if (booking.paymentStatus === "Paid") {
        throw new Error("Booking has already been paid");
      }

      let wallet = await Wallet.findOne({ user: req.user.id }).session(session);

      if (!wallet) {
        await Wallet.create(
          [{ user: req.user.id, balance: 5000 }],
          { session }
        );

        wallet = await Wallet.findOne({ user: req.user.id }).session(session);
      }

      if (wallet.balance < booking.amount) {
        throw new Error("Insufficient wallet balance");
      }

      const updatedWallet = await Wallet.findOneAndUpdate(
        {
          user: req.user.id,
          balance: { $gte: booking.amount }
        },
        {
          $inc: { balance: -booking.amount },
          $push: {
            transactions: {
              booking: booking._id,
              type: "Debit",
              amount: booking.amount,
              idempotencyKey
            }
          }
        },
        { new: true, session }
      );

      if (!updatedWallet) {
        throw new Error("Insufficient wallet balance");
      }

      const [payment] = await Payment.create(
        [{
          booking: booking._id,
          customer: req.user.id,
          amount: booking.amount,
          idempotencyKey,
          status: "Paid"
        }],
        { session }
      );

      booking.paymentStatus = "Paid";
      booking.paidAt = new Date();
      await booking.save({ session });

      result = { payment, wallet: updatedWallet };
    });

    res.status(200).json({
      message: "Payment successful",
      ...result
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  } finally {
    await session.endSession();
  }
};

const getReceipt = async (req, res) => {
  try {
    const payment = await Payment.findOne({
      booking: req.params.bookingId,
      customer: req.user.id
    }).populate("booking");

    if (!payment) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    res.status(200).json({ payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getWallet,
  payForBooking,
  getReceipt
};