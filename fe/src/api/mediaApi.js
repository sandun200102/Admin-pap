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

// POST /api/media/upload
export const uploadFiles = (files, onProgress) => {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));
  return API.post("/api/media/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => onProgress(Math.round((e.loaded * 100) / e.total)),
  });
};

// DELETE /api/media  (single file, body: { key })
export const deleteMedia = (key) => API.delete("/api/media", { data: { key } });

// DELETE /api/media/batch  (multiple files, body: { keys: [] })
export const deleteMultipleMedia = (keys) =>
  API.delete("/api/media/batch", { data: { keys } });