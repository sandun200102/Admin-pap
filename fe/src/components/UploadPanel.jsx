// src/components/UploadPanel.jsx
import { useState, useCallback } from "react";
import { UploadCloud, Film, X } from "lucide-react";
import { uploadFiles, uploadVideo } from "../api/mediaApi";
import { COUNTRIES } from "../constants/countries";

const VIDEO_EXTENSIONS = ["mp4", "mov", "webm", "mkv", "avi"];

const isVideoFile = (file) => {
  if (file.type?.startsWith("video/")) return true;
  const ext = file.name.split(".").pop().toLowerCase();
  return VIDEO_EXTENSIONS.includes(ext);
};

let nextId = 0;

export default function UploadPanel({ onUploaded }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Videos wait here (with description/country filled in) before upload.
  // Shape: { id, file, description, country, progress }
  const [pendingVideos, setPendingVideos] = useState([]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList);
    if (!files.length) return;

    const videos = files.filter(isVideoFile);
    const images = files.filter((f) => !isVideoFile(f));

    // Videos need a description + country first, so just stage them.
    if (videos.length) {
      setPendingVideos((prev) => [
        ...prev,
        ...videos.map((file) => ({
          id: nextId++,
          file,
          description: "",
          country: "",
          progress: 0,
        })),
      ]);
    }

    // Images have no metadata to collect, upload immediately.
    if (images.length) {
      setUploading(true);
      setError("");
      try {
        await uploadFiles(images, () => {});
        onUploaded();
      } catch (err) {
        setError(err.response?.data?.message || "Upload failed");
      } finally {
        setUploading(false);
      }
    }
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }, []);

  const updatePendingVideo = (id, field, value) => {
    setPendingVideos((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: value } : v))
    );
  };

  const removePendingVideo = (id) => {
    setPendingVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const submitVideo = async (video) => {
    if (!video.description.trim() || !video.country) {
      setError("Please add a description and select a country for the video.");
      return;
    }
    setError("");
    try {
      await uploadVideo(
        video.file,
        { description: video.description, country: video.country },
        (pct) => updatePendingVideo(video.id, "progress", pct)
      );
      removePendingVideo(video.id);
      onUploaded();
    } catch (err) {
      setError(err.response?.data?.message || "Video upload failed");
    }
  };

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors
          ${dragging ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-white"}`}
      >
        <UploadCloud className="mx-auto mb-3 text-gray-400" size={40} />
        <p className="text-gray-600 mb-3">Drag & drop images or videos here</p>
        <label className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700">
          Browse files
          <input
            type="file"
            multiple
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {uploading && (
          <p className="text-sm text-gray-500 mt-3">Uploading images…</p>
        )}
        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      </div>

      {pendingVideos.length > 0 && (
        <div className="mt-4 space-y-3">
          {pendingVideos.map((video) => (
            <div
              key={video.id}
              className="border rounded-lg p-4 bg-white shadow-sm flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex items-center gap-2 sm:w-40 shrink-0">
                <Film size={18} className="text-gray-400" />
                <span className="text-sm text-gray-700 truncate" title={video.file.name}>
                  {video.file.name}
                </span>
              </div>

              <div className="flex-1">
                <label className="block text-xs text-gray-500 mb-1">Description</label>
                <input
                  type="text"
                  value={video.description}
                  onChange={(e) => updatePendingVideo(video.id, "description", e.target.value)}
                  placeholder="What's this video about?"
                  className="w-full border rounded-md px-2 py-1.5 text-sm"
                />
              </div>

              <div className="sm:w-48">
                <label className="block text-xs text-gray-500 mb-1">Country</label>
                <select
                  value={video.country}
                  onChange={(e) => updatePendingVideo(video.id, "country", e.target.value)}
                  className="w-full border rounded-md px-2 py-1.5 text-sm"
                >
                  <option value="">Select country</option>
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => submitVideo(video)}
                  disabled={video.progress > 0 && video.progress < 100}
                  className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                >
                  {video.progress > 0 && video.progress < 100
                    ? `${video.progress}%`
                    : "Upload video"}
                </button>
                <button
                  onClick={() => removePendingVideo(video.id)}
                  className="p-1.5 text-gray-400 hover:text-red-500"
                  title="Remove"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
