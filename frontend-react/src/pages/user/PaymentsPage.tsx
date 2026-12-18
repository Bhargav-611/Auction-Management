import { useCallback, useEffect, useState } from "react";
import { CreditCard, FileText, Landmark, RotateCcw } from "lucide-react";
import {
  ApiError,
  InvoiceData,
  TransactionItem,
  getMyPayments,
  getMyRefunds,
  getMySettlements,
  getPaymentInvoice,
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

export default function PaymentsPage() {
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "refunds" | "settlements">("payments");
  const [payments, setPayments] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);
  const [settlements, setSettlements] = useState<TransactionItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  const loadFinance = useCallback(async () => {
    setFetching(true);
    try {
      const [payRes, refRes, setRes] = await Promise.all([
        getMyPayments(),
        getMyRefunds(),
        getMySettlements(),
      ]);
      setPayments(payRes.data || []);
      setRefunds(refRes.data || []);
      setSettlements(setRes.data || []);
    } catch (err) {
      toast({
        title: "Could not load financial records",
        description: err instanceof ApiError ? err.message : "Network error.",
        variant: "error",
      });
    } finally {
      setFetching(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, loadFinance]);

  async function openInvoice(transactionId: string | number) {
    setLoadingInvoice(true);
    try {
      const res = await getPaymentInvoice(transactionId);
      if (res.data) {
        setInvoice(res.data);
      }
    } catch (err) {
      toast({
        title: "Invoice unavailable",
        description:
          err instanceof ApiError
            ? err.message
            : "Invoices are issued for successful transactions.",
        variant: "warning",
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
      pageTitle="Payments & Finance"
      pageSubtitle="Deposits, final payments, security deposit refunds, seller settlements and invoices."
      onLogout={handleLogout}
    >
      {loading || !user ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Button
              variant={tab === "payments" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("payments")}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Payments ({payments.length})
            </Button>
            <Button
              variant={tab === "refunds" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("refunds")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Refunds ({refunds.length})
            </Button>
            <Button
              variant={tab === "settlements" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab("settlements")}
            >
              <Landmark className="h-3.5 w-3.5" />
              Seller Settlements ({settlements.length})
            </Button>
          </div>

          {fetching ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : activeRows.length === 0 ? (
            <Card className="p-10 text-center">
              <CreditCard className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
              <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                No {tab} recorded yet
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Transaction</th>
                      <th className="px-4 py-3 font-semibold">Lot / Order</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 text-right font-semibold">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {activeRows.map((tx) => (
                      <tr key={tx.transaction_id} className="hover:bg-[var(--color-background)]">
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[var(--color-text)]">
                            #{tx.transaction_id}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {tx.transaction_type.replace(/_/g, " ")}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text)]">
                          {tx.product_title ||
                            (tx.order_id
                              ? `Order #${tx.order_id}`
                              : tx.auction_id
                              ? `Auction #${tx.auction_id}`
                              : "Platform")}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {tx.payment_method}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--color-primary)] tabular-nums">
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {formatDateTime(tx.completed_at || tx.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {tx.status === "SUCCESS" ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={loadingInvoice}
                              onClick={() => openInvoice(tx.transaction_id)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Invoice
                            </Button>
                          ) : (
                            <span className="text-[11px] text-[var(--color-text-muted)]">
                              N/A
                            </span>
                          )}
                        </td>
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
        subtitle="Official platform transaction receipt"
      >
        {invoice && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <div>
                <p className="text-[var(--color-text-secondary)]">Billed To</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text)]">
                  {invoice.billed_to.username}
                </p>
                <p className="text-[var(--color-text-secondary)]">
                  {invoice.billed_to.email}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[var(--color-text-secondary)]">Issued At</p>
                <p className="mt-0.5 font-medium text-[var(--color-text)]">
                  {formatDateTime(invoice.issued_at)}
                </p>
                <p className="mt-1">
                  <StatusBadge status={invoice.status} />
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4">
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Type</span>
                <span className="font-medium text-[var(--color-text)]">
                  {invoice.transaction_type.replace(/_/g, " ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Payment Method</span>
                <span className="font-medium text-[var(--color-text)]">
                  {invoice.payment_method}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-sm font-semibold text-[var(--color-primary)]">
                <span>Total Amount</span>
                <span className="tabular-nums">{formatCurrency(invoice.amount)}</span>
              </div>
            </div>

            {invoice.order && (
              <div className="space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
                <p className="font-semibold text-[var(--color-text)]">
                  Order #{invoice.order.order_id} — {invoice.order.product_title}
                </p>
                <div className="flex justify-between text-[var(--color-text-secondary)]">
                  <span>Order Total</span>
                  <span className="tabular-nums">{formatCurrency(invoice.order.order_amount)}</span>
                </div>
                <div className="flex justify-between text-[var(--color-text-secondary)]">
                  <span>Platform Commission</span>
                  <span className="tabular-nums">
                    {formatCurrency(invoice.order.commission_amount)}
                  </span>
                </div>
                <div className="flex justify-between font-medium text-[var(--color-text)]">
                  <span>Net Seller Payout</span>
                  <span className="tabular-nums">
                    {formatCurrency(invoice.order.net_seller_payout)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
