// src/api/mediaApi.js
import axios from "axios";

const API = axios.create({ baseURL: import.meta.env.VITE_API_URL });

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// GET /api/media  (list all)
export const fetchMedia = (type) =>
  API.get("/api/media", { params: type ? { type } : {} });

// GET /api/media/:key  (single item, if you ever need it)
export const fetchMediaByKey = (key) =>
  API.get(`/api/media/${encodeURIComponent(key)}`);

// POST /api/media/upload  (images, or any files with no per-file metadata)
export const uploadFiles = (files, onProgress) => {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));
  return API.post("/api/media/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => onProgress(Math.round((e.loaded * 100) / e.total)),
  });
};

// POST /api/media/presign  ->  { key, uploadUrl }
const getPresignedUrl = (filename, mimetype) =>
  API.post("/api/media/presign", { filename, mimetype });

// POST /api/media/confirm  (after the direct S3 PUT succeeds)
const confirmUpload = (payload) => API.post("/api/media/confirm", payload);

// Videos go STRAIGHT to S3 with a presigned URL instead of through our
// backend's /api/media/upload. Vercel Serverless Functions cap the
// request body at 4.5MB (platform-level, not something multer's limits
// can override), so routing a video through the function 413s before it
// even reaches our code. This 3-step flow avoids that entirely:
//   1) ask our backend for a presigned S3 PUT URL (tiny JSON request)
//   2) PUT the file directly to S3 from the browser (plain axios.put,
//      not the `API` instance above — S3 doesn't want our Authorization
//      header or baseURL)
//   3) tell our backend the upload succeeded so it can save the
//      description/country metadata to Mongo
export const uploadVideo = async (file, { description, country }, onProgress) => {
  const presign = await getPresignedUrl(file.name, file.type);
  const { key, uploadUrl } = presign.data;

  await axios.put(uploadUrl, file, {
    headers: { "Content-Type": file.type },
    onUploadProgress: (e) => onProgress(Math.round((e.loaded * 100) / e.total)),
  });

  return confirmUpload({
    key,
    originalName: file.name,
    size: file.size,
    mimetype: file.type,
    description,
    country,
  });
};

// PATCH /api/media/:key/meta  (edit description/country of an existing video)
export const updateVideoMeta = (key, { description, country }) =>
  API.patch(`/api/media/${encodeURIComponent(key)}/meta`, { description, country });

// DELETE /api/media  (single file, body: { key })
export const deleteMedia = (key) => API.delete("/api/media", { data: { key } });

// DELETE /api/media/batch  (multiple files, body: { keys: [] })
export const deleteMultipleMedia = (keys) =>
  API.delete("/api/media/batch", { data: { keys } });