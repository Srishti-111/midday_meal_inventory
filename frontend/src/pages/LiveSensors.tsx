import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Scale,
  Wifi,
} from "lucide-react";

import StatusBadge from "../components/StatusBadge";
import PageHeader from "../components/PageHeader";

import { getIngredientLabel, INGREDIENTS } from "../config/ingredients";
import { useTransactions } from "../hooks/useTransactions";
import { useInventory } from "../hooks/useInventory";
import type { TransactionType } from "../types/transaction";
import { formatDateTime, formatNumber, formatStock } from "../utils/formatters";
import { mergeWithIngredients } from "../utils/inventory";
import { describeTransactionError } from "../utils/transactions";

const POLL_MS = 3000;
/** How long to wait for the ESP32 before showing "hardware not responding". */
const HARDWARE_TIMEOUT_MS = 120000;

interface Session {
  code: number;
  mode: TransactionType;
  /** transaction_ids that existed before this weighing started */
  baseline: Set<string>;
  timedOut: boolean;
}

/**
 * Automatic load-cell workflow. There is NO quantity input and no stock edit:
 * the user picks the ingredient code and IN/OUT, places only that quantity on
 * the platform, and the ESP32 posts the transaction. This page waits for the
 * backend to record it and then shows the confirmed result.
 */
