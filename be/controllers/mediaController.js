import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v4 as uuid } from "uuid";
import multer from "multer";
import dotenv from "dotenv";

dotenv.config();

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.AWS_BUCKET_NAME;
const MEDIA_PREFIX = "media/"; // all images + videos live under this folder in the bucket

// ---------------------------------------------------------------------------
// Multer setup (memory storage — files are buffered then pushed to S3)
// ---------------------------------------------------------------------------

const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpg",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime", // .mov
  "video/webm",
  "video/x-matroska", // .mkv
];

const VIDEO_EXTENSIONS = ["mp4", "mov", "webm", "mkv", "avi"];

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed: ${file.mimetype}`), false);
  }
};

// 500MB per file, up to 10 files per request — tune to your needs.
// NOTE: memory storage buffers the whole file in RAM before upload, so very
// large videos (multi-GB) are better handled with a streaming approach
// (busboy, like your original uploadLargeFile) instead of multer memoryStorage.
export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 1024 * 1024 * 500, files: 10 },
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const getFileType = (key) => {
  const ext = key.split(".").pop().toLowerCase();
  return VIDEO_EXTENSIONS.includes(ext) ? "video" : "image";
};

const buildSignedUrl = (key, expiresIn = 3600) => {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(s3Client, command, { expiresIn });
};

// ---------------------------------------------------------------------------
// UPLOAD — images & videos
// POST /api/media/upload   (multipart/form-data, field name: "files")
// ---------------------------------------------------------------------------

export const uploadMedia = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "No files were uploaded.",
      });
    }

    const uploaded = await Promise.all(
      req.files.map(async (file) => {
        const key = `${MEDIA_PREFIX}${uuid()}-${file.originalname.replace(/\s+/g, "-")}`;

        await s3Client.send(
          new PutObjectCommand({
            Bucket: BUCKET,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          })
        );

        return {
          key,
          type: getFileType(key),
          originalName: file.originalname,
          size: file.size,
          mimetype: file.mimetype,
        };
      })
    );

    return res.status(201).json({
      status: "success",
      count: uploaded.length,
      results: uploaded,
    });
  } catch (err) {
    console.error("UPLOAD MEDIA ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "File upload failed",
      error: err.message,
    });
  }
};

// ---------------------------------------------------------------------------
// VIEW — list all media (images + videos), each with a signed URL
// GET /api/media
// Optional query params: ?type=image | ?type=video  to filter
// ---------------------------------------------------------------------------

export const getAllMedia = async (req, res) => {
  try {
    const { type } = req.query; // "image" | "video" | undefined

    const data = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: MEDIA_PREFIX,
      })
    );

    const contents = (data.Contents || []).filter(
      (item) => item.Key !== MEDIA_PREFIX
    );

    let items = await Promise.all(
      contents.map(async (item) => ({
        key: item.Key,
        type: getFileType(item.Key),
        url: await buildSignedUrl(item.Key),
        lastModified: item.LastModified,
        size: item.Size,
      }))
    );

    if (type === "image" || type === "video") {
      items = items.filter((item) => item.type === type);
    }

    // newest first
    items.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));

    return res.json({
      status: "success",
      count: items.length,
      items,
    });
  } catch (err) {
    console.error("GET ALL MEDIA ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "Error fetching media from S3",
      error: err.message,
    });
  }
};

// ---------------------------------------------------------------------------
// VIEW — get a single media item by key
// GET /api/media/:key   (key must be URL-encoded on the client)
// ---------------------------------------------------------------------------

export const getMediaByKey = async (req, res) => {
  try {
    const key = decodeURIComponent(req.params.key);

    if (!key) {
      return res.status(400).json({ status: "error", message: "Key is required" });
    }

    // confirms the object exists before generating a URL for it
    await s3Client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));

    const url = await buildSignedUrl(key);

    return res.json({
      status: "success",
      key,
      type: getFileType(key),
      url,
    });
  } catch (err) {
    if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
      return res.status(404).json({ status: "error", message: "Media not found" });
    }
    console.error("GET MEDIA BY KEY ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "Error retrieving media from S3",
      error: err.message,
    });
  }
};

// ---------------------------------------------------------------------------
// DELETE — single file
// DELETE /api/media    body: { key }
// ---------------------------------------------------------------------------

export const deleteMedia = async (req, res) => {
  try {
    const { key } = req.body;

    if (!key) {
      return res.status(400).json({ status: "error", message: "File key is required" });
    }

    await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));

    return res.json({
      status: "success",
      message: `File ${key} deleted successfully.`,
    });
  } catch (err) {
    console.error("DELETE MEDIA ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "Failed to delete file",
      error: err.message,
    });
  }
};

// ---------------------------------------------------------------------------
// DELETE — multiple files at once
// DELETE /api/media/batch    body: { keys: [key1, key2, ...] }
// ---------------------------------------------------------------------------

export const deleteMultipleMedia = async (req, res) => {
  try {
    const { keys } = req.body;

    if (!Array.isArray(keys) || keys.length === 0) {
      return res.status(400).json({ status: "error", message: "keys array is required" });
    }

    await s3Client.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: {
          Objects: keys.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );

    return res.json({
      status: "success",
      message: `${keys.length} file(s) deleted successfully.`,
      deleted: keys,
    });
  } catch (err) {
    console.error("BATCH DELETE MEDIA ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "Failed to delete files",
      error: err.message,
    });
  }
};