import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileText, Printer } from "lucide-react";
import { ApiError, InvoiceData, getPaymentInvoice } from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import { downloadInvoicePdf } from "@/utils/invoicePdf";
import DashboardShell from "@/components/layout/DashboardShell";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading, handleLogout } = useAuthGuard();
  const { toast } = useToast();

  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const loadInvoice = useCallback(async () => {
    if (!id) return;
    setFetching(true);
    try {
      const res = await getPaymentInvoice(id);
      setInvoice(res.data || null);
    } catch (err) {
      toast({
        title: "Invoice unavailable",
        description:
          err instanceof ApiError
            ? err.message
            : "Invoices are issued for successful transactions.",
        variant: "error",
      });
      setInvoice(null);
    } finally {
      setFetching(false);
    }
  }, [id, toast]);

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void loadInvoice();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, loadInvoice]);

  function handleDownloadPdf() {
    if (!invoice) return;
    setDownloading(true);
    try {
      downloadInvoicePdf(invoice);
      toast({
        title: "Invoice PDF downloaded",
        description: `${invoice.invoice_number}.pdf`,
        variant: "success",
      });
    } catch {
      toast({
        title: "Download failed",
        description: "Could not generate invoice PDF.",
        variant: "error",
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle={invoice ? `Invoice ${invoice.invoice_number}` : "Invoice Preview"}
      pageSubtitle="A4 printable receipt preview and PDF download"
      onLogout={handleLogout}
    >
      {loading || fetching || !user ? (
        <DashboardSkeleton />
      ) : !invoice ? (
        <Card className="p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
          <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
            Invoice not found or unavailable.
          </p>
          <Link
            to="/payments"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Payments & Finance
          </Link>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Toolbar (hidden in print) */}
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <Link
              to="/payments"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Payments & Finance
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="h-3.5 w-3.5" />
                Print A4
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={downloading}
                onClick={handleDownloadPdf}
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </div>
          </div>

          {/* A4 Preview Sheet */}
          <div className="overflow-x-auto pb-6 print:overflow-visible print:pb-0">
            <article
              aria-label={`A4 Invoice Preview ${invoice.invoice_number}`}
              className="invoice-a4-sheet mx-auto flex min-h-[297mm] w-[210mm] max-w-full flex-col overflow-hidden border border-[var(--color-border)] bg-white text-[#111827] shadow-[var(--shadow-sm)] print:w-[210mm] print:max-w-none print:border-0 print:shadow-none"
            >
              {/* Navy Header Band */}
              <div className="bg-[#14213D] px-12 py-8 text-white">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <p className="font-serif text-2xl font-bold tracking-wide">
                      VOLTAGE BIDS
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      Official Platform Transaction Receipt
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold tracking-widest text-[#B89556]">
                      INVOICE
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold">
                      {invoice.invoice_number}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      Transaction #{invoice.transaction_id}
                    </p>
                  </div>
                </div>
              </div>
              <div className="h-1 bg-[#B89556]" />

              {/* Body */}
              <div className="flex flex-1 flex-col px-12 py-10">
                {/* Billed To & Details */}
                <div className="grid grid-cols-2 gap-6 border-b border-slate-200 pb-7">
                  <div>
                    <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      Billed To
                    </p>
                    <p className="mt-2 text-base font-semibold text-slate-900">
                      {invoice.billed_to.username}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {invoice.billed_to.email}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      User ID: #{invoice.billed_to.user_id}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      Invoice Details
                    </p>
                    <p className="mt-2 text-xs text-slate-800">
                      Issued: <strong>{formatDateTime(invoice.issued_at)}</strong>
                    </p>
                    <div className="mt-2 flex justify-end">
                      <StatusBadge status={invoice.status} />
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      Method:{" "}
                      <strong>
                        {String(invoice.payment_method || "ONLINE").replace(/_/g, " ")}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="mt-8 overflow-hidden rounded-[var(--radius-sm)] border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3">Payment Method</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="px-4 py-5 font-medium text-slate-900">
                          <p className="text-sm font-semibold">
                            {invoice.transaction_type.replace(/_/g, " ")}
                          </p>
                          {invoice.order && (
                            <p className="mt-1 text-xs font-normal text-slate-600">
                              Order #{invoice.order.order_id} —{" "}
                              {invoice.order.product_title}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-5 text-slate-600">
                          {String(invoice.payment_method || "ONLINE").replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-5 text-right text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(invoice.amount)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Total Box */}
                <div className="mt-6 flex justify-end">
                  <div className="w-72 rounded-[var(--radius-sm)] border border-[#B89556] bg-[#F7F2E8] px-5 py-4 text-right">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
                      Total Amount
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#14213D] tabular-nums">
                      {formatCurrency(invoice.amount)}
                    </p>
                  </div>
                </div>

                {/* Order Breakdown */}
                {invoice.order && (
                  <div className="mt-8 rounded-[var(--radius-sm)] border border-slate-200 bg-[#F8F9FC] p-5 text-xs">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      Order Breakdown
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900">
                      Order #{invoice.order.order_id} — {invoice.order.product_title}
                    </p>
                    <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                      <div className="flex justify-between text-slate-600">
                        <span>Order Total</span>
                        <span className="tabular-nums">
                          {formatCurrency(invoice.order.order_amount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Platform Commission</span>
                        <span className="tabular-nums">
                          {formatCurrency(invoice.order.commission_amount)}
                        </span>
                      </div>
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>Net Seller Payout</span>
                        <span className="tabular-nums">
                          {formatCurrency(invoice.order.net_seller_payout)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div className="mt-auto border-t border-slate-200 pt-5 text-[11px] text-slate-500">
                  <p>
                    This is a computer-generated invoice issued by Voltage Bids
                    and does not require a physical signature.
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    Reference: {invoice.invoice_number} &nbsp;|&nbsp; Page 1 of 1
                  </p>
                </div>
              </div>
            </article>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
