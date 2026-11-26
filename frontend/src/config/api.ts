/**
 * Backend base URL. Set VITE_API_BASE_URL in .env to the LAN IP of the
 * backend laptop, e.g. http://192.168.1.10:8000 (not localhost when the
 * frontend runs on a different laptop). Restart `npm run dev` after editing.
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || "http://<BACKEND_LAPTOP_IP>:8000";
