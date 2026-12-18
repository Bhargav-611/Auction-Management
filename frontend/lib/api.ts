export interface AuthUser {
  user_id: string | number;
  username: string;
  legal_first_name: string;
  legal_last_name: string | null;
  mobile_no: string;
  email: string;
  date_of_birth: string | null;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BLOCKED" | "SUSPENDED";
  kyc_status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
  updated_at: string;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: ValidationIssue[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AuthPayload {
  user: AuthUser;
  accessToken: string;
}

export interface DashboardData {
  profile: {
    user_id: string | number;
    username: string;
    legal_first_name: string;
    legal_last_name: string | null;
    status: string;
    kyc_status: string;
  };
  stats: {
    total_products: number;
    approved_products: number;
    pending_products: number;
    active_participations: number;
    auctions_won: number;
    total_bids: number;
    purchase_orders: number;
    sale_orders: number;
    watchlist_count: number;
    open_disputes: number;
    notifications_count: number;
    addresses_count: number;
  };
}

export class ApiError extends Error {
  status: number;
  errors: ValidationIssue[];

  constructor(message: string, status: number, errors: ValidationIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:5000/api/v1";

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

const ACCESS_TOKEN_KEY = "vb_access_token";

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setStoredAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}

async function parseJsonSafe<T>(res: Response): Promise<ApiResponse<T> | null> {
  try {
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<ApiResponse<T>> {
  const { method = "GET", body, token } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const activeToken = token !== undefined ? token : getStoredAccessToken();
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && activeToken) {
    setStoredAccessToken(null);
  }

  const payload = await parseJsonSafe<T>(res);
  if (!res.ok) {
    throw new ApiError(
      payload?.message || `Request failed with status ${res.status}`,
      res.status,
      payload?.errors || []
    );
  }

  return payload || { success: true };
}

// ==================== Auth & User ====================

export async function registerUser(input: {
  username: string;
  legal_first_name: string;
  legal_last_name?: string | null;
  mobile_no: string;
  email: string;
  password: string;
  date_of_birth?: string | null;
}): Promise<ApiResponse<AuthPayload>> {
  const res = await apiRequest<AuthPayload>("/auth/register", {
    method: "POST",
    body: input,
    token: null,
  });
  if (res.data?.accessToken) {
    setStoredAccessToken(res.data.accessToken);
  }
  return res;
}

export async function loginUser(input: {
  identifier: string;
  password: string;
}): Promise<ApiResponse<AuthPayload>> {
  const res = await apiRequest<AuthPayload>("/auth/login", {
    method: "POST",
    body: input,
    token: null,
  });
  if (res.data?.accessToken) {
    setStoredAccessToken(res.data.accessToken);
  }
  return res;
}

export async function logoutUser(): Promise<ApiResponse<null>> {
  try {
    return await apiRequest<null>("/auth/logout", {
      method: "POST",
    });
  } finally {
    setStoredAccessToken(null);
  }
}

export async function getCurrentUser(): Promise<ApiResponse<AuthUser>> {
  return apiRequest<AuthUser>("/users/me");
}

export async function updateMyProfile(input: {
  username?: string;
  legal_first_name?: string;
  legal_last_name?: string | null;
  mobile_no?: string;
  date_of_birth?: string | null;
}): Promise<ApiResponse<AuthUser>> {
  return apiRequest<AuthUser>("/users/me", {
    method: "PATCH",
    body: input,
  });
}

export async function getMyDashboard(): Promise<ApiResponse<DashboardData>> {
  return apiRequest<DashboardData>("/users/me/dashboard");
}

export interface BankDetailsData {
  has_bank_details: boolean;
  kyc_id: string | number | null;
  account_holder_name: string | null;
  masked_ifsc: string | null;
  updated_at: string | null;
}

export async function getMyBankDetails(): Promise<ApiResponse<BankDetailsData>> {
  return apiRequest<BankDetailsData>("/users/me/bank-details");
}

export async function updateMyBankDetails(input: {
  account_holder_name: string;
  ifsc_code: string;
}): Promise<ApiResponse<BankDetailsData>> {
  return apiRequest("/users/me/bank-details", {
    method: "PUT",
    body: input,
  });
}

// ==================== Documents & Document Types ====================

export type DocumentCategory =
  | "KYC"
  | "PRODUCT"
  | "ORDER"
  | "DISPUTE"
  | "FINANCIAL"
  | "COMMON";

export interface DocumentTypeOption {
  value: string;
  label: string;
  description: string;
}

export interface UploadedDocument {
  document_id: string | number;
  entity_name: string;
  entity_id: string | number;
  document_type: string;
  document_label?: string;
  document_link?: string;
  storage_type?: string;
  access_url?: string;
  created_at: string;
}

export async function fetchDocumentTypes(
  category: string,
  includeCommon = false,
  signal?: AbortSignal
): Promise<DocumentTypeOption[]> {
  const params = new URLSearchParams({ category });
  if (includeCommon) params.set("includeCommon", "true");

  const res = await fetch(`${API_ORIGIN}/api/document-types?${params.toString()}`, {
    method: "GET",
    credentials: "include",
    signal,
  });

  const payload = await parseJsonSafe<{
    category: string;
    document_types: DocumentTypeOption[];
  }>(res);

  if (!res.ok) {
    throw new ApiError(
      payload?.message || `Failed to load document types (${res.status})`,
      res.status,
      payload?.errors || []
    );
  }

  return payload?.data?.document_types || [];
}

export async function uploadPrivateDocument(
  formData: FormData
): Promise<ApiResponse<UploadedDocument>> {
  const headers: Record<string, string> = {};
  const token = getStoredAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/documents`, {
    method: "POST",
    headers,
    credentials: "include",
    body: formData,
  });

  if (res.status === 401 && token) {
    setStoredAccessToken(null);
  }

  const payload = await parseJsonSafe<UploadedDocument>(res);
  if (!res.ok) {
    throw new ApiError(
      payload?.message || `Upload failed with status ${res.status}`,
      res.status,
      payload?.errors || []
    );
  }

  return payload || { success: true };
}

export async function listEntityDocuments(
  entityName: string,
  entityId: string | number
): Promise<ApiResponse<UploadedDocument[]>> {
  const params = new URLSearchParams({
    entity_name: entityName,
    entity_id: String(entityId),
  });
  return apiRequest<UploadedDocument[]>(`/documents?${params.toString()}`);
}

export async function deletePrivateDocument(
  documentId: string | number
): Promise<ApiResponse<null>> {
  return apiRequest<null>(`/documents/${documentId}`, { method: "DELETE" });
}

export async function openProtectedDocument(
  documentId: string | number
): Promise<void> {
  const headers: Record<string, string> = {};
  const token = getStoredAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/documents/${documentId}`, {
    method: "GET",
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const payload = await parseJsonSafe<null>(res);
    throw new ApiError(
      payload?.message || `Unable to access document (${res.status})`,
      res.status
    );
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = await parseJsonSafe<{ document_link?: string; signed_url?: string }>(res);
    const link = json?.data?.signed_url || json?.data?.document_link;
    if (link) {
      window.open(link, "_blank", "noopener,noreferrer");
    }
    return;
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

// ==================== KYC ====================

export interface KycRecord {
  kyc_id: string | number;
  user_id: string | number;
  account_holder_name: string;
  ifsc_code: string;
  remaining_resubmissions: number;
  admin_remarks: string | null;
  kyc_status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
  created_at: string;
  updated_at: string;
}

export interface MyKycData {
  kyc_status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
  kyc: KycRecord | null;
  documents: UploadedDocument[];
}

export async function getMyKyc(): Promise<ApiResponse<MyKycData>> {
  return apiRequest<MyKycData>("/kyc");
}

export async function submitMyKyc(input: {
  account_holder_name: string;
  ifsc_code: string;
}): Promise<ApiResponse<KycRecord>> {
  return apiRequest<KycRecord>("/kyc", {
    method: "POST",
    body: input,
  });
}

export async function resubmitMyKyc(
  kycId: string | number,
  input: { account_holder_name?: string; ifsc_code?: string } = {}
): Promise<ApiResponse<KycRecord>> {
  return apiRequest<KycRecord>(`/kyc/${kycId}`, {
    method: "PATCH",
    body: input,
  });
}

// ==================== Categories & Addresses ====================

export interface CategoryItem {
  category_id: string | number;
  category_name: string;
  commission_percentage: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AddressItem {
  address_id: string | number;
  user_id: string | number;
  address_line: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
}

export async function getPublicCategories(search?: string): Promise<ApiResponse<CategoryItem[]>> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiRequest<CategoryItem[]>(`/categories${qs}`, { token: null });
}

export async function getMyAddresses(): Promise<ApiResponse<AddressItem[]>> {
  return apiRequest<AddressItem[]>("/addresses");
}

export async function createAddress(input: {
  address_line: string;
  city: string;
  state: string;
  country?: string;
  pincode: string;
}): Promise<ApiResponse<AddressItem>> {
  return apiRequest<AddressItem>("/addresses", {
    method: "POST",
    body: input,
  });
}

export async function updateAddress(
  addressId: string | number,
  input: {
    address_line?: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
  }
): Promise<ApiResponse<AddressItem>> {
  return apiRequest<AddressItem>(`/addresses/${addressId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteAddress(
  addressId: string | number
): Promise<ApiResponse<null>> {
  return apiRequest<null>(`/addresses/${addressId}`, {
    method: "DELETE",
  });
}

// ==================== Experts & Seller Products ====================

export interface ExpertItem {
  expert_id: string | number;
  name: string;
  email: string;
  mobile_no: string;
  is_available: boolean;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
}

export interface VerificationRequestItem {
  product_request_id: string | number;
  product_id: string | number;
  expert_id: string | number;
  expert_name?: string;
  expert_email?: string;
  product_title?: string;
  product_status?: string;
  seller_id?: string | number;
  token_expires_at: string;
  token_used_at: string | null;
  estimated_min_price: string | null;
  estimated_max_price: string | null;
  expert_decision: "PENDING" | "APPROVED" | "REJECTED";
  remarks: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductItem {
  product_id: string | number;
  user_id: string | number;
  category_id: string | number;
  category_name?: string;
  title: string;
  brand: string | null;
  serial_number: string | null;
  description: string;
  condition: "NEW" | "MINT" | "USED";
  status:
    | "DRAFT"
    | "PENDING_THIRD_PARTY_VERIFICATION"
    | "APPROVED"
    | "REJECTED"
    | "UNLISTED";
  reauction_allowed_at: string | null;
  remaining_resubmissions: number;
  listed: boolean;
  remarks: string | null;
  created_at: string;
  updated_at: string;
  seller_username?: string;
  seller_email?: string;
  seller_name?: string;
  documents?: UploadedDocument[];
  verification_requests?: VerificationRequestItem[];
}

export async function getAvailableExperts(search?: string): Promise<ApiResponse<ExpertItem[]>> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiRequest<ExpertItem[]>(`/experts${qs}`);
}

export async function createProduct(input: {
  category_id: number;
  title: string;
  brand?: string | null;
  serial_number?: string | null;
  description: string;
  condition: "NEW" | "MINT" | "USED";
  documents?: Array<{ document_type: string; document_link: string }>;
}): Promise<ApiResponse<ProductItem>> {
  return apiRequest<ProductItem>("/products", {
    method: "POST",
    body: input,
  });
}

export async function getMyProducts(params?: {
  status?: string;
  search?: string;
}): Promise<ApiResponse<ProductItem[]>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return apiRequest<ProductItem[]>(`/products${query ? `?${query}` : ""}`);
}

export async function getProductById(
  productId: string | number
): Promise<ApiResponse<ProductItem>> {
  return apiRequest<ProductItem>(`/products/${productId}`);
}

export async function updateProduct(
  productId: string | number,
  input: {
    category_id?: number;
    title?: string;
    brand?: string | null;
    serial_number?: string | null;
    description?: string;
    condition?: "NEW" | "MINT" | "USED";
  }
): Promise<ApiResponse<ProductItem>> {
  return apiRequest<ProductItem>(`/products/${productId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteProduct(productId: string | number): Promise<ApiResponse<null>> {
  return apiRequest<null>(`/products/${productId}`, { method: "DELETE" });
}

export async function requestProductVerification(
  productId: string | number,
  expertId: number
): Promise<ApiResponse<VerificationRequestItem>> {
  return apiRequest<VerificationRequestItem>(
    `/products/${productId}/verification-requests`,
    {
      method: "POST",
      body: { expert_id: expertId },
    }
  );
}

export async function getProductVerificationHistory(
  productId: string | number
): Promise<ApiResponse<VerificationRequestItem[]>> {
  return apiRequest<VerificationRequestItem[]>(
    `/products/${productId}/verification-requests`
  );
}

export async function getVerificationReportById(
  requestId: string | number
): Promise<ApiResponse<VerificationRequestItem>> {
  return apiRequest<VerificationRequestItem>(`/verification-requests/${requestId}`);
}

export interface ExpertPortalAccessData {
  product_request_id: string | number;
  expert_name: string;
  token_expires_at: string;
  product: {
    product_id: string | number;
    title: string;
    category_name: string;
    brand: string | null;
    serial_number: string | null;
    description: string;
    condition: string;
    documents: UploadedDocument[];
  };
}

export async function expertAccessProduct(
  token: string
): Promise<ApiResponse<ExpertPortalAccessData>> {
  return apiRequest<ExpertPortalAccessData>("/verification/access", {
    method: "POST",
    body: { token },
    token: null,
  });
}

export async function expertSubmitVerification(input: {
  token: string;
  decision: "APPROVED" | "REJECTED";
  estimated_min_price?: number;
  estimated_max_price?: number;
  remarks: string;
  documents?: Array<{ document_type: string; document_link: string }>;
}): Promise<ApiResponse<VerificationRequestItem>> {
  return apiRequest<VerificationRequestItem>("/verification/submit", {
    method: "POST",
    body: input,
    token: null,
  });
}

// ==================== Auctions, Participations & Bidding ====================

export type AuctionType =
  | "Open-bid"
  | "First-price sealed"
  | "Second-price sealed"
  | "Buy Now";

export type AuctionStatus =
  | "DRAFT"
  | "UPCOMING"
  | "LIVE"
  | "COMPLETED"
  | "CANCELLED"
  | "UNLISTED";

export interface PublicAuctionListItem {
  auction_id: string | number;
  auction_type: AuctionType;
  base_price: string;
  minimum_bid_increment: string;
  maximum_bid_limit?: string | null;
  start_time: string;
  end_time: string;
  proxy_bidding_enabled: boolean;
  buy_now_enabled: boolean;
  buy_now_price: string | null;
  anti_sniping_enabled: boolean;
  security_deposit_percentage: string;
  entry_fee: string;
  status: AuctionStatus;
  product_id: string | number;
  title: string;
  brand: string | null;
  condition: string;
  category_id: string | number;
  category_name: string;
  estimated_min_price: string | null;
  estimated_max_price: string | null;
  participant_count: number;
  current_highest_bid: string | null;
}

export interface PastSaleItem {
  result_id: string | number;
  auction_id: string | number;
  sale_price: string;
  sale_method: "BID" | "BUY_NOW";
  sold_at: string;
  auction_type: AuctionType;
  base_price: string;
  title: string;
  brand: string | null;
  condition: string;
  category_id: string | number;
  category_name: string;
}

export interface AuctionDetail extends PublicAuctionListItem {
  product_request_id?: string | number | null;
  product_title?: string;
  expert_id?: string | number;
  expert_decision?: string;
  verification_remarks?: string | null;
  expert_name?: string;
  seller_id: string | number;
  seller_username: string;
  serial_number?: string | null;
  description: string;
  product_status: string;
  product_listed: boolean;
  reauction_allowed_at?: string | null;
  winner_user_id?: string | number | null;
  anti_sniping_seconds?: number;
  extending_seconds?: number;
  price_reduction_enabled?: boolean;
  price_reduction_percentage?: string | null;
  payment_deadline_hours?: number;
  cancellation_reason?: string | null;
  bid_count: number;
  highest_bid: string | null;
  documents: UploadedDocument[];
}

export interface AuctionResultItem {
  result_id: string | number;
  auction_id: string | number;
  result_status: "SOLD" | "UNSOLD";
  sale_method: "BID" | "BUY_NOW" | null;
  sale_price: string | null;
  created_at: string;
  winner_user_id?: string | number | null;
  winner_username?: string | null;
  payment_status?: string;
  payment_deadline?: string | null;
}

export interface ParticipantItem {
  participant_id: string | number;
  user_id?: string | number;
  auction_id?: string | number;
  deposit_amount?: string;
  entry_fee_amount?: string;
  payment_status: string;
  proxy_bidding_enabled?: boolean;
  max_proxy_bid_price?: string | null;
  status: string;
  created_at?: string;
  joined_at?: string;
  username?: string;
  legal_first_name?: string;
  legal_last_name?: string | null;
  email?: string;
  mobile_no?: string;
  auction_type?: AuctionType;
  base_price?: string;
  start_time?: string;
  end_time?: string;
  auction_status?: AuctionStatus;
  auction_proxy_enabled?: boolean;
  product_title?: string;
  category_name?: string;
}

export interface BidItem {
  bid_id: string | number;
  auction_id: string | number;
  participant_id: string | number;
  bid_amount: string;
  bid_type: "MANUAL" | "PROXY";
  bid_time: string;
  user_id?: string | number;
  bidder_username?: string;
  auction_type?: AuctionType;
  auction_status?: AuctionStatus;
  product_title?: string;
}

export async function listPublicAuctions(params?: {
  status?: string;
  category_id?: number;
  auction_type?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<PublicAuctionListItem>>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.category_id) qs.set("category_id", String(params.category_id));
  if (params?.auction_type) qs.set("auction_type", params.auction_type);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<PublicAuctionListItem>>(
    `/auctions${q ? `?${q}` : ""}`,
    { token: null }
  );
}

export async function listPastSales(params?: {
  category_id?: number;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResult<PastSaleItem>>> {
  const qs = new URLSearchParams();
  if (params?.category_id) qs.set("category_id", String(params.category_id));
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const q = qs.toString();
  return apiRequest<PaginatedResult<PastSaleItem>>(
    `/auctions/past-sales${q ? `?${q}` : ""}`,
    { token: null }
  );
}

export async function getAuctionById(
  auctionId: string | number
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/auctions/${auctionId}`);
}

export async function getAuctionResult(
  auctionId: string | number
): Promise<ApiResponse<AuctionResultItem>> {
  return apiRequest<AuctionResultItem>(`/auctions/${auctionId}/result`);
}

export async function getAuctionHighestBid(auctionId: string | number): Promise<
  ApiResponse<{
    auction_id: string | number;
    hidden: boolean;
    message?: string;
    base_price?: string;
    highest_bid?: string | null;
    bid_count?: number;
  }>
> {
  return apiRequest(`/auctions/${auctionId}/highest-bid`);
}

export async function getMyAuctions(
  status?: string
): Promise<ApiResponse<Array<AuctionDetail & { product_title?: string }>>> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest(`/auctions/me${qs}`);
}

export async function createAuction(input: {
  product_id: number;
  auction_type: AuctionType;
  base_price: number;
  minimum_bid_increment?: number;
  maximum_bid_limit?: number | null;
  start_time: string;
  end_time: string;
  proxy_bidding_enabled?: boolean;
  buy_now_enabled?: boolean;
  buy_now_price?: number | null;
  anti_sniping_enabled?: boolean;
  anti_sniping_seconds?: number;
  extending_seconds?: number;
  security_deposit_percentage?: number;
  entry_fee?: number;
  price_reduction_enabled?: boolean;
  price_reduction_percentage?: number | null;
  payment_deadline_hours?: number;
}): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>("/auctions", {
    method: "POST",
    body: input,
  });
}

export async function updateAuction(
  auctionId: string | number,
  input: Record<string, unknown>
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/auctions/${auctionId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function publishAuction(
  auctionId: string | number
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/auctions/${auctionId}/publish`, {
    method: "POST",
  });
}

export async function cancelAuction(
  auctionId: string | number,
  cancellationReason: string
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/auctions/${auctionId}/cancel`, {
    method: "POST",
    body: { cancellation_reason: cancellationReason },
  });
}

export async function reauctionAuction(
  auctionId: string | number,
  input: { start_time: string; end_time: string; base_price?: number }
): Promise<ApiResponse<AuctionDetail>> {
  return apiRequest<AuctionDetail>(`/auctions/${auctionId}/reauction`, {
    method: "POST",
    body: input,
  });
}

export async function joinAuction(
  auctionId: string | number,
  input: {
    accept_terms: true;
    payment_method?: string;
    confirm_payment?: boolean;
    proxy_bidding_enabled?: boolean;
    max_proxy_bid_price?: number | null;
  }
): Promise<
  ApiResponse<{
    participant: ParticipantItem;
    total_due: number;
    transactions: TransactionItem[];
  }>
> {
  return apiRequest(`/auctions/${auctionId}/join`, {
    method: "POST",
    body: input,
  });
}

export async function getAuctionParticipants(
  auctionId: string | number
): Promise<ApiResponse<ParticipantItem[]>> {
  return apiRequest<ParticipantItem[]>(`/auctions/${auctionId}/participants`);
}

export async function getMyParticipations(): Promise<ApiResponse<ParticipantItem[]>> {
  return apiRequest<ParticipantItem[]>("/participations");
}

export async function getParticipationById(
  participationId: string | number
): Promise<ApiResponse<ParticipantItem>> {
  return apiRequest<ParticipantItem>(`/participations/${participationId}`);
}

export async function updateProxyBidConfig(
  participationId: string | number,
  input: {
    proxy_bidding_enabled: boolean;
    max_proxy_bid_price?: number | null;
  }
): Promise<ApiResponse<ParticipantItem>> {
  return apiRequest<ParticipantItem>(`/participations/${participationId}/proxy-bid`, {
    method: "PATCH",
    body: input,
  });
}

export async function placeBid(
  auctionId: string | number,
  bidAmount: number
): Promise<ApiResponse<BidItem>> {
  return apiRequest<BidItem>(`/auctions/${auctionId}/bids`, {
    method: "POST",
    body: { bid_amount: bidAmount },
  });
}

export async function getAuctionBids(
  auctionId: string | number
): Promise<ApiResponse<BidItem[]>> {
  return apiRequest<BidItem[]>(`/auctions/${auctionId}/bids`);
}

export async function buyNow(
  auctionId: string | number
): Promise<ApiResponse<AuctionResultItem & { order_id?: string | number | null }>> {
  return apiRequest(`/auctions/${auctionId}/buy-now`, { method: "POST" });
}

export async function getMyBids(): Promise<ApiResponse<BidItem[]>> {
  return apiRequest<BidItem[]>("/bids");
}

// ==================== Finance & Orders ====================

export interface TransactionItem {
  transaction_id: string | number;
  user_id: string | number;
  auction_id: string | number | null;
  order_id: string | number | null;
  transaction_type: "SECURITY_DEPOSIT" | "ENTRY_FEE" | "FINAL_PAYMENT" | "REFUND" | "SETTLEMENT";
  amount: string;
  payment_method: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  completed_at: string | null;
  created_at: string;
  product_title?: string;
  username?: string;
  email?: string;
}

export interface InvoiceData {
  invoice_number: string;
  transaction_id: string | number;
  transaction_type: string;
  billed_to: {
    user_id: string | number;
    username: string;
    email: string;
  };
  amount: string;
  payment_method: string;
  status: string;
  issued_at: string;
  order: {
    order_id: string | number;
    product_title: string;
    order_amount: string;
    commission_amount: string;
    net_seller_payout: string;
  } | null;
}

export interface OrderItem {
  order_id: string | number;
  result_id: string | number;
  address_id: string | number;
  order_amount: string;
  commission_amount: string;
  net_seller_payout: string;
  order_status: "PENDING_DISPATCH" | "DISPATCHED" | "DELIVERED";
  settlement_status: "PENDING" | "SETTLED" | "FAILED";
  courier_name: string | null;
  tracking_number: string | null;
  dispatch_date: string | null;
  delivery_date: string | null;
  created_at: string;
  updated_at: string;
  auction_id: string | number;
  winner_payment_status: string;
  sale_method?: string;
  buyer_id: string | number;
  deposit_amount: string;
  product_title: string;
  seller_id: string | number;
  buyer_username?: string;
  buyer_email?: string;
  seller_username?: string;
  seller_email?: string;
  address_line?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  transactions?: TransactionItem[];
}

export interface OrderTrackingData {
  order_id: string | number;
  order_status: string;
  courier_name: string | null;
  tracking_number: string | null;
  timeline: Array<{ step: string; completed: boolean; at: string | null }>;
}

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

// ==================== Disputes ====================

export interface DisputeMessageItem {
  message_id: string | number;
  dispute_id: string | number;
  sender_id: string | number;
  message: string;
  created_at: string;
  sender_username?: string;
  sender_role?: string;
}

export interface DisputeItem {
  dispute_id: string | number;
  order_id: string | number | null;
  auction_id: string | number | null;
  transaction_id: string | number | null;
  user_raised_by: string | number;
  respondent_user_id: string | number;
  subject: string;
  description: string;
  status: "OPEN" | "IN_REVIEW" | "EVIDENCE_REQUIRED" | "RESOLVED" | "REJECTED";
  resolution_note?: string | null;
  admin_remarks?: string | null;
  resolved_by_user_id?: string | number | null;
  created_at: string;
  updated_at: string;
  raiser_username?: string;
  raiser_email?: string;
  respondent_username?: string;
  respondent_email?: string;
  resolved_by_username?: string | null;
  evidence?: UploadedDocument[];
  messages?: DisputeMessageItem[];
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

// ==================== Notifications ====================

export interface NotificationItem {
  notification_id: string | number;
  user_id: string | number;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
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

// ==================== Admin ====================

export interface AdminDashboardStats {
  total_users: number;
  pending_kyc: number;
  verified_users: number;
  total_products: number;
  pending_verification_products: number;
  upcoming_auctions: number;
  live_auctions: number;
  completed_auctions: number;
  total_orders: number;
  pending_settlements: number;
  open_disputes: number;
  total_gmv: string;
  total_commission: string;
}

export interface AdminKycItem extends KycRecord {
  username: string;
  legal_first_name: string;
  legal_last_name: string | null;
  email: string;
  mobile_no: string;
  user_status: string;
  documents?: UploadedDocument[];
}

export interface PlatformSettings {
  id: number;
  default_commission_percentage: number | string;
  max_kyc_resubmissions: number;
  max_product_resubmissions: number;
  min_registration_hours: number;
  min_auction_duration_minutes: number;
  max_auction_duration_days: number;
  min_eligible_participants: number;
  reauction_limit_hours: number;
  terms_policy: string;
  updated_at: string;
}

export interface AuditLogItem {
  log_id: number;
  actor_id: string | number | null;
  actor: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | number | null;
  details: Record<string, unknown> | null;
  at: string;
}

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
