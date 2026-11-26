export type TransactionType = "IN" | "OUT";

export type TransactionStatus = "SUCCESS" | "FAILED";

/**
 * One load-cell transaction as returned by GET /api/inventory/transactions.
 * Created only by the ESP32 (POST /api/inventory/transactions); the frontend
 * never creates or edits transactions.
 */
export interface InventoryTransaction {
  transaction_id: string;
  ingredient_code: number;
  transaction_type: TransactionType;
  /** Measured quantity in kg */
  measured_weight: number;
  device_id: string;
  /** Server timestamp (ISO) */
  created_at: string;
  device_timestamp?: string | null;
  status: TransactionStatus;
  /** Backend error code / message when status is FAILED */
  error?: string | null;
  /** Stock before / after this transaction (backend contract fields) */
  previous_stock?: number | null;
  updated_stock?: number | null;
  unit?: string;
}
