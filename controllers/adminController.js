
const Provider = require("../models/Provider");
const User = require("../models/User");

// GET ALL PROVIDER APPLICATIONS
const getProviderApplications = async (req, res) => {
  try {
    const providers = await Provider.find()
      .populate("user", "name email role")
      .sort({ createdAt: -1 });

    res.status(200).json({
      total: providers.length,
      providers
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch applications",
      error: error.message
    });
  }
};

// APPROVE OR REJECT PROVIDER
const updateProviderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["Verified", "Rejected"].includes(status)) {
      return res.status(400).json({
        message: "Invalid provider status"
      });
    }

    const provider = await Provider.findById(req.params.id);

    if (!provider) {
      return res.status(404).json({
        message: "Provider application not found"
      });
    }

    if (provider.status !== "Pending") {
      return res.status(400).json({
        message: "This application has already been reviewed"
      });
    }

    const user = await User.findById(provider.user);

    if (!user) {
      return res.status(404).json({
        message: "Provider user not found"
      });
    }

    provider.status = status;
    provider.verifiedAt =
      status === "Verified" ? new Date() : null;

    user.role = status === "Verified" ? "Provider" : "Customer";
    user.isVerified = status === "Verified";

    await provider.save();
    await user.save();

    res.status(200).json({
      message: `Provider ${status.toLowerCase()} successfully`,
      provider,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to update provider status",
      error: error.message
    });
  }
};

module.exports = {
  getProviderApplications,
  updateProviderStatus
};
