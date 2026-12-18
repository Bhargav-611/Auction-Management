import { apiRequest } from "@/api/client";
import type {
  ApiResponse,
  DisputeItem,
  DisputeMessageItem,
  InvoiceData,
  NotificationItem,
  OrderItem,
  OrderTrackingData,
  TransactionItem,
  UploadedDocument,
} from "@/types/models";

export async function initiatePayment(input: {
  transaction_type: "SECURITY_DEPOSIT" | "ENTRY_FEE" | "FINAL_PAYMENT";
  auction_id?: number;
  order_id?: number;
  payment_method?: string;
  confirm_payment?: boolean;
}): Promise<ApiResponse<TransactionItem>> {
  return apiRequest<TransactionItem>("/payments", {
    method: "POST",
    body: input,
  });
}

export async function getMyPayments(): Promise<ApiResponse<TransactionItem[]>> {
  return apiRequest<TransactionItem[]>("/payments");
}

export async function getPaymentById(
  id: string | number
): Promise<ApiResponse<TransactionItem>> {
  return apiRequest<TransactionItem>(`/payments/${id}`);
}

export async function getPaymentInvoice(
  id: string | number
): Promise<ApiResponse<InvoiceData>> {
  return apiRequest<InvoiceData>(`/payments/${id}/invoice`);
}

export async function getMyRefunds(): Promise<ApiResponse<TransactionItem[]>> {
  return apiRequest<TransactionItem[]>("/refunds");
}

export async function getMySettlements(): Promise<ApiResponse<TransactionItem[]>> {
  return apiRequest<TransactionItem[]>("/settlements");
}

export async function getMyOrders(
  type: "purchase" | "sale" = "purchase"
): Promise<ApiResponse<OrderItem[]>> {
  return apiRequest<OrderItem[]>(`/orders?type=${type}`);
}

export async function getOrderById(
  orderId: string | number
): Promise<ApiResponse<OrderItem>> {
  return apiRequest<OrderItem>(`/orders/${orderId}`);
}

export async function payOrder(
  orderId: string | number,
  input: { payment_method?: string; confirm_payment?: boolean } = {}
): Promise<ApiResponse<{ order: OrderItem; transaction: TransactionItem }>> {
  return apiRequest(`/orders/${orderId}/pay`, {
    method: "POST",
    body: input,
  });
}

export async function updateOrderDeliveryAddress(
  orderId: string | number,
  addressId: number
): Promise<ApiResponse<OrderItem>> {
  return apiRequest<OrderItem>(`/orders/${orderId}/delivery-address`, {
    method: "PATCH",
    body: { address_id: addressId },
  });
}

export async function confirmOrderDelivery(
  orderId: string | number
): Promise<ApiResponse<OrderItem>> {
  return apiRequest<OrderItem>(`/orders/${orderId}/confirm-delivery`, {
    method: "POST",
  });
}

export async function submitOrderShipment(
  orderId: string | number,
  input: { courier_name: string; tracking_number: string }
): Promise<ApiResponse<{ order: OrderItem; settlement: TransactionItem }>> {
  return apiRequest(`/orders/${orderId}/shipment`, {
    method: "POST",
    body: input,
  });
}

export async function updateOrderShipment(
  orderId: string | number,
  input: { courier_name?: string; tracking_number?: string }
): Promise<ApiResponse<OrderItem>> {
  return apiRequest<OrderItem>(`/orders/${orderId}/shipment`, {
    method: "PATCH",
    body: input,
  });
}

export async function getOrderTracking(
  orderId: string | number
): Promise<ApiResponse<OrderTrackingData>> {
  return apiRequest<OrderTrackingData>(`/orders/${orderId}/tracking`);
}

export async function createDispute(input: {
  order_id?: number | null;
  auction_id?: number | null;
  transaction_id?: number | null;
  subject: string;
  description: string;
  documents?: Array<{ document_type: string; document_link: string }>;
}): Promise<ApiResponse<DisputeItem>> {
  return apiRequest<DisputeItem>("/disputes", {
    method: "POST",
    body: input,
  });
}

export async function getMyDisputes(): Promise<ApiResponse<DisputeItem[]>> {
  return apiRequest<DisputeItem[]>("/disputes");
}

export async function getDisputeById(
  disputeId: string | number
): Promise<ApiResponse<DisputeItem>> {
  return apiRequest<DisputeItem>(`/disputes/${disputeId}`);
}

export async function submitDisputeEvidence(
  disputeId: string | number,
  input: {
    documents: Array<{ document_type: string; document_link: string }>;
    note?: string;
  }
): Promise<ApiResponse<UploadedDocument[]>> {
  return apiRequest<UploadedDocument[]>(`/disputes/${disputeId}/evidence`, {
    method: "POST",
    body: input,
  });
}

export async function sendDisputeMessage(
  disputeId: string | number,
  message: string
): Promise<ApiResponse<DisputeMessageItem>> {
  return apiRequest<DisputeMessageItem>(`/disputes/${disputeId}/messages`, {
    method: "POST",
    body: { message },
  });
}

export async function submitDisputeProposal(
  disputeId: string | number,
  input: { proposed_resolution: string; details: string }
): Promise<ApiResponse<DisputeMessageItem>> {
  return apiRequest<DisputeMessageItem>(`/disputes/${disputeId}/proposals`, {
    method: "POST",
    body: input,
  });
}

export async function resolveDispute(
  disputeId: string | number,
  resolutionNote?: string
): Promise<ApiResponse<DisputeItem>> {
  return apiRequest<DisputeItem>(`/disputes/${disputeId}/resolve`, {
    method: "POST",
    body: resolutionNote ? { resolution_note: resolutionNote } : {},
  });
}

export async function getNotifications(): Promise<ApiResponse<NotificationItem[]>> {
  return apiRequest<NotificationItem[]>("/notifications");
}

export async function getUnreadNotificationCount(): Promise<
  ApiResponse<{ unread_count: number }>
> {
  return apiRequest<{ unread_count: number }>("/notifications/unread-count");
}

export async function markNotificationRead(
  notificationId: string | number
): Promise<ApiResponse<null>> {
  return apiRequest<null>(`/notifications/${notificationId}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead(): Promise<ApiResponse<null>> {
  return apiRequest<null>("/notifications/read-all", {
    method: "PATCH",
  });
}
