import { apiRequest } from "@/api/client";
import type {
  ApiResponse,
  AuctionDetail,
  AuctionResultItem,
  AuctionType,
  BidItem,
  CategoryItem,
  PaginatedResult,
  ParticipantItem,
  PastSaleItem,
  PublicAuctionListItem,
  TransactionItem,
} from "@/types/models";

export async function getPublicCategories(search?: string): Promise<ApiResponse<CategoryItem[]>> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiRequest<CategoryItem[]>(`/categories${qs}`, { token: null });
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
