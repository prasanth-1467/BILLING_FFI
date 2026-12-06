const Product = require("../models/Product");
const Notification = require("../models/Notification");

const RestockAgent = {
    checkAndNotify: async (product) => {
        try {
            if (product.trackInventory && product.stockQty <= (product.reorderLevel || 5)) {
                // Escape special characters in product name for regex
                const escapedName = product.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const existingNotification = await Notification.findOne({
                    title: "Low Stock Alert",
                    message: { $regex: escapedName },
                    read: false
                });

                if (!existingNotification) {
                    await Notification.create({
                        title: "Low Stock Alert",
                        message: `Product "${product.name}" is running low on stock (${product.stockQty} remaining). Consider restocking soon.`,
                        type: "alert",
                        priority: "high",
                        actionUrl: "/products"
                    });
                }
            }
        } catch (error) {
            console.error("RestockAgent checkAndNotify Error:", error);
        }
    },

    run: async () => {
        try {
            // Find tracked inventory products with low stock
            const lowStockProducts = await Product.find({
                trackInventory: true,
                $expr: { $lte: ["$stockQty", { $ifNull: ["$reorderLevel", 5] }] }
            });

            for (const product of lowStockProducts) {
                await RestockAgent.checkAndNotify(product);
            }
        } catch (error) {
            console.error("RestockAgent run Error:", error);
        }
    }
};

module.exports = RestockAgent;
