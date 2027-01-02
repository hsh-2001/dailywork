import axios from "axios";
import { clearSessionAndRedirect } from "@/modules/auth/client/clear-session-and-redirect";

const api = axios.create({
  baseURL: "/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
      void clearSessionAndRedirect();
    }
    return Promise.reject(error);
  },
);

export default api;
