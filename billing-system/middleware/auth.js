const jwt = require("jsonwebtoken");
const User = require("../models/User");

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production.");
  }
  return process.env.JWT_SECRET || "secretkey";
};

/**
 * Verify Bearer JWT and attach active user document to req.user.
 */
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ error: "Invalid token." });
    }

    const user = await User.findById(decoded.userId).select("username role isActive");
    if (!user) {
      return res.status(401).json({ error: "User not found." });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: "Account is deactivated. Contact administrator." });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
};

/**
 * Restrict route access to users whose role is in the allowed list.
 */
const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: "Insufficient permissions for this action." });
  }
  next();
};

/**
 * Lightweight in-memory sliding-window rate limiter for login attempts.
 */
const createLoginRateLimiter = ({ windowMs = 15 * 60 * 1000, maxAttempts = 20 } = {}) => {
  const attempts = new Map();

  return (req, res, next) => {
    const key = req.ip || req.headers["x-forwarded-for"] || "unknown";
    const now = Date.now();
    const recent = (attempts.get(key) || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= maxAttempts) {
      return res.status(429).json({
        error: "Too many login attempts. Please wait a few minutes and try again."
      });
    }

    recent.push(now);
    attempts.set(key, recent);
    next();
  };
};

module.exports = {
  getJwtSecret,
  requireAuth,
  requireRole,
  createLoginRateLimiter
};
