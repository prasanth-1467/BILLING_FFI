const express = require("express");
const mongoose = require("mongoose");
// DNS server override removed as it may interfere with system settings

require("dotenv").config();
const cors = require("cors");
const morgan = require("morgan");
const { requireAuth, requireRole } = require("./middleware/auth");

const app = express();
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,https://billing-ffi.vercel.app"
)
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOriginPatterns = [
  /^https:\/\/billing-ffi(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/billing-[a-z0-9-]+-prasanthpts-projects\.vercel\.app$/
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (
        allowedOrigins.includes(normalized) ||
        allowedOriginPatterns.some((re) => re.test(normalized))
      ) {
        return callback(null, true);
      }
      return callback(new Error("CORS policy: origin not allowed"));
    }
  })
);
app.use(express.json());
app.use(morgan("dev"));

mongoose.connect(process.env.MONGO_URI, {
  family: 4,
  serverSelectionTimeoutMS: 5000,
  minPoolSize: 1,
  maxPoolSize: 10,
  socketTimeoutMS: 45000,
})
  .then(async () => {
    console.log("MongoDB Connected");
    try {
      const BusinessSettings = require("./models/BusinessSettings");
      const exists = await BusinessSettings.findOne();
      if (!exists) {
        await BusinessSettings.create({ defaultTheme: "indigo" });
        console.log("Default BusinessSettings seeded.");
      }
    } catch (e) {
      console.error("Failed to seed business settings:", e);
    }
  })
  .catch(err => console.log(err));


app.use("/api/products", requireAuth, require("./routes/productRoutes"));
app.use("/api/customers", requireAuth, require("./routes/customerRoutes"));
app.use("/api/quotations", requireAuth, require("./routes/quotationRoutes"));
app.use("/api/invoices", requireAuth, require("./routes/invoiceRoutes"));
app.use("/api/stats", requireAuth, require("./routes/statsRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/suppliers", requireAuth, require("./routes/supplierRoutes"));
app.use("/api/purchase-orders", requireAuth, require("./routes/purchaseOrderRoutes"));
app.use("/api/notifications", requireAuth, require("./routes/notificationRoutes"));
app.use("/api/settings", requireAuth, require("./routes/settingsRoutes"));


app.get("/health", async (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  if (isDbConnected && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
    } catch (e) {
      // Ignore ping errors so health check still succeeds
    }
  }
  res.status(200).json({
    status: "OK",
    uptime: process.uptime(),
    dbConnected: isDbConnected,
    timestamp: new Date()
  });
});

app.get("/", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Billing API is running",
    timestamp: new Date()
  });
});

// Debug endpoint to check env variables (admin-only, disabled in production)
app.get("/api/debug/env", requireAuth, requireRole("admin"), (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(404).json({ error: "Not found" });
  }
  res.json({
    RESEND_API_KEY: !!process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM || "onboarding@resend.dev",
    EMAIL_USER: !!process.env.EMAIL_USER,
    EMAIL_PASS: !!process.env.EMAIL_PASS,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL || "not set",
    MONGO_URI: !!process.env.MONGO_URI,
    PORT: process.env.PORT || "5000",
    NODE_ENV: process.env.NODE_ENV || "development"
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  // Start Agent Runner
  const AgentRunner = require("./agents/AgentRunner");
  // Optional: Run agents immediately on startup for testing
  // AgentRunner.runAgents(); 
});
