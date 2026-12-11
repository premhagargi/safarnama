"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";

interface DbHealth {
  status: "ok" | "down";
  latencyMs?: number;
  counts?: { submissions: number; users: number; packages: number; bookings: number };
  reason?: string;
}

interface PaymentHealth {
  status: "ok" | "down";
  mode?: "live" | "test" | "unknown";
  webhookSecretConfigured?: boolean;
  reason?: string;
}

interface HealthSnapshot {
  dbHealth: DbHealth;
  payHealth: PaymentHealth;
  checkedAt: Date;
}

export default function AdminSettingsPage() {
  const { data, isLoading, isFetching, refetch } = useQuery<HealthSnapshot>({
    queryKey: ["admin", "system-health"],
    queryFn: async () => {
      try {
        const [dbRes, payRes] = await Promise.all([
          fetch("/api/health/db").then(async (r) => ({
            ok: r.ok,
            body: (await r.json()) as DbHealth,
          })),
          fetch("/api/health/payment").then(async (r) => ({
            ok: r.ok,
            body: (await r.json()) as PaymentHealth,
          })),
        ]);

        return {
          dbHealth: { ...dbRes.body, status: dbRes.ok ? "ok" : "down" },
          payHealth: { ...payRes.body, status: payRes.ok ? "ok" : "down" },
          checkedAt: new Date(),
        };
      } catch {
        return {
          dbHealth: { status: "down", reason: "Health check request failed" },
          payHealth: { status: "down", reason: "Health check request failed" },
          checkedAt: new Date(),
        };
      }
    },
  });

  const dbHealth = data?.dbHealth ?? null;
  const payHealth = data?.payHealth ?? null;
  const checkedAt = data?.checkedAt ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">System &amp; Operations Settings</h1>
          <p className="text-xs text-slate-500">
            Live infrastructure status, database health checks, and payment gateway connectivity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer"
        >
          {isFetching ? "Checking…" : "Re-check now"}
        </button>
      </div>

      {/* Services Health */}
      <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-700">
            Infrastructure health status
          </h3>
          {checkedAt && !isFetching && (
            <span className="text-[0.6875rem] text-slate-400">
              Checked {checkedAt.toLocaleTimeString()}
            </span>
          )}
        </div>

        {isLoading && !dbHealth ? (
          <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
            <Spinner size={16} className="text-brand-crimson" />
            <span>Pinging internal endpoints…</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[var(--radius-modal)] border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">Prisma Database Ledger</p>
                <p className="text-[0.6875rem] text-slate-500 mt-0.5">
                  {dbHealth?.status === "ok"
                    ? `${dbHealth.latencyMs}ms · ${dbHealth.counts?.bookings ?? 0} bookings, ${dbHealth.counts?.users ?? 0} users`
                    : dbHealth?.reason ?? "Connection unavailable"}
                </p>
              </div>
              <StatusBadge
                status={dbHealth?.status === "ok" ? "APPROVED" : "FAILED"}
                label={dbHealth?.status === "ok" ? "Operational" : "Down"}
              />
            </div>

            <div className="rounded-[var(--radius-modal)] border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">Razorpay Payment Engine</p>
                <p className="text-[0.6875rem] text-slate-500 mt-0.5">
                  {payHealth?.status === "ok"
                    ? `${payHealth.mode === "live" ? "Live mode" : payHealth.mode === "test" ? "Test mode" : "Unknown mode"} · webhook ${payHealth.webhookSecretConfigured ? "configured" : "not configured"}`
                    : payHealth?.reason ?? "Gateway unavailable"}
                </p>
              </div>
              <StatusBadge
                status={payHealth?.status === "ok" ? "APPROVED" : "FAILED"}
                label={payHealth?.status === "ok" ? "Operational" : "Down"}
              />
            </div>
          </div>
        )}
      </div>

      {/* Security Policies */}
      <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h3 className="text-xs font-semibold text-slate-700">
          Role-Based Access Control (RBAC)
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
          All administrative mutations require a verified{" "}
          <code className="rounded-[var(--radius-control)] bg-slate-100 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-brand-crimson">
            oxd_token
          </code>{" "}
          JWT cookie with{" "}
          <code className="font-[family-name:var(--font-mono)] text-slate-800">ADMIN</code> or{" "}
          <code className="font-[family-name:var(--font-mono)] text-slate-800">SUPER_ADMIN</code> roles. All CSV exports are sanitized against formula injection.
        </p>
      </div>
    </div>
  );
}
