import { Router } from "express";
import {
  upload,
  uploadMedia,
  getAllMedia,
  getMediaByKey,
  deleteMedia,
  deleteMultipleMedia,
} from "../controllers/mediaController.js";

const router = Router();

// Upload one or more images/videos — field name must be "files"
router.post("/upload", upload.array("files", 10), uploadMedia);

// List all media (optionally ?type=image or ?type=video)
router.get("/", getAllMedia);

// Get a single media item by its S3 key (key must be URL-encoded)
router.get("/:key", getMediaByKey);

// Delete a single file — body: { key }
router.delete("/", deleteMedia);

// Delete multiple files at once — body: { keys: [] }
router.delete("/batch", deleteMultipleMedia);

export default router;