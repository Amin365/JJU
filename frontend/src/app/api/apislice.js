import axios from "axios";
import store from "../store.js";
const API_URL = import.meta.env.PROD 
  ? `${import.meta.env.VITE_BACKEND_URL}/api` 
  : 'http://localhost:5000/api';



const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ✅ Attach token on requests
api.interceptors.request.use((config) => {
  const state = store.getState();
  const token = state.auth?.token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
