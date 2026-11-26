import type {
  InventoryTransaction,
  TransactionStatus,
  TransactionType,
} from "../types/transaction";

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Validate GET /api/inventory/transactions. Accepts `{ data: [...] }` or a
 * bare array. Invalid records are skipped (logged), never crash the UI.
 * Result is sorted newest first.
 */
export const parseTransactionsResponse = (
  payload: unknown
): InventoryTransaction[] => {
  const raw =
    payload && typeof payload === "object" && "data" in payload
      ? (payload as { data: unknown }).data
      : payload;

  if (!Array.isArray(raw)) {
    throw new Error("Unexpected transactions response format.");
  }

  const result: InventoryTransaction[] = [];

  for (const record of raw) {
    const r = (record ?? {}) as Record<string, unknown>;
    const type = r.transaction_type;
    const createdAt = r.created_at ?? r.timestamp;

    if (
      typeof r.transaction_id === "string" &&
      isNumber(r.ingredient_code) &&
      (type === "IN" || type === "OUT") &&
      isNumber(r.measured_weight) &&
      typeof createdAt === "string"
    ) {
      const status: TransactionStatus =
        r.status === "FAILED" ? "FAILED" : "SUCCESS";

      result.push({
        transaction_id: r.transaction_id,
        ingredient_code: r.ingredient_code,
        transaction_type: type as TransactionType,
        measured_weight: r.measured_weight,
        device_id: typeof r.device_id === "string" ? r.device_id : "—",
        created_at: createdAt,
        device_timestamp:
          typeof r.device_timestamp === "string" ? r.device_timestamp : null,
        status,
        error: typeof r.error === "string" ? r.error : null,
        previous_stock: isNumber(r.previous_stock)
          ? r.previous_stock
          : isNumber(r.stock_before)
          ? r.stock_before
          : null,
        updated_stock: isNumber(r.updated_stock)
          ? r.updated_stock
          : isNumber(r.stock_after)
          ? r.stock_after
          : null,
        unit: typeof r.unit === "string" && r.unit ? r.unit : "kg",
      });
    } else {
      console.warn("Skipping invalid transaction record:", record);
    }
  }

  const unique = Array.from(
    new Map(result.map((tx) => [tx.transaction_id, tx])).values()
  );

  return unique.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
};

/** Turn a backend error code / message into a clear user-facing message. */
export const describeTransactionError = (
  error: string | null | undefined
): string => {
  const text = (error ?? "").toLowerCase();

  if (!text) {
    return "The backend rejected this transaction.";
  }

  if (text.includes("insufficient")) {
    return "Insufficient stock: the measured quantity is more than the stock available.";
  }

  if (text.includes("duplicate") || text.includes("already processed")) {
    return "Duplicate transaction: this weighing was already processed. Stock was not changed.";
  }

  if (
    text.includes("invalid") ||
    text.includes("out of range") ||
    text.includes("positive") ||
    text.includes("unstable")
  ) {
    return "Invalid reading: the measured weight was rejected. Please weigh again.";
  }

  if (text.includes("unauthor") || text.includes("device")) {
    return "Unauthorized device: the backend did not accept this hardware device.";
  }

  return error ?? "The backend rejected this transaction.";
};
