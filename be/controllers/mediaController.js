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
import { connectDB } from "../config/db.js";
import Video from "../models/Video.js";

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

    // Optional metadata for videos — sent as plain fields (applies to every
    // video file in this request) since the frontend uploads one video at a
    // time when metadata is attached.
    const { description = "", country = "" } = req.body;

    const uploaded = await Promise.all(
      req.files.map(async (file) => {
        const key = `${MEDIA_PREFIX}${uuid()}-${file.originalname.replace(/\s+/g, "-")}`;
        const type = getFileType(key);

        await s3Client.send(
          new PutObjectCommand({
            Bucket: BUCKET,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          })
        );

        // Videos get a companion record in MongoDB holding the
        // description + country the user entered for it.
        if (type === "video") {
          try {
            await connectDB();
            await Video.create({
              key,
              originalName: file.originalname,
              description,
              country,
              size: file.size,
              mimetype: file.mimetype,
            });
          } catch (dbErr) {
            // Don't fail the whole upload if Mongo write fails — the file
            // is already safely in S3. Log it so it can be investigated.
            console.error("MONGO SAVE VIDEO META ERROR:", dbErr);
          }
        }

        return {
          key,
          type,
          originalName: file.originalname,
          size: file.size,
          mimetype: file.mimetype,
          description: type === "video" ? description : undefined,
          country: type === "video" ? country : undefined,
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

    // Pull description/country for every video in one query and index by
    // key so we can merge it into the S3 listing below.
    let videoMetaByKey = {};
    try {
      await connectDB();
      const videoDocs = await Video.find(
        { key: { $in: contents.map((c) => c.Key) } },
        "key description country"
      ).lean();
      videoMetaByKey = Object.fromEntries(
        videoDocs.map((v) => [v.key, { description: v.description, country: v.country }])
      );
    } catch (dbErr) {
      console.error("MONGO FETCH VIDEO META ERROR:", dbErr);
    }

    let items = await Promise.all(
      contents.map(async (item) => {
        const itemType = getFileType(item.Key);
        const base = {
          key: item.Key,
          type: itemType,
          url: await buildSignedUrl(item.Key),
          lastModified: item.LastModified,
          size: item.Size,
        };

        if (itemType === "video") {
          const meta = videoMetaByKey[item.Key] || { description: "", country: "" };
          return { ...base, ...meta };
        }

        return base;
      })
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
    const type = getFileType(key);

    let meta = {};
    if (type === "video") {
      try {
        await connectDB();
        const doc = await Video.findOne({ key }, "description country").lean();
        meta = { description: doc?.description || "", country: doc?.country || "" };
      } catch (dbErr) {
        console.error("MONGO FETCH VIDEO META ERROR:", dbErr);
      }
    }

    return res.json({
      status: "success",
      key,
      type,
      url,
      ...meta,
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
// UPDATE — description / country for an existing video
// PATCH /api/media/:key/meta   body: { description, country }
// ---------------------------------------------------------------------------

export const updateVideoMeta = async (req, res) => {
  try {
    const key = decodeURIComponent(req.params.key);
    const { description, country } = req.body;

    if (getFileType(key) !== "video") {
      return res.status(400).json({
        status: "error",
        message: "Description/country metadata only applies to videos.",
      });
    }

    await connectDB();

    const update = {};
    if (description !== undefined) update.description = description;
    if (country !== undefined) update.country = country;

    const doc = await Video.findOneAndUpdate(
      { key },
      { $set: update },
      { new: true, upsert: false }
    ).lean();

    if (!doc) {
      return res.status(404).json({
        status: "error",
        message: "No metadata record found for this video.",
      });
    }

    return res.json({
      status: "success",
      key,
      description: doc.description,
      country: doc.country,
    });
  } catch (err) {
    console.error("UPDATE VIDEO META ERROR:", err);
    return res.status(500).json({
      status: "error",
      message: "Failed to update video metadata",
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

    try {
      await connectDB();
      await Video.deleteOne({ key });
    } catch (dbErr) {
      console.error("MONGO DELETE VIDEO META ERROR:", dbErr);
    }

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

    try {
      await connectDB();
      await Video.deleteMany({ key: { $in: keys } });
    } catch (dbErr) {
      console.error("MONGO BATCH DELETE VIDEO META ERROR:", dbErr);
    }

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