const express = require("express");
const router = express.Router();
const Customer = require("../models/Customer");
const { requireRole } = require("../middleware/auth");

// Add customer (with duplicate check by valid GSTIN or phone)
router.post("/", async (req, res) => {
  try {
    const { phone, gstNumber } = req.body;
    const cleanPhone = String(phone || "").trim();
    const cleanGst = String(gstNumber || "").trim().toUpperCase();

    const orConditions = [];
    if (cleanPhone) {
      orConditions.push({ phone: cleanPhone });
    }
    if (cleanGst && cleanGst !== "URD") {
      orConditions.push({ gstNumber: new RegExp(`^${cleanGst.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
    }

    if (orConditions.length > 0) {
      const existing = await Customer.findOne({ $or: orConditions });
      if (existing) {
        return res.json(existing);
      }
    }

    const customer = new Customer({
      ...req.body,
      phone: cleanPhone || undefined,
      gstNumber: cleanGst || undefined
    });
    await customer.save();
    res.json(customer);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all customers
router.get("/", async (req, res) => {
  const customers = await Customer.find();
  res.json(customers);
});

// Update customer
router.put("/:id", async (req, res) => {
  try {
    const updated = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete customer
router.delete("/:id", requireRole("admin"), async (req, res) => {
  try {
    await Customer.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
