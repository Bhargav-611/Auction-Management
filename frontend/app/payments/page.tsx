"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, Receipt } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Modal from "@/components/ui/Modal";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  InvoiceData,
  TransactionItem,
  getMyPayments,
  getMyRefunds,
  getMySettlements,
  getPaymentInvoice,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

export default function PaymentsPage() {
  const { user, loading: authLoading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "refunds" | "settlements">("payments");
  const [payments, setPayments] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);
  const [settlements, setSettlements] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, rRes, sRes] = await Promise.all([
        getMyPayments(),
        getMyRefunds(),
        getMySettlements(),
      ]);
      setPayments(pRes.data || []);
      setRefunds(rRes.data || []);
      setSettlements(sRes.data || []);
    } catch (err) {
      toast({
        title: "Failed to load financial records",
        description: err instanceof Error ? err.message : "Error loading transactions.",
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

  async function handleOpenInvoice(txnId: string | number) {
    setLoadingInvoice(true);
    try {
      const res = await getPaymentInvoice(txnId);
      setInvoice(res.data || null);
    } catch (err) {
      toast({
        title: "Unable to load invoice",
        description: err instanceof Error ? err.message : "Error fetching invoice.",
        variant: "error",
      });
    } finally {
      setLoadingInvoice(false);
    }
  }

  const activeRows =
    tab === "payments" ? payments : tab === "refunds" ? refunds : settlements;

  return (
    <DashboardShell
      user={user}
      pageTitle="Payments, Refunds & Settlements"
      pageSubtitle="Inspect deposits, final order payments, deposit refunds, and seller payouts."
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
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
              Seller Settlements ({settlements.length})
            </button>
          </div>

          {activeRows.length === 0 ? (
            <Card className="p-8 text-center">
              <Receipt className="mx-auto h-8 w-8 text-[var(--color-text-secondary)]" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                No {tab} records found.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)] text-xs font-semibold text-[var(--color-text-secondary)] uppercase">
                      <th className="px-5 py-3">Txn ID</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Lot</th>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                      {tab === "payments" && <th className="px-5 py-3 text-right">Invoice</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {activeRows.map((txn) => (
                      <tr key={txn.transaction_id} className="hover:bg-[var(--color-bg)]">
                        <td className="px-5 py-3.5 font-mono text-xs">
                          #{txn.transaction_id}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium">
                          {txn.transaction_type.replace(/_/g, " ")}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {txn.product_title ||
                            (txn.auction_id ? `Auction #${txn.auction_id}` : "—")}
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
                        <td className="px-5 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {formatDateTime(txn.completed_at || txn.created_at)}
                        </td>
                        {tab === "payments" && (
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              loading={loadingInvoice}
                              onClick={() => handleOpenInvoice(txn.transaction_id)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Invoice
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      <Modal
        open={Boolean(invoice)}
        onClose={() => setInvoice(null)}
        title={invoice ? `Invoice ${invoice.invoice_number}` : "Invoice"}
        subtitle={invoice ? `Transaction #${invoice.transaction_id}` : undefined}
        size="md"
      >
        {invoice && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-xs">
              <div>
                <p className="text-[var(--color-text-secondary)] uppercase">Billed To</p>
                <p className="mt-1 font-semibold text-[var(--color-text)]">
                  @{invoice.billed_to.username}
                </p>
                <p className="text-[var(--color-text-secondary)]">{invoice.billed_to.email}</p>
              </div>
              <div className="text-right">
                <p className="text-[var(--color-text-secondary)] uppercase">Issued</p>
                <p className="mt-1 font-medium">{formatDateTime(invoice.issued_at)}</p>
                <div className="mt-1">
                  <StatusBadge status={invoice.status} />
                </div>
              </div>
            </div>

            <dl className="space-y-2 border-t border-[var(--color-border)] pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-secondary)]">Type</dt>
                <dd className="font-medium">{invoice.transaction_type.replace(/_/g, " ")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-secondary)]">Payment Method</dt>
                <dd className="font-medium">{invoice.payment_method}</dd>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[var(--color-primary)]">
                <dt>Transaction Amount</dt>
                <dd className="tabular-nums">{formatCurrency(invoice.amount)}</dd>
              </div>
            </dl>

            {invoice.order && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3 text-xs">
                <p className="font-semibold text-[var(--color-text)]">
                  Order #{invoice.order.order_id}: {invoice.order.product_title}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <span className="text-[var(--color-text-secondary)]">Order Total:</span>{" "}
                    <strong>{formatCurrency(invoice.order.order_amount)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--color-text-secondary)]">Commission:</span>{" "}
                    <strong>{formatCurrency(invoice.order.commission_amount)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--color-text-secondary)]">Seller Payout:</span>{" "}
                    <strong>{formatCurrency(invoice.order.net_seller_payout)}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
