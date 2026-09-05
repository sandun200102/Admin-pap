import { Router } from "express";
import {
  upload,
  uploadMedia,
  getAllMedia,
  getMediaByKey,
  updateVideoMeta,
  deleteMedia,
  deleteMultipleMedia,
} from "../controllers/mediaController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Upload one or more images/videos — field name must be "files"
// Protected: requires a valid Bearer token
router.post("/upload", requireAuth, upload.array("files", 10), uploadMedia);

// List all media (optionally ?type=image or ?type=video)
router.get("/", getAllMedia);

// Get a single media item by its S3 key (key must be URL-encoded)
router.get("/:key", getMediaByKey);

// Update description/country for an existing video — key must be URL-encoded
// Protected: requires a valid Bearer token
router.patch("/:key/meta", requireAuth, updateVideoMeta);

// Delete a single file — body: { key }
// Protected: requires a valid Bearer token
router.delete("/", requireAuth, deleteMedia);

// Delete multiple files at once — body: { keys: [] }
// Protected: requires a valid Bearer token
router.delete("/batch", requireAuth, deleteMultipleMedia);

export default router;