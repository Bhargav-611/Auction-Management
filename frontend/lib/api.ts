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

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:5000/api/v1";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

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

export async function getMyDashboard(): Promise<ApiResponse<DashboardData>> {
  return apiRequest<DashboardData>("/users/me/dashboard");
}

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
  document_label: string;
  storage_type: string;
  access_url: string;
  created_at: string;
}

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
    const json = await parseJsonSafe<{ document_link?: string }>(res);
    if (json?.data?.document_link) {
      window.open(json.data.document_link, "_blank", "noopener,noreferrer");
    }
    return;
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export async function getMyKyc(): Promise<ApiResponse<MyKycData>> {
  return apiRequest<MyKycData>("/kyc/me");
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

export async function updateMyBankDetails(input: {
  account_holder_name: string;
  ifsc_code: string;
}): Promise<
  ApiResponse<{
    kyc_id: string | number;
    account_holder_name: string;
    masked_ifsc: string;
  }>
> {
  return apiRequest("/users/me/bank-details", {
    method: "PUT",
    body: input,
  });
}

export interface CategoryItem {
  category_id: string | number;
  category_name: string;
  commission_percentage: string | null;
  is_active: boolean;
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

export async function getPublicCategories(): Promise<ApiResponse<CategoryItem[]>> {
  return apiRequest<CategoryItem[]>("/categories", { token: null });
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
