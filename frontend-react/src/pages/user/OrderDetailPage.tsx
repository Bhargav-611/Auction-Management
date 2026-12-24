import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MapPin,
  Scale,
  Truck,
} from "lucide-react";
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
} from "@/api";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { formatCurrency, formatDateTime } from "@/utils/format";
import { createAuctionSocket } from "@/utils/socket";
import DashboardShell from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import StatusBadge from "@/components/ui/StatusBadge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DocumentUploadPanel from "@/components/documents/DocumentUploadPanel";
import { useToast } from "@/components/ui/ToastProvider";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading, handleLogout } = useAuthGuard({
    requiredRole: "USER",
  });
  const { toast } = useToast();

  const [order, setOrder] = useState<OrderItem | null>(null);
  const [tracking, setTracking] = useState<OrderTrackingData | null>(null);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [fetching, setFetching] = useState(true);

  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [updatingAddress, setUpdatingAddress] = useState(false);

  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [savingShipment, setSavingShipment] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const [deliveryDialogOpen, setDeliveryDialogOpen] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  const loadOrder = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) setFetching(true);
    try {
      const [ordRes, trkRes] = await Promise.all([
        getOrderById(id),
        getOrderTracking(id),
      ]);
      const ord = ordRes.data || null;
      if (ord) {
        setOrder(ord);
        setSelectedAddressId(String(ord.address_id || ""));
        setCourierName(ord.courier_name || "");
        setTrackingNumber(ord.tracking_number || "");
      }
      if (trkRes.data) setTracking(trkRes.data);

      // Only fetch the address book when the buyer can still change the delivery address.
      if (
        ord &&
        user &&
        String(ord.buyer_id) === String(user.user_id) &&
        ord.winner_payment_status !== "PAID" &&
        ord.order_status === "PENDING_DISPATCH"
      ) {
        const addrRes = await getMyAddresses();
        setAddresses(addrRes.data || []);
      } else {
        setAddresses([]);
      }
    } catch (err) {
      if (!silent) {
        toast({
          title: "Could not load order",
          description: err instanceof ApiError ? err.message : "Network error.",
          variant: "error",
        });
      }
    } finally {
      if (!silent) setFetching(false);
    }
  }, [id, toast, user]);

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void loadOrder();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, loadOrder]);

  useEffect(() => {
    if (!user || !id) return;
    const socket = createAuctionSocket();
    const handleOrderEvent = (payload?: { order_id?: string | number }) => {
      if (!payload?.order_id || String(payload.order_id) === String(id)) {
        void loadOrder(true);
      }
    };
    socket.on("connect", () => {
      socket.emit("notification:subscribe");
    });
    socket.on("order:updated", handleOrderEvent);
    socket.on("settlement:updated", handleOrderEvent);
    return () => {
      socket.off("order:updated", handleOrderEvent);
      socket.off("settlement:updated", handleOrderEvent);
      socket.disconnect();
    };
  }, [user, id, loadOrder]);

  const isBuyer = order && user && String(order.buyer_id) === String(user.user_id);
  const isSeller = order && user && String(order.seller_id) === String(user.user_id);

  async function handleConfirmPay() {
    if (!order) return;
    setPaying(true);
    try {
      await payOrder(order.order_id, {
        payment_method: paymentMethod,
        confirm_payment: true,
      });
      toast({
        title: "Order payment completed",
        description: "The seller can now dispatch your item.",
        variant: "success",
      });
      setPayDialogOpen(false);
      await loadOrder();
    } catch (err) {
      toast({
        title: "Payment failed",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setPaying(false);
    }
  }

  async function handleSaveAddress() {
    if (!order || !selectedAddressId) return;
    setUpdatingAddress(true);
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
      setUpdatingAddress(false);
    }
  }

  async function handleShipmentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setSavingShipment(true);
    try {
      if (order.order_status === "PENDING_DISPATCH") {
        await submitOrderShipment(order.order_id, {
          courier_name: courierName.trim(),
          tracking_number: trackingNumber.trim(),
        });
        toast({
          title: "Shipment recorded & settlement triggered",
          variant: "success",
        });
      } else {
        await updateOrderShipment(order.order_id, {
          courier_name: courierName.trim(),
          tracking_number: trackingNumber.trim(),
        });
        toast({ title: "Shipment tracking updated", variant: "success" });
      }
      await loadOrder();
    } catch (err) {
      toast({
        title: "Shipment update failed",
        description: err instanceof ApiError ? err.message : "Check tracking inputs.",
        variant: "error",
      });
    } finally {
      setSavingShipment(false);
    }
  }

  async function handleConfirmDelivery() {
    if (!order) return;
    setConfirmingDelivery(true);
    try {
      await confirmOrderDelivery(order.order_id);
      toast({ title: "Delivery confirmed", variant: "success" });
      setDeliveryDialogOpen(false);
      await loadOrder();
    } catch (err) {
      toast({
        title: "Could not confirm delivery",
        description: err instanceof ApiError ? err.message : "Try again.",
        variant: "error",
      });
    } finally {
      setConfirmingDelivery(false);
    }
  }

  const netPayable = order
    ? Math.max(0, Number(order.order_amount) - Number(order.deposit_amount || 0))
    : 0;

  return (
    <DashboardShell
      user={user}
      pageTitle={order ? `Order #${order.order_id}` : "Order Details"}
      pageSubtitle={order?.product_title || "Settlement & shipment workflow"}
      onLogout={handleLogout}
    >
      {loading || fetching || !user ? (
        <DashboardSkeleton />
      ) : !order ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-text)]">
            Order not found.
          </p>
          <Link
            to="/orders"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Orders
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Orders
            </Link>
            <Link
              to={`/disputes?order_id=${order.order_id}`}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
            >
              <Scale className="h-3.5 w-3.5" />
              Open Dispute
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Summary & Buyer/Seller Controls */}
            <div className="space-y-6 lg:col-span-2">
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      {order.product_title}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                      Buyer: <strong>{order.buyer_username}</strong> • Seller:{" "}
                      <strong>{order.seller_username}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge
                      status={order.winner_payment_status}
                      label={`Pay: ${order.winner_payment_status.replace(/_/g, " ")}`}
                    />
                    <StatusBadge
                      status={order.order_status}
                      label={`Delivery: ${order.order_status.replace(/_/g, " ")}`}
                    />
                    <StatusBadge
                      status={order.settlement_status}
                      label={`Payout: ${order.settlement_status.replace(/_/g, " ")}`}
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Order Amount
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--color-text)] tabular-nums">
                      {formatCurrency(order.order_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Deposit Applied
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--color-success)] tabular-nums">
                      {formatCurrency(order.deposit_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Commission
                    </p>
                    <p
                      className={`mt-0.5 text-sm font-semibold tabular-nums ${
                        order.settlement_status === "REFUNDED_TO_BUYER"
                          ? "text-[var(--color-text-muted)] line-through"
                          : "text-[var(--color-text)]"
                      }`}
                    >
                      {formatCurrency(order.commission_amount)}
                    </p>
                    {order.settlement_status === "REFUNDED_TO_BUYER" && (
                      <p className="text-[10px] font-medium text-[var(--color-error)]">
                        Reversed
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Net Seller Payout
                    </p>
                    <p
                      className={`mt-0.5 text-sm font-semibold tabular-nums ${
                        order.settlement_status === "REFUNDED_TO_BUYER"
                          ? "text-[var(--color-text-muted)] line-through"
                          : "text-[var(--color-primary)]"
                      }`}
                    >
                      {formatCurrency(order.net_seller_payout)}
                    </p>
                    {order.settlement_status === "REFUNDED_TO_BUYER" && (
                      <p className="text-[10px] font-medium text-[var(--color-error)]">
                        Reversed
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Buyer Final Payment */}
              {isBuyer &&
                order.winner_payment_status !== "PAID" &&
                order.order_status !== "CANCELLED" && (
                <Card className="border-[var(--color-accent)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--color-text)]">
                        Complete Balance Payment
                      </h3>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Remaining balance after deposit credit:{" "}
                        <strong className="text-[var(--color-primary)] tabular-nums">
                          {formatCurrency(netPayable)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        aria-label="Payment method"
                        className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
                      >
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="NET_BANKING">Net Banking</option>
                      </select>
                      <Button variant="accent" onClick={() => setPayDialogOpen(true)}>
                        <CreditCard className="h-4 w-4" />
                        Pay Now
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Buyer Address & Delivery Confirmation */}
              {isBuyer && (
                <Card className="p-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <MapPin className="h-4 w-4 text-[var(--color-primary)]" />
                    Delivery Address
                  </h3>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {[
                      order.address_line,
                      order.city,
                      order.state,
                      order.country,
                      order.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Default account address"}
                  </p>

                  {order.winner_payment_status !== "PAID" &&
                    order.order_status === "PENDING_DISPATCH" &&
                    addresses.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[var(--color-border)] pt-4">
                      <select
                        value={selectedAddressId}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        aria-label="Select delivery address"
                        className="min-w-[240px] flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)]"
                      >
                        {addresses.map((a) => (
                          <option key={a.address_id} value={String(a.address_id)}>
                            {a.address_line}, {a.city} ({a.pincode})
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={updatingAddress}
                        onClick={handleSaveAddress}
                      >
                        Update Address
                      </Button>
                    </div>
                  )}

                  {order.order_status === "DISPATCHED" && (
                    <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Received the lot in expected condition?
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setDeliveryDialogOpen(true)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Confirm Delivery
                      </Button>
                    </div>
                  )}
                </Card>
              )}

              {/* Seller Dispatch Form */}
              {isSeller &&
                order.winner_payment_status === "PAID" &&
                ["PENDING_DISPATCH", "DISPATCHED"].includes(order.order_status) && (
                <Card className="p-6">
                  <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                    <Truck className="h-4 w-4 text-[var(--color-primary)]" />
                    {order.order_status === "PENDING_DISPATCH"
                      ? "Dispatch Shipment & Trigger Settlement"
                      : "Update Courier Tracking"}
                  </h3>
                  <form onSubmit={handleShipmentSubmit} className="grid gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      placeholder="Courier (e.g. BlueDart)"
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                    <input
                      type="text"
                      required
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Tracking Number"
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                    />
                    <Button type="submit" loading={savingShipment}>
                      {order.order_status === "PENDING_DISPATCH"
                        ? "Submit Shipment"
                        : "Save Tracking"}
                    </Button>
                  </form>
                </Card>
              )}

              {isSeller &&
                ["DISPATCHED", "DELIVERED"].includes(order.order_status) && (
                  <DocumentUploadPanel
                    category="ORDER"
                    entityName="ORDER"
                    entityId={order.order_id}
                    title="Order Shipping & Insurance Documents"
                  />
                )}
            </div>

            {/* Tracking Timeline */}
            <div className="space-y-6">
              <Card className="p-6">
                <h3 className="mb-4 text-sm font-semibold text-[var(--color-text)]">
                  Fulfilment Timeline
                </h3>
                {tracking ? (
                  <ol className="space-y-4">
                    {tracking.timeline.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                            step.completed
                              ? "bg-[var(--color-success)] text-[var(--color-text-inverse)]"
                              : "border border-[var(--color-border-strong)] bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-text)]">
                            {step.step}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {step.at
                              ? formatDateTime(step.at)
                              : step.completed
                                ? "Completed"
                                : "Pending"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    No tracking steps available yet.
                  </p>
                )}

                {order.courier_name && (
                  <div className="mt-5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs">
                    <p className="text-[var(--color-text-secondary)]">
                      Courier: <strong className="text-[var(--color-text)]">{order.courier_name}</strong>
                    </p>
                    <p className="mt-0.5 text-[var(--color-text-secondary)]">
                      AWB:{" "}
                      <span className="font-mono font-semibold text-[var(--color-text)]">
                        {order.tracking_number}
                      </span>
                    </p>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={payDialogOpen}
        onClose={() => setPayDialogOpen(false)}
        onConfirm={handleConfirmPay}
        title="Confirm final order payment"
        description={
          <span>
            You are about to pay{" "}
            <strong className="tabular-nums">{formatCurrency(netPayable)}</strong> via{" "}
            <strong>{paymentMethod}</strong> for Order #{order?.order_id}.
          </span>
        }
        confirmLabel="Pay Balance"
        variant="accent"
        loading={paying}
      />

      <ConfirmDialog
        open={deliveryDialogOpen}
        onClose={() => setDeliveryDialogOpen(false)}
        onConfirm={handleConfirmDelivery}
        title="Confirm delivery received?"
        description="Confirming delivery marks the order as Delivered and finalizes the fulfilment cycle."
        confirmLabel="Confirm Delivery"
        variant="primary"
        loading={confirmingDelivery}
      />
    </DashboardShell>
  );
}
