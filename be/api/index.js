// api/index.js
// Vercel serverless entry point. Wraps the same Express app used locally.
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mediaRoutes from "../routes/mediaRoutes.js";
import authRoutes from "../routes/authRoutes.js";

dotenv.config();

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim());

// Vercel preview deployments get a unique URL per deploy, e.g.
// https://admin-pap-jb2n88l93-sanduns-projects-1b8285f3.vercel.app
// This matches any such preview URL for this project/team so you don't
// have to update CLIENT_URL every time you test a new preview link.
const previewOriginPattern =
  /^https:\/\/admin-pap-[a-z0-9]+-sanduns-projects-1b8285f3\.vercel\.app$/;

app.use(
  cors({
    origin: (origin, callback) => {
      // allow requests with no origin (curl, server-to-server, mobile apps)
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        previewOriginPattern.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);
app.use(express.json());

app.use("/auth", authRoutes);

// Mounted on its own sub-path so routes like GET "/" and GET "/:key"
// inside mediaRoutes.js resolve to /api/media and /api/media/:key
// instead of colliding with other top-level /api/* routes.
app.use("/api/media", mediaRoutes);

app.get("/", (req, res) => res.send("S3 media backend running"));

// NOTE: no app.listen() here — Vercel invokes this exported app
// directly per-request as a serverless function.
export default app;
