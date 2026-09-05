// api/index.js
// Vercel serverless entry point. Wraps the same Express app used locally.
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mediaRoutes from "../routes/mediaRoutes.js";
import authRoutes from "../routes/authRoutes.js";

dotenv.config();

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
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
