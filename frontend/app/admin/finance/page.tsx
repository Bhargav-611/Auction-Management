"use client";

import React, { useCallback, useEffect, useState } from "react";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  TransactionItem,
  getAdminPayments,
  getAdminRefunds,
  getAdminSettlements,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function AdminFinancePage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "ADMIN",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "refunds" | "settlements">("payments");
  const [payments, setPayments] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);
  const [settlements, setSettlements] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, rRes, sRes] = await Promise.all([
        getAdminPayments({ limit: 50 }),
        getAdminRefunds({ limit: 50 }),
        getAdminSettlements({ limit: 50 }),
      ]);
      setPayments(pRes.data?.items || []);
      setRefunds(rRes.data?.items || []);
      setSettlements(sRes.data?.items || []);
    } catch (err) {
      toast({
        title: "Failed to load finance ledger",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadFinance, user]);

  const rows =
    tab === "payments" ? payments : tab === "refunds" ? refunds : settlements;

  return (
    <DashboardShell
      user={user}
      pageTitle="Finance & Settlements Ledger"
      pageSubtitle="Monitor escrowed deposits, winner payments, deposit refunds, and seller payouts."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab("payments")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "payments"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Payments ({payments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("refunds")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "refunds"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Refunds ({refunds.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("settlements")}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-medium ${
                tab === "settlements"
                  ? "bg-[var(--color-primary)] text-[var(--color-text-inverse)]"
                  : "text-[var(--color-text-secondary)]"
              }`}
            >
              Settlements ({settlements.length})
            </button>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                    <th className="px-5 py-3">Txn ID</th>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {rows.map((txn) => (
                    <tr key={txn.transaction_id} className="hover:bg-[var(--color-bg)]">
                      <td className="px-5 py-3.5 font-mono text-xs">#{txn.transaction_id}</td>
                      <td className="px-5 py-3.5 text-xs">
                        <strong>@{txn.username}</strong>
                        <p className="text-[var(--color-text-secondary)]">{txn.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium">
                        {txn.transaction_type.replace(/_/g, " ")}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                        {txn.payment_method}
                      </td>
                      <td className="px-5 py-3.5 font-semibold tabular-nums text-[var(--color-primary)]">
                        {formatCurrency(txn.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={txn.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-[var(--color-text-secondary)]">
                        {formatDateTime(txn.completed_at || txn.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
