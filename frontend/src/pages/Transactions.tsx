import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardList,
  Filter,
  RefreshCw,
} from "lucide-react";

import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";

import { getIngredientLabel, INGREDIENTS } from "../config/ingredients";
import { useTransactions } from "../hooks/useTransactions";
import type { TransactionType } from "../types/transaction";
import { REFRESH_INTERVAL } from "../utils/constants";
import { formatNumber } from "../utils/formatters";
import { describeTransactionError } from "../utils/transactions";

const formatDatePart = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const formatTimePart = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
};

const Transactions = () => {
  const { transactions, loading, error, refresh } =
    useTransactions(REFRESH_INTERVAL);

  const [typeFilter, setTypeFilter] = useState<"ALL" | TransactionType>("ALL");
  const [codeFilter, setCodeFilter] = useState<"ALL" | number>("ALL");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const text = search.toLowerCase().trim();

    return transactions.filter((tx) => {
      const matchesType =
        typeFilter === "ALL" || tx.transaction_type === typeFilter;
      const matchesCode =
        codeFilter === "ALL" || tx.ingredient_code === codeFilter;
      const matchesSearch =
        !text ||
        tx.device_id.toLowerCase().includes(text) ||
        tx.transaction_id.toLowerCase().includes(text);

      return matchesType && matchesCode && matchesSearch;
    });
  }, [transactions, typeFilter, codeFilter, search]);

  const successful = transactions.filter((tx) => tx.status === "SUCCESS");

  const total = (type: TransactionType) =>
    successful
      .filter((tx) => tx.transaction_type === type)
      .reduce((sum, tx) => sum + tx.measured_weight, 0);

  if (loading && transactions.length === 0) {
    return <Loading message="Loading transaction history..." />;
  }

  if (error && transactions.length === 0) {
    return <ErrorMessage message={error} onRetry={refresh} />;
  }

  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="History of automatic load-cell IN / OUT transactions."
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
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Transactions"
          value={transactions.length}
          subtitle={`${successful.length} successful`}
          icon={ClipboardList}
        />

        <StatCard
          title="Total IN"
          value={`${formatNumber(total("IN"))} kg`}
          subtitle="Stock added"
          icon={ArrowDownToLine}
          iconBgClass="bg-emerald-100"
          iconColorClass="text-emerald-700"
        />

        <StatCard
          title="Total OUT"
          value={`${formatNumber(total("OUT"))} kg`}
          subtitle="Stock deducted"
          icon={ArrowUpFromLine}
          iconBgClass="bg-orange-100"
          iconColorClass="text-orange-700"
        />
      </div>

      <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={18} className="text-green-700" />
          <h3 className="text-base font-semibold text-green-900">Filters</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Search
            </label>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Device ID or transaction ID..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Ingredient Code
            </label>
            <select
              value={codeFilter}
              onChange={(event) =>
                setCodeFilter(
                  event.target.value === "ALL"
                    ? "ALL"
                    : Number(event.target.value)
                )
              }
              className={inputClass}
            >
              <option value="ALL">All Codes</option>
              {INGREDIENTS.map((ingredient) => (
                <option key={ingredient.code} value={ingredient.code}>
                  {getIngredientLabel(ingredient.code)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Type
            </label>
            <select
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value as "ALL" | TransactionType)
              }
              className={inputClass}
            >
              <option value="ALL">IN and OUT</option>
              <option value="IN">IN (Stock Added)</option>
              <option value="OUT">OUT (Stock Deducted)</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1350px] text-left">
              <thead className="bg-green-50">
                <tr>
                  {[
                    "Date",
                    "Time",
                    "Ingredient Code",
                    "Measured Weight",
                    "Type",
                    "Previous Stock",
                    "Updated Stock",
                    "Device ID",
                    "Transaction ID",
                    "Status",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-green-800"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filtered.map((tx) => (
                  <tr
                    key={tx.transaction_id}
                    className="transition hover:bg-green-50/50"
                  >
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {formatDatePart(tx.created_at)}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {formatTimePart(tx.created_at)}
                    </td>

                    <td className="px-5 py-4 text-sm font-semibold text-gray-800">
                      {getIngredientLabel(tx.ingredient_code)}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-gray-700">
                      {formatNumber(tx.measured_weight)} kg
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge
                        status={tx.transaction_type === "IN" ? "healthy" : "low"}
                        label={
                          tx.transaction_type === "IN"
                            ? "IN (Added)"
                            : "OUT (Deducted)"
                        }
                      />
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {tx.previous_stock != null
                        ? `${formatNumber(tx.previous_stock)} ${tx.unit ?? "kg"}`
                        : "—"}
                    </td>

                    <td className="px-5 py-4 text-sm font-semibold text-gray-800">
                      {tx.updated_stock != null && tx.status === "SUCCESS"
                        ? `${formatNumber(tx.updated_stock)} ${tx.unit ?? "kg"}`
                        : "—"}
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {tx.device_id}
                    </td>

                    <td
                      className="px-5 py-4 font-mono text-xs text-gray-500"
                      title={tx.transaction_id}
                    >
                      {tx.transaction_id.slice(0, 8)}…
                    </td>

                    <td className="px-5 py-4">
                      {tx.status === "SUCCESS" ? (
                        <StatusBadge status="healthy" label="Successful" />
                      ) : (
                        <div>
                          <StatusBadge status="critical" label="Failed" />
                          <p className="mt-1 max-w-xs text-xs text-red-600">
                            {describeTransactionError(tx.error)}
                          </p>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No transactions found"
          message="Load-cell transactions will appear here after the ESP32 sends a weighing."
        />
      )}
    </div>
  );
};

export default Transactions;
