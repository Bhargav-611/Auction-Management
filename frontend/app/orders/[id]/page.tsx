"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MapPin,
  PackageCheck,
  Scale,
  Truck,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import DocumentUploadPanel from "@/components/DocumentUploadPanel";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AddressItem,
  ApiError,
  OrderItem,
  OrderTrackingData,
  confirmOrderDelivery,
  getMyAddresses,
  getOrderById,
  getOrderTracking,
  payOrder,
  submitOrderShipment,
  updateOrderDeliveryAddress,
  updateOrderShipment,
} from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthGuard } from "@/lib/useAuthGuard";

const INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]";

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;
  const { user, loading: authLoading, handleLogout } = useAuthGuard();
  const { toast } = useToast();

  const [order, setOrder] = useState<OrderItem | null>(null);
  const [tracking, setTracking] = useState<OrderTrackingData | null>(null);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [payMethod, setPayMethod] = useState("ONLINE");
  const [payConfirmOpen, setPayConfirmOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);

  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shipBusy, setShipBusy] = useState(false);

  const [deliverConfirmOpen, setDeliverConfirmOpen] = useState(false);
  const [deliverBusy, setDeliverBusy] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const [ordRes, trkRes] = await Promise.all([
        getOrderById(orderId),
        getOrderTracking(orderId),
      ]);
      const ord = ordRes.data || null;
      setOrder(ord);
      setTracking(trkRes.data || null);
      if (ord) {
        setSelectedAddressId(String(ord.address_id));
        setCourierName(ord.courier_name || "");
        setTrackingNumber(ord.tracking_number || "");
      }
      if (
        ord &&
        user?.role === "USER" &&
        String(ord.buyer_id) === String(user.user_id) &&
        ord.winner_payment_status !== "PAID" &&
        ord.order_status === "PENDING_DISPATCH"
      ) {
        getMyAddresses()
          .then((r) => setAddresses(r.data || []))
          .catch(() => {});
      } else {
        setAddresses([]);
      }
    } catch (err) {
      toast({
        title: "Failed to load order",
        description: err instanceof Error ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [orderId, toast, user]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void loadOrder();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadOrder, user]);

  const isBuyer = Boolean(user && order && String(user.user_id) === String(order.buyer_id));
  const isSeller = Boolean(user && order && String(user.user_id) === String(order.seller_id));

  const remainingDue = order
    ? Math.max(0, Number(order.order_amount) - Number(order.deposit_amount || 0))
    : 0;

  async function handlePayConfirm() {
    if (!order) return;
    setPaying(true);
    try {
      await payOrder(order.order_id, { payment_method: payMethod, confirm_payment: true });
      toast({ title: "Order payment completed", variant: "success" });
      setPayConfirmOpen(false);
      await loadOrder();
    } catch (err) {
      toast({
        title: "Payment failed",
        description: err instanceof ApiError ? err.message : "Could not process payment.",
        variant: "error",
      });
    } finally {
      setPaying(false);
    }
  }

  async function handleAddressUpdate() {
    if (!order || !selectedAddressId) return;
    setSavingAddress(true);
    try {
      await updateOrderDeliveryAddress(order.order_id, Number(selectedAddressId));
      toast({ title: "Delivery address updated", variant: "success" });
      await loadOrder();
    } catch (err) {
      toast({
        title: "Address update failed",
        description: err instanceof ApiError ? err.message : "Cannot update address.",
        variant: "error",
      });
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleSubmitShipment(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setShipBusy(true);
    try {
      if (order.order_status === "PENDING_DISPATCH") {
        await submitOrderShipment(order.order_id, {
          courier_name: courierName.trim(),
          tracking_number: trackingNumber.trim(),
        });
        toast({
          title: "Shipment recorded & settlement initiated",
          description: "Platform commission deducted and net payout initiated.",
          variant: "success",
        });
      } else {
        await updateOrderShipment(order.order_id, {
          courier_name: courierName.trim(),
          tracking_number: trackingNumber.trim(),
        });
        toast({ title: "Tracking details updated", variant: "success" });
      }
      await loadOrder();
    } catch (err) {
      toast({
        title: "Shipment update failed",
        description: err instanceof ApiError ? err.message : "Error.",
        variant: "error",
      });
    } finally {
      setShipBusy(false);
    }
  }

  async function handleConfirmDelivery() {
    if (!order) return;
    setDeliverBusy(true);
    try {
      await confirmOrderDelivery(order.order_id);
      toast({ title: "Delivery confirmed", variant: "success" });
      setDeliverConfirmOpen(false);
      await loadOrder();
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof ApiError ? err.message : "Could not confirm delivery.",
        variant: "error",
      });
    } finally {
      setDeliverBusy(false);
    }
  }

  return (
    <DashboardShell
      user={user}
      pageTitle={order ? `Order #${order.order_id}` : "Order Details"}
      pageSubtitle={order?.product_title}
      onLogout={handleLogout}
    >
      {authLoading || loading ? (
        <DashboardSkeleton />
      ) : !order ? (
        <Card className="p-6 text-sm text-[var(--color-text-secondary)]">
          Order not found.
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={user?.role === "ADMIN" ? "/admin/orders" : "/orders"}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Orders
            </Link>
            {user?.role === "USER" && (
              <Link
                href={`/disputes?order_id=${order.order_id}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-error)] hover:bg-[var(--color-error-bg)]"
              >
                <Scale className="h-3.5 w-3.5" />
                Raise Dispute
              </Link>
            )}
          </div>

          {/* Summary & Timeline */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[var(--color-primary)]">
                    {order.product_title}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Buyer: @{order.buyer_username} · Seller: @{order.seller_username}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge status={order.winner_payment_status} label={`Pay: ${order.winner_payment_status}`} />
                  <StatusBadge status={order.order_status} />
                  <StatusBadge status={order.settlement_status} label={`Payout: ${order.settlement_status}`} />
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-y-2 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-[var(--color-text-secondary)]">Order Total</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                    {formatCurrency(order.order_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-secondary)]">Deposit Adjusted</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">
                    {formatCurrency(order.deposit_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-secondary)]">Platform Commission</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">
                    {formatCurrency(order.commission_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-secondary)]">Net Seller Payout</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[var(--color-success)] tabular-nums">
                    {formatCurrency(order.net_seller_payout)}
                  </dd>
                </div>
              </dl>

              {/* Tracking Timeline */}
              {tracking && (
                <div className="mt-6 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                    Fulfillment Timeline
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-4">
                    {tracking.timeline.map((step) => (
                      <div
                        key={step.step}
                        className={`rounded-[var(--radius-sm)] border p-3 text-xs ${
                          step.completed
                            ? "border-[var(--color-success-border)] bg-[var(--color-success-bg)]"
                            : "border-[var(--color-border)] bg-[var(--color-bg)]"
                        }`}
                      >
                        <p className="font-semibold text-[var(--color-text)]">
                          {step.step.replace(/_/g, " ")}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                          {step.at ? formatDateTime(step.at) : "Pending"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Role Action Column */}
            <div className="space-y-5 lg:col-span-5">
              {/* Shipping Address */}
              <Card className="p-5">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                  <MapPin className="h-4 w-4 text-[var(--color-accent)]" />
                  Delivery Destination
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {order.address_line}, {order.city}, {order.state}, {order.country} — {order.pincode}
                </p>
                {isBuyer && order.order_status === "PENDING_DISPATCH" && addresses.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    <select
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {addresses.map((a) => (
                        <option key={a.address_id} value={String(a.address_id)}>
                          {a.address_line}, {a.city}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={savingAddress}
                      onClick={handleAddressUpdate}
                    >
                      Update
                    </Button>
                  </div>
                )}
              </Card>

              {/* Buyer Final Payment */}
              {isBuyer && order.winner_payment_status === "PENDING" && (
                <Card className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-5">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <CreditCard className="h-4 w-4 text-[var(--color-warning)]" />
                    Remaining Purchase Payment Due
                  </h3>
                  <p className="mt-1 text-lg font-semibold text-[var(--color-primary)] tabular-nums">
                    {formatCurrency(remainingDue)}
                  </p>
                  <div className="mt-3 space-y-2.5">
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="ONLINE">Online Escrow Gateway</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">Debit / Credit Card</option>
                      <option value="NETBANKING">Net Banking</option>
                    </select>
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onClick={() => setPayConfirmOpen(true)}
                    >
                      Pay {formatCurrency(remainingDue)}
                    </Button>
                  </div>
                </Card>
              )}

              {/* Buyer Confirm Delivery */}
              {isBuyer && order.order_status === "DISPATCHED" && (
                <Card className="p-5">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <PackageCheck className="h-4 w-4 text-[var(--color-success)]" />
                    Confirm Receipt
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    Courier: <strong>{order.courier_name}</strong> · Tracking:{" "}
                    <code className="font-mono">{order.tracking_number}</code>
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    className="mt-3 w-full"
                    onClick={() => setDeliverConfirmOpen(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Delivery Received
                  </Button>
                </Card>
              )}

              {/* Seller Dispatch & Settlement */}
              {isSeller &&
                order.winner_payment_status === "PAID" &&
                order.order_status !== "DELIVERED" && (
                  <Card className="p-5">
                    <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                      <Truck className="h-4 w-4 text-[var(--color-accent)]" />
                      {order.order_status === "PENDING_DISPATCH"
                        ? "Dispatch Lot & Trigger Settlement"
                        : "Update Shipment Tracking"}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                      {order.order_status === "PENDING_DISPATCH"
                        ? `Submitting valid courier tracking triggers immediate settlement of ${formatCurrency(order.net_seller_payout)} (commission deducted).`
                        : "Update carrier or tracking reference while in transit."}
                    </p>
                    <form onSubmit={handleSubmitShipment} className="mt-3 space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">Courier Name *</label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={courierName}
                          onChange={(e) => setCourierName(e.target.value)}
                          placeholder="e.g. Blue Dart / DHL Insured"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">Tracking Number *</label>
                        <input
                          type="text"
                          required
                          minLength={4}
                          value={trackingNumber}
                          onChange={(e) => setTrackingNumber(e.target.value)}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                      <Button type="submit" variant="primary" className="w-full" loading={shipBusy}>
                        {order.order_status === "PENDING_DISPATCH"
                          ? "Submit Shipment & Settle"
                          : "Update Tracking"}
                      </Button>
                    </form>
                  </Card>
                )}
            </div>
          </div>

          <DocumentUploadPanel
            category="ORDER"
            entityName="ORDER"
            entityId={order.order_id}
            readOnly={user?.role === "ADMIN"}
            title="Order & Dispatch Receipts"
          />
        </div>
      )}

      <ConfirmDialog
        open={payConfirmOpen}
        onClose={() => setPayConfirmOpen(false)}
        onConfirm={handlePayConfirm}
        loading={paying}
        title="Confirm Order Balance Payment"
        description={`Authorize final payment of ${formatCurrency(remainingDue)} for Order #${order?.order_id}?`}
        confirmLabel="Pay Balance"
      />

      <ConfirmDialog
        open={deliverConfirmOpen}
        onClose={() => setDeliverConfirmOpen(false)}
        onConfirm={handleConfirmDelivery}
        loading={deliverBusy}
        title="Confirm Delivery"
        description="Mark this order as delivered? If there is damage or discrepancy, raise a dispute instead."
        confirmLabel="Confirm Delivered"
      />
    </DashboardShell>
  );
}

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] p-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <OrderDetailContent />
    </Suspense>
  );
}
