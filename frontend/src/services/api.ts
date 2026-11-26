import axios from "axios";

import { API_BASE_URL } from "../config/api";
import type { InventoryItem } from "../types/inventory";
import type { InventoryTransaction } from "../types/transaction";
import { parseInventoryResponse } from "../utils/inventory";
import { parseTransactionsResponse } from "../utils/transactions";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

export const inventoryApi = {
  /** GET /api/inventory - validated, read-only list of inventory records */
  getAll: async (): Promise<InventoryItem[]> => {
    const response = await api.get("/api/inventory");
    return parseInventoryResponse(response.data);
  },
  // No update/create/delete here on purpose: stock changes only through
  // load-cell transactions (ESP32) or the separate admin-only correction flow.
};

export const transactionsApi = {
  /**
   * GET /api/inventory/transactions - history of load-cell transactions.
   * NOTE: path assumed to mirror the POST endpoint; confirm with backend.
   * The frontend never POSTs transactions (no manual quantity entry).
   */
  getAll: async (): Promise<InventoryTransaction[]> => {
    const response = await api.get("/api/inventory/transactions");
    return parseTransactionsResponse(response.data);
  },
};

export const mlApi = {
  predict: (data: {
    ingredient: string;
    students_present: number;
    meals_served: number;
    previous_day_consumption: number;
    rolling_7_day_consumption: number;
    day_of_week_num: number;
    month_num: number;
    holiday: number;
    current_stock: number;
    received_quantity: number;
  }) => api.post("/api/ml/predict", data),
};

export default api;