import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Extract a clean user-facing error message and field error map from Axios errors
export function getApiError(error, fallback = "Something went wrong. Please try again.") {
  const payload = error?.response?.data;
  const fieldErrors = {};

  if (Array.isArray(payload?.errors)) {
    payload.errors.forEach((item) => {
      if (item.field) {
        fieldErrors[item.field] = item.message;
      }
    });
  }

  return {
    message: payload?.message || error?.message || fallback,
    status: error?.response?.status || 0,
    fieldErrors,
  };
}

export default api;
