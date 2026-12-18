import { apiRequest } from "@/api/client";
import type {
  AddressItem,
  AdminDashboardStats,
  AdminKycItem,
  ApiResponse,
  AuctionDetail,
  AuditLogItem,
  AuthUser,
  CategoryItem,
  DisputeItem,
  ExpertItem,
  KycRecord,
  OrderItem,
  PaginatedResult,
  PlatformSettings,
  ProductItem,
  TransactionItem,
  VerificationRequestItem,
} from "@/types/models";

export async function getAdminDashboard(): Promise<ApiResponse<AdminDashboardStats>> {
  return apiRequest<AdminDashboardStats>("/admin/dashboard");
}

export async function listAdminUsers(params?: {
  role?: string;
  status?: string;
  kyc_status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<AuthUser>>> {
  const qs = new URLSearchParams();
  if (params?.role) qs.set("role", params.role);
  if (params?.status) qs.set("status", params.status);
  if (params?.kyc_status) qs.set("kyc_status", params.kyc_status);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<AuthUser>>(`/admin/users${q ? `?${q}` : ""}`);
}

export async function getAdminUserById(userId: string | number): Promise<
  ApiResponse<{
    user: AuthUser;
    addresses: AddressItem[];
    kyc: KycRecord | null;
  }>
> {
  return apiRequest(`/admin/users/${userId}`);
}

export async function updateAdminUserStatus(
  userId: string | number,
  status: "ACTIVE" | "SUSPENDED" | "BLOCKED"
): Promise<ApiResponse<AuthUser>> {
  return apiRequest<AuthUser>(`/admin/users/${userId}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export async function getAdminKycList(params?: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<AdminKycItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<AdminKycItem>>(`/admin/kyc${q ? `?${q}` : ""}`);
}

export async function getAdminKycDetail(
  kycId: string | number
): Promise<ApiResponse<AdminKycItem>> {
  return apiRequest<AdminKycItem>(`/admin/kyc/${kycId}`);
}

export async function reviewAdminKyc(
  kycId: string | number,
  input: { status: "APPROVED" | "REJECTED"; admin_remarks?: string | null }
): Promise<ApiResponse<KycRecord>> {
  return apiRequest<KycRecord>(`/admin/kyc/${kycId}/review`, {
    method: "PATCH",
    body: input,
  });
}

export async function createAdminCategory(input: {
  category_name: string;
  commission_percentage?: number | null;
  is_active?: boolean;
}): Promise<ApiResponse<CategoryItem>> {
  return apiRequest<CategoryItem>("/admin/categories", {
    method: "POST",
    body: input,
  });
}

export async function updateAdminCategory(
  categoryId: string | number,
  input: {
    category_name?: string;
    commission_percentage?: number | null;
    is_active?: boolean;
  }
): Promise<ApiResponse<CategoryItem>> {
  return apiRequest<CategoryItem>(`/admin/categories/${categoryId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteAdminCategory(
  categoryId: string | number
): Promise<ApiResponse<CategoryItem>> {
  return apiRequest<CategoryItem>(`/admin/categories/${categoryId}`, {
    method: "DELETE",
  });
}

export async function getAdminExperts(params?: {
  search?: string;
  include_deleted?: boolean;
  is_available?: boolean;
}): Promise<ApiResponse<ExpertItem[]>> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.include_deleted !== undefined)
    qs.set("include_deleted", String(params.include_deleted));
  if (params?.is_available !== undefined)
    qs.set("is_available", String(params.is_available));
  const q = qs.toString();
  return apiRequest<ExpertItem[]>(`/admin/experts${q ? `?${q}` : ""}`);
}

export async function createAdminExpert(input: {
  name: string;
  email: string;
  mobile_no: string;
  is_available?: boolean;
}): Promise<ApiResponse<ExpertItem>> {
  return apiRequest<ExpertItem>("/admin/experts", {
    method: "POST",
    body: input,
  });
}

export async function updateAdminExpert(
  expertId: string | number,
  input: {
    name?: string;
    email?: string;
    mobile_no?: string;
    is_available?: boolean;
  }
): Promise<ApiResponse<ExpertItem>> {
  return apiRequest<ExpertItem>(`/admin/experts/${expertId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteAdminExpert(
  expertId: string | number
): Promise<ApiResponse<ExpertItem>> {
  return apiRequest<ExpertItem>(`/admin/experts/${expertId}`, {
    method: "DELETE",
  });
}

export async function getAdminProducts(params?: {
  status?: string;
  search?: string;
  category_id?: number;
  listed?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<ProductItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  if (params?.category_id) qs.set("category_id", String(params.category_id));
  if (params?.listed) qs.set("listed", params.listed);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<ProductItem>>(`/admin/products${q ? `?${q}` : ""}`);
}

export async function adminUnlistProduct(
  productId: string | number,
  remarks: string
): Promise<ApiResponse<ProductItem>> {
  return apiRequest<ProductItem>(`/admin/products/${productId}/unlist`, {
    method: "PATCH",
    body: { remarks },
  });
}

export async function getAdminVerificationRequests(params?: {
  decision?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<VerificationRequestItem>>> {
  const qs = new URLSearchParams();
  if (params?.decision) qs.set("decision", params.decision);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<VerificationRequestItem>>(
    `/admin/verification-requests${q ? `?${q}` : ""}`
  );
}

export async function getAdminAuctions(params?: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<AuctionDetail>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<AuctionDetail>>(`/admin/auctions${q ? `?${q}` : ""}`);
}

export async function adminUnlistAuction(
  auctionId: string | number,
  reason: string
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/admin/auctions/${auctionId}/unlist`, {
    method: "PATCH",
    body: { reason },
  });
}

export async function getAdminPayments(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<TransactionItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<TransactionItem>>(`/admin/payments${q ? `?${q}` : ""}`);
}

export async function getAdminRefunds(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<TransactionItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<TransactionItem>>(`/admin/refunds${q ? `?${q}` : ""}`);
}

export async function getAdminOrders(params?: {
  order_status?: string;
  settlement_status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<OrderItem>>> {
  const qs = new URLSearchParams();
  if (params?.order_status) qs.set("order_status", params.order_status);
  if (params?.settlement_status) qs.set("settlement_status", params.settlement_status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<OrderItem>>(`/admin/orders${q ? `?${q}` : ""}`);
}

export async function getAdminShipments(params?: {
  order_status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<OrderItem>>> {
  const qs = new URLSearchParams();
  if (params?.order_status) qs.set("order_status", params.order_status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<OrderItem>>(`/admin/shipments${q ? `?${q}` : ""}`);
}

export async function getAdminSettlements(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<TransactionItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<TransactionItem>>(
    `/admin/settlements${q ? `?${q}` : ""}`
  );
}

export async function getAdminDisputes(params?: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<DisputeItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<DisputeItem>>(`/admin/disputes${q ? `?${q}` : ""}`);
}

export async function adminInterveneDispute(
  disputeId: string | number,
  input: {
    status: "IN_REVIEW" | "EVIDENCE_REQUIRED" | "RESOLVED" | "REJECTED";
    remarks: string;
    refund_buyer?: boolean;
  }
): Promise<ApiResponse<DisputeItem>> {
  return apiRequest<DisputeItem>(`/admin/disputes/${disputeId}/intervene`, {
    method: "POST",
    body: input,
  });
}

export async function getAdminSettings(): Promise<ApiResponse<PlatformSettings>> {
  return apiRequest<PlatformSettings>("/admin/settings");
}

export async function updateAdminSettings(
  input: Partial<Omit<PlatformSettings, "id" | "updated_at">>
): Promise<ApiResponse<PlatformSettings>> {
  return apiRequest<PlatformSettings>("/admin/settings", {
    method: "PATCH",
    body: input,
  });
}

export async function getAdminCommissionConfig(): Promise<
  ApiResponse<{
    default_commission_percentage: string;
    updated_at: string;
    categories: CategoryItem[];
  }>
> {
  return apiRequest("/admin/commission");
}

export async function updateAdminCommissionConfig(input: {
  default_commission_percentage?: number;
  category_id?: number;
  category_commission_percentage?: number | null;
}): Promise<
  ApiResponse<{
    default_commission_percentage: string;
    updated_at: string;
    categories: CategoryItem[];
  }>
> {
  return apiRequest("/admin/commission", {
    method: "PATCH",
    body: input,
  });
}

export async function getAdminReports(): Promise<
  ApiResponse<{
    summary: {
      total_gmv: string;
      total_commission_revenue: string;
      total_settled_payouts: string;
      sold_auctions: number;
      unsold_auctions: number;
    };
    sales_by_category: Array<{
      category_id: string | number;
      category_name: string;
      order_count: number;
      gross_volume: string;
      commission_earned: string;
    }>;
    transactions_breakdown: Array<{
      transaction_type: string;
      status: string;
      count: number;
      total_amount: string;
    }>;
  }>
> {
  return apiRequest("/admin/reports");
}

export async function getAdminAuditLogs(params?: {
  action?: string;
  entity_type?: string;
  search?: string;
}): Promise<ApiResponse<AuditLogItem[]>> {
  const qs = new URLSearchParams();
  if (params?.action) qs.set("action", params.action);
  if (params?.entity_type) qs.set("entity_type", params.entity_type);
  if (params?.search) qs.set("search", params.search);
  const q = qs.toString();
  return apiRequest<AuditLogItem[]>(`/admin/audit-logs${q ? `?${q}` : ""}`);
}
