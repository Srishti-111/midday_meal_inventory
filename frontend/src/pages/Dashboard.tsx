import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Boxes,
  Package,
  RefreshCw,
} from "lucide-react";

import StatCard from "../components/StatCard";
import Loading from "../components/Loading";
import ErrorMessage from "../components/ErrorMessage";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";

import { getIngredientLabel, INGREDIENTS } from "../config/ingredients";
import { inventoryApi, transactionsApi } from "../services/api";
import type { InventoryTransaction } from "../types/transaction";
import type { InventoryItem } from "../types/inventory";
import { formatDateTime, formatStock } from "../utils/formatters";
import {
  getInventoryStatus,
  isLowStock,
  mergeWithIngredients,
} from "../utils/inventory";

const Dashboard = () => {
  const [inventory, setInventory] = useState<InventoryItem[] | null>(null);
  const [latestReading, setLatestReading] =
    useState<InventoryTransaction | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      // Inventory is required; the latest load-cell transaction is optional.
      const [inventoryResult, summaryResult] = await Promise.allSettled([
        inventoryApi.getAll(),
        transactionsApi.getAll(),
      ]);

      if (inventoryResult.status === "rejected") {
        throw inventoryResult.reason;
      }

      setInventory(inventoryResult.value);
      setLatestReading(
        summaryResult.status === "fulfilled"
          ? summaryResult.value[0] ?? null
          : null
      );
      setLastRefreshed(new Date());
    } catch (err) {
      console.error("Dashboard API error:", err);
      setError(
        "Unable to connect to the backend. Please check that the FastAPI server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    // Keep stock in sync with load-cell transactions.
    const interval = window.setInterval(fetchDashboard, 5000);
    return () => window.clearInterval(interval);
  }, []);

  if (loading && !inventory) {
    return <Loading message="Loading dashboard..." />;
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={fetchDashboard} />;
  }

  if (!inventory) {
    return (
      <ErrorMessage
        message="Dashboard data is not available."
        onRetry={fetchDashboard}
      />
    );
  }

  const rows = mergeWithIngredients(inventory);
  const records = rows.flatMap((row) => (row.record ? [row.record] : []));
  const lowStockItems = records.filter(isLowStock);
  const totalStock = records.reduce(
    (sum, record) => sum + record.current_stock,
    0
  );

  const sensorStatus = latestReading ? "healthy" : "low";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Monitor your mid-day meal inventory and smart sensor system.${
          lastRefreshed
            ? ` Last refreshed ${formatDateTime(lastRefreshed)}.`
            : ""
        }`}
        action={
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-medium text-green-700 transition hover:bg-green-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Supported Ingredients"
          value={INGREDIENTS.length}
          subtitle={`${records.length} with backend records`}
          icon={Boxes}
          iconBgClass="bg-green-100"
          iconColorClass="text-green-700"
        />

        <StatCard
          title="Low Stock Items"
          value={lowStockItems.length}
          subtitle="Need attention"
          icon={AlertTriangle}
          iconBgClass="bg-yellow-100"
          iconColorClass="text-yellow-700"
        />

        <StatCard
          title="Total Stock"
          value={formatStock(totalStock)}
          subtitle="Across tracked inventory"
          icon={Package}
          iconBgClass="bg-emerald-100"
          iconColorClass="text-emerald-700"
        />

        <StatCard
          title="Sensor Status"
          value={latestReading ? "Online" : "No Data"}
          subtitle={
            latestReading
              ? `Device: ${latestReading.device_id}`
              : "Waiting for sensor data"
          }
          icon={Activity}
          iconBgClass="bg-green-100"
          iconColorClass="text-green-700"
        />
      </div>

      {/* Ingredient Stock */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map(({ config, record }) => (
          <div
            key={config.code}
            className="rounded-2xl border border-green-100 bg-white p-5 shadow-card"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-green-900">
                {getIngredientLabel(config.code)}
              </h3>

              {record ? (
                <StatusBadge
                  status={getInventoryStatus(record).status}
                  label={getInventoryStatus(record).label}
                />
              ) : (
                <StatusBadge status="low" label="No record" />
              )}
            </div>

            {record ? (
              <>
                <p className="mt-3 text-2xl font-bold text-green-900">
                  {formatStock(record.current_stock, record.unit)}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  Minimum: {formatStock(record.minimum_stock, record.unit)}
                </p>

                {isLowStock(record) && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-yellow-700">
                    <AlertTriangle size={14} />
                    Low stock - at or below minimum
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-gray-400">
                Not available from backend
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Latest Sensor Reading */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-green-900">
                Latest Sensor Reading
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                Most recent load-cell transaction received from the ESP32
              </p>
            </div>

            <StatusBadge status={sensorStatus} />
          </div>

          {latestReading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Ingredient
                </p>

                <p className="mt-2 text-lg font-semibold text-green-900">
                  {getIngredientLabel(latestReading.ingredient_code)}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Measured Quantity ({latestReading.transaction_type})
                </p>

                <p className="mt-2 text-lg font-semibold text-green-700">
                  {formatStock(latestReading.measured_weight)}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Device
                </p>

                <p className="mt-2 text-lg font-semibold text-green-900">
                  {latestReading.device_id}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-xl bg-gray-50 p-6 text-center">
              <p className="text-sm text-gray-500">
                No sensor reading is available yet.
              </p>
            </div>
          )}
        </div>

        {/* System Overview */}
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-green-900">
            System Overview
          </h3>

          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">
                Inventory Monitoring
              </span>

              <StatusBadge status="healthy" label="Active" />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">
                Sensor Connection
              </span>

              <StatusBadge
                status={latestReading ? "healthy" : "low"}
                label={latestReading ? "Connected" : "Waiting"}
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">
                Low Stock Alerts
              </span>

              <StatusBadge
                status={lowStockItems.length > 0 ? "low" : "healthy"}
                label={
                  lowStockItems.length > 0
                    ? `${lowStockItems.length} Alert${
                        lowStockItems.length > 1 ? "s" : ""
                      }`
                    : "All Clear"
                }
              />
            </div>
          </div>

          {latestReading && (
            <div className="mt-6 border-t border-gray-100 pt-4">
              <p className="text-xs text-gray-400">Last sensor update</p>

              <p className="mt-1 text-sm font-medium text-gray-700">
                {formatDateTime(latestReading.created_at)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;