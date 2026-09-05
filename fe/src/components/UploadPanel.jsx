// src/components/UploadPanel.jsx
import { useState, useCallback } from "react";
import { UploadCloud, Film, X } from "lucide-react";
import { uploadFiles, uploadVideo } from "../api/mediaApi";
import { COUNTRIES } from "../constants/countries";
import Toast from "./Toast";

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
  const [imageProgress, setImageProgress] = useState(0);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null); // { message, type }

  // Videos wait here (with description/country filled in) before upload.
  // Shape: { id, file, description, country, progress, uploading }
  const [pendingVideos, setPendingVideos] = useState([]);

  const showToast = (message, type = "success") => setToast({ message, type });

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
          uploading: false,
        })),
      ]);
    }

    // Images have no metadata to collect, upload immediately.
    if (images.length) {
      setUploading(true);
      setImageProgress(0);
      setError("");
      try {
        await uploadFiles(images, setImageProgress);
        onUploaded();
        showToast(
          images.length === 1
            ? "Image uploaded successfully!"
            : `${images.length} images uploaded successfully!`
        );
      } catch (err) {
        const msg = err.response?.data?.message || "Upload failed";
        setError(msg);
        showToast(msg, "error");
      } finally {
        setUploading(false);
        setImageProgress(0);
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
    updatePendingVideo(video.id, "uploading", true);
    try {
      await uploadVideo(
        video.file,
        { description: video.description, country: video.country },
        (pct) => updatePendingVideo(video.id, "progress", pct)
      );
      removePendingVideo(video.id);
      onUploaded();
      showToast("Video uploaded successfully!");
    } catch (err) {
      const msg = err.response?.data?.message || "Video upload failed";
      setError(msg);
      showToast(msg, "error");
      updatePendingVideo(video.id, "uploading", false);
    }
  };

  return (
    <div>
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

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
          <div className="mt-4 max-w-xs mx-auto">
            <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-blue-600 h-2.5 transition-all duration-150"
                style={{ width: `${imageProgress}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">{imageProgress}% uploaded</p>
          </div>
        )}
        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      </div>

      {pendingVideos.length > 0 && (
        <div className="mt-4 space-y-3">
          {pendingVideos.map((video) => (
            <div
              key={video.id}
              className="border rounded-lg p-4 bg-white shadow-sm flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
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
                    disabled={video.uploading}
                    onChange={(e) => updatePendingVideo(video.id, "description", e.target.value)}
                    placeholder="What's this video about?"
                    className="w-full border rounded-md px-2 py-1.5 text-sm disabled:bg-gray-100"
                  />
                </div>

                <div className="sm:w-48">
                  <label className="block text-xs text-gray-500 mb-1">Country</label>
                  <select
                    value={video.country}
                    disabled={video.uploading}
                    onChange={(e) => updatePendingVideo(video.id, "country", e.target.value)}
                    className="w-full border rounded-md px-2 py-1.5 text-sm disabled:bg-gray-100"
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
                    disabled={video.uploading}
                    className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    {video.uploading ? `${video.progress}%` : "Upload video"}
                  </button>
                  {!video.uploading && (
                    <button
                      onClick={() => removePendingVideo(video.id)}
                      className="p-1.5 text-gray-400 hover:text-red-500"
                      title="Remove"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              {video.uploading && (
                <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2 transition-all duration-150"
                    style={{ width: `${video.progress}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
