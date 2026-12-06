const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  productCode: { type: String, unique: true },
  name: String,
  hsn: String,
  category: { type: String, default: "General" },
  unit: String,
  gstRate: Number,
  purchasePrice: { type: Number, default: 0 },
  sellingPrice: Number,
  stockQty: { type: Number, default: 0 },
  reorderLevel: { type: Number, default: 5 },
  trackInventory: { type: Boolean, default: false },
  sourcingType: {
    type: String,
    enum: ["in_house", "procured_on_order"],
    default: "procured_on_order"
  },
  imageUrl: { type: String, default: "" },
  imagePublicId: { type: String, default: "" },
  imageLabel: { type: String, default: "" },
  status: { type: String, default: "On-Order" }
});

// Auto-update status based on inventory tracking & stock
productSchema.pre("save", function () {
  if (!this.trackInventory) {
    this.status = this.sourcingType === "in_house" ? "In-House" : "On-Order";
    return;
  }
  if (this.stockQty !== undefined) {
    if (this.stockQty <= 0) {
      this.status = "Out of Stock";
    } else {
      this.status = "In Stock";
    }
  }
});

module.exports = mongoose.model("Product", productSchema);