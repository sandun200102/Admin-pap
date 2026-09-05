// src/api/authApi.js
import axios from "axios";

const API = axios.create({ baseURL: import.meta.env.VITE_API_URL });

export const login = (username, password) =>
  API.post("/auth/login", { username, password });