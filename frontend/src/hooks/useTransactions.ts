import { isAxiosError } from "axios";
import { useCallback, useEffect, useState } from "react";

import { transactionsApi } from "../services/api";
import type { InventoryTransaction } from "../types/transaction";

/**
 * Fetches the transaction history from the backend and (optionally) polls it.
 * The list is read-only: transactions are created by the ESP32 only.
 */
export const useTransactions = (pollMs = 0) => {
  const [transactions, setTransactions] = useState<InventoryTransaction[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError("");
      setTransactions(await transactionsApi.getAll());
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Transactions API error:", err);
      setError(
        isAxiosError(err) && err.response?.status === 404
          ? "The transaction history endpoint is not available on the backend yet (GET /api/inventory/transactions returned 404)."
          : "Unable to load transactions. Check the backend connection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();

    if (!pollMs) {
      return;
    }

    const interval = window.setInterval(refresh, pollMs);
    return () => window.clearInterval(interval);
  }, [refresh, pollMs]);

  return { transactions, loading, error, lastUpdated, refresh };
};