const LiveSensors = () => {
  const { transactions, error, refresh } = useTransactions(POLL_MS);

  const [code, setCode] = useState<number>(INGREDIENTS[0].code);
  const [mode, setMode] = useState<TransactionType>("IN");
  const [session, setSession] = useState<Session | null>(null);

  const {
    items: inventory,
    error: inventoryError,
    refresh: loadInventory,
  } = useInventory(POLL_MS);

  // Any new transaction (even one made outside this session) -> refetch stock.
  const latestId = transactions[0]?.transaction_id;

  useEffect(() => {
    if (latestId) {
      loadInventory();
    }
  }, [latestId, loadInventory]);

  // First new transaction after "Start" that matches the selected code + mode.
  const matched = useMemo(() => {
    if (!session) {
      return null;
    }

    return (
      [...transactions]
        .reverse()
        .find(
          (tx) =>
            !session.baseline.has(tx.transaction_id) &&
            tx.ingredient_code === session.code &&
            tx.transaction_type === session.mode
        ) ?? null
    );
  }, [session, transactions]);

  // Hardware timeout while pending.
  useEffect(() => {
    if (!session || matched || session.timedOut) {
      return;
    }

    const timer = window.setTimeout(() => {
      setSession((current) =>
        current === session ? { ...current, timedOut: true } : current
      );
    }, HARDWARE_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [session, matched]);

  const status: "idle" | "pending" | "success" | "failed" = !session
    ? "idle"
    : matched
    ? matched.status === "SUCCESS"
      ? "success"
      : "failed"
    : session.timedOut
    ? "failed"
    : "pending";

  const startWeighing = () => {
    setSession({
      code,
      mode,
      baseline: new Set(transactions.map((tx) => tx.transaction_id)),
      timedOut: false,
    });
  };

  const latest = transactions[0];
  const rows = mergeWithIngredients(inventory);

  const failureMessage = matched
    ? describeTransactionError(matched.error)
    : "No reading was received from the hardware. Check that the ESP32 is powered, connected to Wi-Fi and the weighing was completed.";

  const choiceClass = (active: boolean) =>
    `rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
      active
        ? "border-green-600 bg-green-600 text-white"
        : "border-gray-200 bg-white text-gray-700 hover:bg-green-50"
    } disabled:cursor-not-allowed disabled:opacity-60`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Sensors"
        description="Automatic load-cell weighing for IN and OUT transactions."
        action={
          <button
            type="button"
            onClick={() => {
              refresh();
              loadInventory();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-medium text-green-700 transition hover:bg-green-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>
            Backend / hardware link problem. {error}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Weighing workflow */}
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-100">
              <Scale size={22} className="text-green-700" />
            </div>

            <div>
              <h3 className="text-lg font-semibold text-green-900">
                New Weighing
              </h3>

              <p className="text-sm text-gray-500">
                Select the same code and mode on the device, then place only
                the transaction quantity on the platform.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-2 text-sm font-medium text-gray-700">
              Ingredient Code
            </p>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {INGREDIENTS.map((ingredient) => (
                <button
                  key={ingredient.code}
                  type="button"
                  disabled={status === "pending"}
                  onClick={() => setCode(ingredient.code)}
                  className={choiceClass(code === ingredient.code)}
                >
                  {getIngredientLabel(ingredient.code)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-2 text-sm font-medium text-gray-700">
              Transaction Mode
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={status === "pending"}
                onClick={() => setMode("IN")}
                className={choiceClass(mode === "IN")}
              >
                IN (Add Stock)
              </button>

              <button
                type="button"
                disabled={status === "pending"}
                onClick={() => setMode("OUT")}
                className={choiceClass(mode === "OUT")}
              >
                OUT (Deduct Stock)
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startWeighing}
              disabled={status === "pending"}
              className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Start Weighing
            </button>

            {status !== "idle" && (
              <button
                type="button"
                onClick={() => setSession(null)}
                className="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50"
              >
                {status === "pending" ? "Cancel" : "Clear"}
              </button>
            )}
          </div>

          {/* Transaction status */}
          {status === "pending" && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-yellow-100 bg-yellow-50 p-4">
              <Loader2
                size={20}
                className="mt-0.5 shrink-0 animate-spin text-yellow-700"
              />

              <div>
                <StatusBadge status="low" label="Pending" />

                <p className="mt-2 text-sm text-yellow-800">
                  Waiting for the stable load-cell reading for{" "}
                  {getIngredientLabel(session!.code)} ({session!.mode}) and
                  the backend confirmation...
                </p>
              </div>
            </div>
          )}

          {status === "success" && matched && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-green-100 bg-green-50 p-4">
              <CheckCircle2
                size={20}
                className="mt-0.5 shrink-0 text-green-700"
              />

              <div>
                <StatusBadge status="healthy" label="Successful" />

                <p className="mt-2 text-sm text-green-800">
                  {getIngredientLabel(matched.ingredient_code)}:{" "}
                  {formatNumber(matched.measured_weight)} kg{" "}
                  {matched.transaction_type === "IN" ? "added to" : "deducted from"}{" "}
                  stock, confirmed by the backend.
                  {matched.previous_stock != null &&
                    matched.updated_stock != null &&
                    ` Stock: ${formatNumber(matched.previous_stock)} kg → ${formatNumber(matched.updated_stock)} kg.`}
                </p>
              </div>
            </div>
          )}

          {status === "failed" && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4">
              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-red-600"
              />

              <div>
                <StatusBadge status="critical" label="Failed" />

                <p className="mt-2 text-sm text-red-700">{failureMessage}</p>
              </div>
            </div>
          )}
        </div>

        {/* Latest reading */}
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-green-900">
              Latest Load-Cell Reading
            </h3>

            <Wifi
              size={20}
              className={latest ? "text-green-700" : "text-gray-400"}
            />
          </div>

          {latest ? (
            <div className="mt-5 space-y-3">
              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Ingredient Code
                </p>
                <p className="mt-1 text-lg font-semibold text-green-900">
                  {getIngredientLabel(latest.ingredient_code)}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium text-gray-500">
                  Measured Quantity
                </p>
                <p className="mt-1 text-lg font-semibold text-green-700">
                  {formatStock(latest.measured_weight)}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-green-50 p-4">
                <div>
                  <p className="text-xs font-medium text-gray-500">Type</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-green-900">
                    {latest.transaction_type === "IN" ? (
                      <ArrowDownToLine size={16} />
                    ) : (
                      <ArrowUpFromLine size={16} />
                    )}
                    {latest.transaction_type === "IN"
                      ? "IN (Stock Added)"
                      : "OUT (Stock Deducted)"}
                  </p>
                </div>

                <StatusBadge
                  status={latest.status === "SUCCESS" ? "healthy" : "critical"}
                  label={latest.status === "SUCCESS" ? "Successful" : "Failed"}
                />
              </div>

              <p className="text-xs text-gray-500">
                Device {latest.device_id} · {formatDateTime(latest.created_at)}
              </p>
            </div>
          ) : (
            <p className="mt-5 rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-500">
              No reading received from the hardware yet.
            </p>
          )}
        </div>
      </div>

      {/* Updated inventory */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-green-900">
          Current Inventory
        </h3>

        {inventoryError && (
          <p className="mb-3 text-sm text-red-600">{inventoryError}</p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map(({ config, record }) => (
            <div
              key={config.code}
              className={`rounded-2xl border bg-white p-5 shadow-sm ${
                session && session.code === config.code
                  ? "border-green-500 ring-2 ring-green-100"
                  : "border-green-100"
              }`}
            >
              <p className="text-sm font-semibold text-green-900">
                {getIngredientLabel(config.code)}
              </p>

              {record ? (
                <>
                  <p className="mt-2 text-2xl font-bold text-green-900">
                    {formatStock(record.current_stock, record.unit)}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Minimum {formatStock(record.minimum_stock, record.unit)}
                  </p>

                  {record.current_stock <= record.minimum_stock && (
                    <p className="mt-2 text-xs font-medium text-yellow-700">
                      Low stock
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm text-gray-400">Not available</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LiveSensors;
