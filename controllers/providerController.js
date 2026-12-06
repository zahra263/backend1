
const Provider = require("../models/Provider");

// Apply as a Provider
const applyProvider = async (req, res) => {
  try {
    const { phone, cnic, address, category } = req.body;

    if (!phone || !cnic || !address || !category) {
      return res.status(400).json({
        message: "Please fill all required fields"
      });
    }

    const existingApplication = await Provider.findOne({
      user: req.user.id
    });

    if (existingApplication) {
      return res.status(400).json({
        message: "Provider application already submitted"
      });
    }

    const documents = req.files
      ? req.files.map(file => file.path)
      : [];

    const provider = await Provider.create({
      user: req.user.id,
      phone,
      cnic,
      address,
      category,
      documents
    });

    res.status(201).json({
      message: "Provider application submitted successfully",
      provider
    });

  } catch (error) {
    res.status(500).json({
      message: "Provider application failed",
      error: error.message
    });
  }
};

// Get provider application status
const getProviderStatus = async (req, res) => {
  try {
    const provider = await Provider.findOne({
      user: req.user.id
    });

    if (!provider) {
      return res.status(404).json({
        message: "No provider application found"
      });
    }

    res.status(200).json({
      provider
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to get provider status",
      error: error.message
    });
  }
};

module.exports = {
  applyProvider,
  getProviderStatus
};
