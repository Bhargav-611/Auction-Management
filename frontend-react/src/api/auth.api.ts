import {
  API_BASE_URL,
  API_ORIGIN,
  ApiError,
  apiRequest,
  getStoredAccessToken,
  parseJsonSafe,
  setStoredAccessToken,
} from "@/api/client";
import type {
  AddressItem,
  ApiResponse,
  AuthPayload,
  AuthUser,
  BankDetailsData,
  DashboardData,
  DocumentTypeOption,
  KycRecord,
  MyKycData,
  UploadedDocument,
} from "@/types/models";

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

export async function getMyBankDetails(): Promise<ApiResponse<BankDetailsData>> {
  return apiRequest<BankDetailsData>("/users/me/bank-details");
}

export async function updateMyBankDetails(input: {
  account_holder_name: string;
  ifsc_code: string;
}): Promise<ApiResponse<BankDetailsData>> {
  return apiRequest<BankDetailsData>("/users/me/bank-details", {
    method: "PUT",
    body: input,
  });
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
