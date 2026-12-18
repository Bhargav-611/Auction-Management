import { apiRequest } from "@/api/client";
import type {
  ApiResponse,
  ExpertItem,
  ExpertPortalAccessData,
  ProductItem,
  VerificationRequestItem,
} from "@/types/models";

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
