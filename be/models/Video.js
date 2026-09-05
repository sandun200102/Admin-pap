// models/Video.js
import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    // The S3 object key — this is how we tie a Mongo record back to the
    // actual file living in the bucket.
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    country: {
      type: String,
      default: "",
      trim: true,
    },
    size: Number,
    mimetype: String,
  },
  { timestamps: true }
);

export default mongoose.models.Video || mongoose.model("Video", videoSchema);
