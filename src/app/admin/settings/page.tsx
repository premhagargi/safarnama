"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";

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

function StatusBadge({ ok }: { ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase font-mono ${
        ok
          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
          : "bg-rose-50 border-rose-200 text-rose-700"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
      {ok ? "Operational" : "Down"}
    </span>
  );
}

export default function AdminSettingsPage() {
  const [dbHealth, setDbHealth] = useState<DbHealth | null>(null);
  const [payHealth, setPayHealth] = useState<PaymentHealth | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const [dbRes, payRes] = await Promise.all([
        fetch("/api/health/db").then(async (r) => ({ ok: r.ok, body: (await r.json()) as DbHealth })),
        fetch("/api/health/payment").then(async (r) => ({ ok: r.ok, body: (await r.json()) as PaymentHealth })),
      ]);

      setDbHealth({ ...dbRes.body, status: dbRes.ok ? "ok" : "down" });
      setPayHealth({ ...payRes.body, status: payRes.ok ? "ok" : "down" });
      setCheckedAt(new Date());
    } catch {
      setDbHealth({ status: "down", reason: "Health check request failed" });
      setPayHealth({ status: "down", reason: "Health check request failed" });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">System & Operations Settings</h1>
          <p className="text-xs text-slate-500">
            Live infrastructure status, database health checks, and payment gateway connectivity.
          </p>
        </div>
        <button
          type="button"
          onClick={check}
          disabled={checking}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs disabled:opacity-60"
        >
          {checking ? "Checking…" : "Re-check Now"}
        </button>
      </div>

      {/* Services Health */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Infrastructure Health Status
          </h3>
          {checkedAt && !checking && (
            <span className="text-[0.6875rem] text-slate-400 font-mono">
              Checked {checkedAt.toLocaleTimeString()}
            </span>
          )}
        </div>

        {checking && !dbHealth ? (
          <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
            <Spinner size={16} className="text-indigo-600" />
            <span>Pinging internal endpoints…</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">Prisma Database Ledger</p>
                <p className="text-[0.6875rem] text-slate-500">
                  {dbHealth?.status === "ok"
                    ? `${dbHealth.latencyMs}ms · ${dbHealth.counts?.bookings ?? 0} bookings, ${dbHealth.counts?.users ?? 0} users`
                    : dbHealth?.reason ?? "Connection unavailable"}
                </p>
              </div>
              <StatusBadge ok={dbHealth?.status === "ok"} />
            </div>

            <div className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">Razorpay Payment Engine</p>
                <p className="text-[0.6875rem] text-slate-500">
                  {payHealth?.status === "ok"
                    ? `${payHealth.mode === "live" ? "Live mode" : payHealth.mode === "test" ? "Test mode" : "Unknown mode"} · webhook ${payHealth.webhookSecretConfigured ? "configured" : "NOT configured"}`
                    : payHealth?.reason ?? "Gateway unavailable"}
                </p>
              </div>
              <StatusBadge ok={payHealth?.status === "ok"} />
            </div>
          </div>
        )}
      </div>

      {/* Security Policies */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Role-Based Access Control (RBAC)
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
          All administrative mutations require a verified <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-indigo-700">oxd_token</code> JWT cookie with <code className="font-mono text-slate-800">ADMIN</code> or <code className="font-mono text-slate-800">SUPER_ADMIN</code> roles. All CSV exports are sanitized against formula injection.
        </p>
      </div>
    </div>
  );
}
