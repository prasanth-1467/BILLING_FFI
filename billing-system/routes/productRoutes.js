const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const Product = require("../models/Product");
const User = require("../models/User");
const RestockAgent = require("../agents/RestockAgent");

// Resolve authenticated user from Bearer token (returns null if missing/invalid)
const getRequestUser = async (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secretkey");
    if (!decoded || !decoded.userId) return null;
    return await User.findById(decoded.userId).select("role isActive");
  } catch {
    return null;
  }
};

// Add product
router.post("/", async (req, res) => {
  try {
    const hasImageFields = Boolean(req.body.imageUrl || req.body.imagePublicId || req.body.imageLabel);
    if (hasImageFields) {
      const caller = await getRequestUser(req);
      if (!caller || caller.role !== "admin") {
        return res.status(403).json({ error: "Only admins can upload or set product images." });
      }
    }

    const trackInventory = Boolean(req.body.trackInventory);
    const parsedStock =
      req.body.stockQty !== undefined && req.body.stockQty !== null && req.body.stockQty !== ""
        ? Number(req.body.stockQty)
        : 0;

    const product = new Product({
      ...req.body,
      trackInventory,
      sourcingType: req.body.sourcingType || (trackInventory ? "in_house" : "procured_on_order"),
      stockQty: trackInventory ? parsedStock : 0
    });
    await product.save();

    // Immediate notification check (only for tracked inventory items)
    if (product.trackInventory) {
      await RestockAgent.checkAndNotify(product);
    }

    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all products
router.get("/", async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

// Bulk actions
router.post("/bulk-action", async (req, res) => {
  const { action, productIds, data } = req.body;
  if (!action || !productIds || !Array.isArray(productIds)) {
    return res.status(400).json({ error: "Invalid request" });
  }

  try {
    if (action === 'delete') {
      await Product.deleteMany({ _id: { $in: productIds } });
    } else if (action === 'update_gst') {
      await Product.updateMany({ _id: { $in: productIds } }, { $set: { gstRate: Number(data.gstRate) } });
    } else if (action === 'update_category') {
      await Product.updateMany({ _id: { $in: productIds } }, { $set: { category: data.category } });
    } else if (action === 'update_price') {
      await Product.updateMany({ _id: { $in: productIds } }, { $set: { sellingPrice: Number(data.sellingPrice) } });
    } else if (action === 'track_inventory') {
      await Product.updateMany(
        { _id: { $in: productIds } },
        { $set: { trackInventory: true, sourcingType: 'in_house', status: 'Out of Stock' } }
      );
    } else if (action === 'procure_on_order') {
      await Product.updateMany(
        { _id: { $in: productIds } },
        { $set: { trackInventory: false, sourcingType: 'procured_on_order', stockQty: 0, status: 'On-Order' } }
      );
    } else {
      return res.status(400).json({ error: "Unknown action" });
    }
    res.json({ message: "Bulk action successful" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Adjust stock (+ Stock In / - Stock Out)
router.patch("/:id/stock", async (req, res) => {
  try {
    const { delta, stockQty } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    if (delta !== undefined) {
      product.stockQty = Math.max(0, Number(product.stockQty || 0) + Number(delta));
    } else if (stockQty !== undefined) {
      product.stockQty = Math.max(0, Number(stockQty));
    }

    await product.save();

    if (product.trackInventory) {
      await RestockAgent.checkAndNotify(product);
    }

    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update product
router.put("/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    const body = { ...req.body };
    const isModifyingImage =
      (body.imageUrl !== undefined && body.imageUrl !== (product.imageUrl || "")) ||
      (body.imagePublicId !== undefined && body.imagePublicId !== (product.imagePublicId || "")) ||
      (body.imageLabel !== undefined && body.imageLabel !== (product.imageLabel || ""));

    if (isModifyingImage) {
      const caller = await getRequestUser(req);
      if (!caller || caller.role !== "admin") {
        return res.status(403).json({ error: "Only admins can upload, replace, or remove product images." });
      }
    } else {
      // Strip unchanged image fields for non-admins so normal stock/price edits work cleanly
      delete body.imageUrl;
      delete body.imagePublicId;
      delete body.imageLabel;
    }

    Object.assign(product, body);
    await product.save();

    // Immediate notification check (only for tracked inventory items)
    if (product.trackInventory) {
      await RestockAgent.checkAndNotify(product);
    }

    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete product
router.delete("/:id", async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.json({ message: "Deleted" });
});

module.exports = router;