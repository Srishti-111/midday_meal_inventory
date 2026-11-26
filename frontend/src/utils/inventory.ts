import {
  getIngredientByName,
  INGREDIENTS,
  type IngredientConfig,
} from "../config/ingredients";
import type { InventoryItem } from "../types/inventory";
import { getStockStatus } from "./formatters";

/** Accepts numbers and numeric strings (Decimal/Numeric columns often serialize as strings). */
const toNumber = (value: unknown): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

/**
 * Validate the GET /api/inventory payload. A record is dropped only when it
 * truly cannot be used (no stock value, or neither a valid ingredient_code
 * nor an exact ingredient name). Dropped records are logged.
 */
export const parseInventoryResponse = (payload: unknown): InventoryItem[] => {
  const raw =
    payload && typeof payload === "object" && "data" in payload
      ? (payload as { data: unknown }).data
      : payload;

  if (!Array.isArray(raw)) {
    throw new Error("Unexpected inventory response format.");
  }

  const items: InventoryItem[] = [];

  for (const record of raw) {
    const r = (record ?? {}) as Record<string, unknown>;

    const name = typeof r.ingredient === "string" ? r.ingredient : "";
    const code =
      toNumber(r.ingredient_code) ?? getIngredientByName(name)?.code ?? null;
    const currentStock = toNumber(r.current_stock);

    if (code === null || currentStock === null) {
      console.warn("Skipping unusable inventory record:", record);
      continue;
    }

    items.push({
      id: toNumber(r.id) ?? code,
      ingredient_code: code,
      ingredient: name,
      current_stock: currentStock,
      // NULL minimum_stock in the backend means "not set" -> 0
      minimum_stock: toNumber(r.minimum_stock) ?? 0,
      unit: typeof r.unit === "string" && r.unit ? r.unit : "kg",
    });
  }

  return items;
};

export interface IngredientInventory {
  config: IngredientConfig;
  /** undefined when the backend has no record for this ingredient */
  record?: InventoryItem;
}

/**
 * One row per configured ingredient, matched by ingredient_code (never by
 * array position or by DB id). Missing backend records stay undefined.
 */
export const mergeWithIngredients = (
  items: InventoryItem[]
): IngredientInventory[] =>
  INGREDIENTS.map((config) => ({
    config,
    record: items.find((item) => item.ingredient_code === config.code),
  }));

/** Low-stock rule from the backend spec. */
export const isLowStock = (item: InventoryItem): boolean =>
  item.current_stock <= item.minimum_stock;

/**
 * Badge for an inventory row. With no minimum configured (0) a stock level
 * cannot be judged, so it is NOT reported as "Healthy".
 */
export const getInventoryStatus = (
  item: InventoryItem
): { status: string; label: string } => {
  if (item.minimum_stock <= 0) {
    return item.current_stock <= 0
      ? { status: "critical", label: "Out of stock" }
      : { status: "unset", label: "Minimum not set" };
  }

  const status = getStockStatus(item.current_stock, item.minimum_stock);

  return {
    status,
    label:
      status === "healthy"
        ? "Healthy"
        : status === "low"
        ? "Low Stock"
        : "Critical",
  };
};
