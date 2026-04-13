/**
 * ClipChat Backend Server
 * Author: Advait Kalpande <advaitkalpande926@gmail.com>
 *
 * Express API server that powers the ClipChat Chrome extension.
 * Handles YouTube transcript extraction, vector storage, and AI chat.
 */

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import chatRoutes from "./controllers/chat.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ── Security middleware ──────────────────────────────────────────────────────
app.use(helmet());

// ── CORS configuration ───────────────────────────────────────────────────────
const allowedOrigins =
  process.env.NODE_ENV === "production"
    ? process.env.ALLOWED_ORIGINS?.split(",") ?? []
    : ["http://localhost:3000"];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow Chrome extension origins and configured origins
      if (!origin || origin.startsWith("chrome-extension://") || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// ── Rate limiting ────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { error: "Too many requests. Please slow down and try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", apiLimiter);

// ── Request logging ──────────────────────────────────────────────────────────
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

// ── Body parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "ClipChat API",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/chat", chatRoutes);

// ── 404 handler ──────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[ClipChat Error]", err);
  res.status(err.status || 500).json({
    error:
      process.env.NODE_ENV === "production"
        ? "An unexpected error occurred"
        : err.message,
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
});

// ── Start server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🎬  ClipChat API running on port ${PORT}`);
  console.log(`🌍  Environment : ${process.env.NODE_ENV ?? "development"}`);
  console.log(`💚  Health check: http://localhost:${PORT}/health\n`);
});

export default app;
