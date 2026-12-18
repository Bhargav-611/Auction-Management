import type { ApiResponse, ValidationIssue } from "@/types/models";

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
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") ||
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

export async function parseJsonSafe<T>(res: Response): Promise<ApiResponse<T> | null> {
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
