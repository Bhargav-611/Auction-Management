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

export interface BankDetailsData {
  has_bank_details: boolean;
  kyc_id: string | number | null;
  account_holder_name: string | null;
  masked_ifsc: string | null;
  updated_at: string | null;
}

export type DocumentCategory =
  | "KYC"
  | "PRODUCT"
  | "ORDER"
  | "DISPUTE"
  | "FINANCIAL"
  | "COMMON";

export type DocumentEntityName =
  | "USER"
  | "KYC"
  | "PRODUCT"
  | "PRODUCT_REQUEST"
  | "ORDER"
  | "TRANSACTION"
  | "INVOICE"
  | "DISPUTE";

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

export interface TransactionItem {
  transaction_id: string | number;
  user_id: string | number;
  auction_id: string | number | null;
  order_id: string | number | null;
  transaction_type:
    | "SECURITY_DEPOSIT"
    | "ENTRY_FEE"
    | "FINAL_PAYMENT"
    | "REFUND"
    | "SETTLEMENT";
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

export interface NotificationItem {
  notification_id: string | number;
  user_id: string | number;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
}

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
