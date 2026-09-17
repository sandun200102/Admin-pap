import { Router } from "express";
import {
  upload,
  uploadMedia,
  getUploadUrl,
  confirmUpload,
  getAllMedia,
  getMediaByKey,
  updateVideoMeta,
  deleteMedia,
  deleteMultipleMedia,
} from "../controllers/mediaController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Upload one or more images (small files only — this still goes through
// our server, so it's subject to Vercel's 4.5MB request body limit).
// Protected: requires a valid Bearer token
router.post("/upload", requireAuth, upload.array("files", 10), uploadMedia);

// Get a presigned S3 PUT URL — used for videos so the file goes straight
// from the browser to S3 and never touches our 4.5MB-limited function.
// Protected: requires a valid Bearer token
router.post("/presign", requireAuth, getUploadUrl);

// Record metadata (description/country) after a successful direct-to-S3
// upload. Protected: requires a valid Bearer token
router.post("/confirm", requireAuth, confirmUpload);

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