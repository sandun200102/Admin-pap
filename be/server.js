// import express from "express";
// import cors from "cors";
// import dotenv from "dotenv";
// import mediaRoutes from "./routes/mediaRoutes.js";
// import authRoutes from "./routes/authRoutes.js";

// dotenv.config();

// const app = express();

// app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
// app.use(express.json());

// app.use("/auth", authRoutes);

// // Mounted on its own sub-path so routes like GET "/" and GET "/:key"
// // inside mediaRoutes.js resolve to /api/media and /api/media/:key
// // instead of colliding with other top-level /api/* routes.
// app.use("/api/media", mediaRoutes);

// app.get("/", (req, res) => res.send("S3 media backend running"));

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mediaRoutes from "./routes/mediaRoutes.js";
import authRoutes from "./routes/authRoutes.js";

dotenv.config();

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/api/media", mediaRoutes);

app.get("/", (req, res) => res.send("S3 media backend running"));

export default app;