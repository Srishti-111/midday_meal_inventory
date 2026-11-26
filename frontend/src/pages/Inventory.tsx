import { useMemo } from "react";
import { Cpu, RefreshCw } from "lucide-react";

import DataTable from "../components/DataTable";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";

import { getIngredientLabel } from "../config/ingredients";
import { useInventory } from "../hooks/useInventory";
import { formatNumber, formatStock } from "../utils/formatters";
import {
  getInventoryStatus,
  mergeWithIngredients,
  type IngredientInventory,
} from "../utils/inventory";

const POLL_MS = 5000;

/**
 * Read-only inventory view. Normal users cannot edit stock here:
 * balances change only through load-cell (ESP32) IN/OUT transactions.
 * Admin-only corrections are a separate, authenticated flow.
 */
const Inventory = () => {
  const { items, loading, error, lastUpdated, refresh } =
    useInventory(POLL_MS);

  const rows = useMemo(() => mergeWithIngredients(items), [items]);

  const missing = <span className="text-sm text-gray-400">Not available</span>;

  const columns = [
    {
      key: "ingredient",
      header: "Ingredient",
      render: ({ config }: IngredientInventory) => (
        <span className="font-semibold text-gray-800">
          {getIngredientLabel(config.code)}
        </span>
      ),
    },
    {
      key: "current_stock",
      header: "Current Stock",
      render: ({ record }: IngredientInventory) =>
        record ? (
          <span className="font-medium text-gray-700">
            {formatStock(record.current_stock, record.unit)}
          </span>
        ) : (
          missing
        ),
    },
    {
      key: "minimum_stock",
      header: "Minimum Stock",
      render: ({ record }: IngredientInventory) =>
        record ? (
          <span className="text-gray-600">
            {formatStock(record.minimum_stock, record.unit)}
          </span>
        ) : (
          missing
        ),
    },
    {
      key: "status",
      header: "Status",
      render: ({ record }: IngredientInventory) => {
        if (!record) {
          return <StatusBadge status="low" label="No record" />;
        }

        const { status, label } = getInventoryStatus(record);

        return <StatusBadge status={status} label={label} />;
      },
    },
    {
      key: "stock_percentage",
      header: "Stock vs Minimum",
      render: ({ record }: IngredientInventory) => {
        if (!record) {
          return missing;
        }

        // Without a minimum there is nothing to compare against, so no
        // percentage is shown (never an automatic 100%).
        if (record.minimum_stock <= 0) {
          return (
            <span className="text-sm text-gray-400">Minimum not set</span>
          );
        }

        const ratio = (record.current_stock / record.minimum_stock) * 100;
        const barColor =
          ratio <= 50
            ? "bg-red-500"
            : ratio <= 100
            ? "bg-yellow-500"
            : "bg-green-500";

        return (
          <div className="min-w-[150px]">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-gray-500">of minimum</span>
              <span className="font-medium text-gray-700">
                {formatNumber(ratio)}%
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div
                className={`h-full rounded-full transition-all ${barColor}`}
                style={{ width: `${Math.min(ratio, 100)}%` }}
              />
            </div>
          </div>
        );
      },
    },
  ];

  if (loading && !lastUpdated) {
    return <Loading message="Loading inventory..." />;
  }

  if (error && !lastUpdated) {
    return <ErrorMessage message={error} onRetry={refresh} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description={`Live stock levels from the backend.${
          lastUpdated
            ? ` Last updated ${lastUpdated.toLocaleTimeString("en-IN")}.`
            : ""
        }`}
        action={
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-medium text-green-700 transition hover:bg-green-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="rounded-xl border border-yellow-100 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          {error} Showing the last loaded values.
        </div>
      )}

      <div className="flex items-start gap-3 rounded-2xl border border-green-100 bg-green-50 p-4">
        <Cpu size={20} className="mt-0.5 shrink-0 text-green-700" />

        <p className="text-sm leading-6 text-green-800">
          Stock is updated automatically by load-cell IN / OUT transactions.
          It cannot be edited from this screen.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(row) => row.config.code}
        emptyMessage="No inventory items found."
      />

      <p className="text-xs text-gray-400">
        Backend returned {items.length} inventory record
        {items.length === 1 ? "" : "s"}
        {items.length > 0
          ? ` (ingredient codes: ${items
              .map((item) => item.ingredient_code)
              .sort((a, b) => a - b)
              .join(", ")})`
          : ""}
        . "No record" means no row with that code exists in this response.
      </p>
    </div>
  );
};

export default Inventory;
