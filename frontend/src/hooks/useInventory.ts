import { useCallback, useEffect, useState } from "react";

import { inventoryApi } from "../services/api";
import type { InventoryItem } from "../types/inventory";

/**
 * Inventory straight from GET /api/inventory, optionally polled so stock
 * changes made by load-cell transactions show up without a manual reload.
 */
export const useInventory = (pollMs = 0) => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError("");
      setItems(await inventoryApi.getAll());
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Inventory API error:", err);
      setError(
        "Unable to load inventory. Please check that the backend server is running."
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

  return { items, loading, error, lastUpdated, refresh };
};
