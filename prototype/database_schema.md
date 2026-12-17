## **1. platform_settings**

**Purpose:** Stores global business rules and default platform configuration.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| id | INT | PK, Default: 1 | Singleton configuration ID |
| default_commission_percentage | NUMERIC(5,2) | NN, 8.00 | Default platform commission |
| max_kyc_resubmissions | INT | NN, 3 | Maximum KYC resubmissions |
| max_product_resubmissions | INT | NN, 3 | Maximum product resubmissions |
| min_registration_hours | INT | NN, 24 | Minimum registration period |
| min_auction_duration_minutes | INT | NN, 30 | Minimum auction duration |
| max_auction_duration_days | INT | NN, 7 | Maximum auction duration |
| min_eligible_participants | INT | NN, 2 | Minimum participants required |
| reauction_limit_hours | INT | NN, 24 | Waiting period before reauction |
| terms_policy | TEXT | NN | Platform terms and policies |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last configuration update |

## **2. users**

**Purpose:** Stores registered user information, authentication credentials and account status.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| user_id | BIGINT | PK, AI | Unique user ID |
| username | VARCHAR(64) | NN, UK | Unique username |
| legal_first_name | VARCHAR(80) | NN | Legal first name |
| legal_last_name | VARCHAR(80) | Nullable | Legal last name |
| mobile_no | VARCHAR(24) | NN | Mobile number |
| email | VARCHAR(160) | NN, UK | Email address |
| password | TEXT | NN | Hashed password |
| date_of_birth | DATE | Nullable | Date of birth |
| role | VARCHAR(16) | NN, USER | User role |
| status | VARCHAR(24) | NN, ACTIVE | Account status |
| kyc_status | VARCHAR(24) | NN, NOT_SUBMITTED | KYC verification status |
| created_at | TIMESTAMPTZ | NN, NOW() | Account creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Allowed values**

| Field | Values |
| --- | --- |
| role | USER, ADMIN |
| status | ACTIVE, BLOCKED, SUSPENDED |
| kyc_status | NOT_SUBMITTED, PENDING, APPROVED, REJECTED |

## **3. experts**

**Purpose:** Stores third-party experts responsible for product authenticity verification and valuation.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| expert_id | BIGINT | PK, AI | Unique expert ID |
| name | VARCHAR(120) | NN | Expert name |
| email | VARCHAR(160) | NN, UK | Expert email |
| mobile_no | VARCHAR(24) | NN | Contact number |
| is_available | BOOLEAN | NN, TRUE | Expert availability |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

## **4. addresses**

**Purpose:** Stores multiple addresses associated with a user.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| address_id | BIGINT | PK, AI | Unique address ID |
| user_id | BIGINT | FK, NN | References users |
| address_line | TEXT | NN | Complete street address |
| city | VARCHAR(80) | NN | City |
| state | VARCHAR(80) | NN | State |
| country | VARCHAR(80) | NN, India | Country |
| pincode | VARCHAR(20) | NN | Postal code |

## **5. kycs**

**Purpose:** Stores user KYC verification information and bank account references.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| kyc_id | BIGINT | PK, AI | Unique KYC ID |
| user_id | BIGINT | FK, NN | References users |
| account_holder_name | VARCHAR(120) | NN | Bank account holder |
| ifsc_code | VARCHAR(20) | NN | Bank IFSC code |
| remaining_resubmissions | INT | NN, 3 | Remaining KYC attempts |
| admin_remarks | TEXT | Nullable | Admin verification remarks |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

## **6. categories**

**Purpose:** Manages product categories, category-specific commissions and verification requirements.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| category_id | BIGINT | PK, AI | Unique category ID |
| category_name | VARCHAR(120) | NN, UK | Category name |
| commission_percentage | NUMERIC(5,2) | Nullable, 0–100 | Category-specific commission |
| is_active | BOOLEAN | NN, TRUE | Category availability |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

## **7. products**

**Purpose:** Stores products submitted by sellers and tracks their approval and listing status.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| product_id | BIGINT | PK, AI | Unique product ID |
| user_id | BIGINT | FK, NN | Product owner |
| category_id | BIGINT | FK, NN | Product category |
| title | VARCHAR(200) | NN | Product title |
| brand | VARCHAR(120) | Nullable | Product brand |
| serial_number | VARCHAR(120) | Nullable | Product serial number |
| description | TEXT | NN | Product description |
| condition | VARCHAR(16) | NN, USED | Physical condition |
| status | VARCHAR(48) | NN, DRAFT | Product approval status |
| cooldown_until | TIMESTAMPTZ | Nullable | Cooldown expiration time |
| remaining_resubmissions | INT | NN, 3 | Remaining submission attempts |
| listed | BOOLEAN | NN, FALSE | Product listing indicator |
| remarks | TEXT | Nullable | Reason for unlisting |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Allowed values**

| Field | Values |
| --- | --- |
| condition | NEW, MINT, USED |
| status | DRAFT, PENDING, PENDING_THIRD_PARTY_VERIFICATION, AWAITING_SELLER_ACCEPTANCE, APPROVED, REJECTED, WITHDRAWN |

## **8. product_requests**

**Purpose:** Manages product verification requests, expert decisions and estimated product prices.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| product_request_id | BIGINT | PK, AI | Unique request ID |
| product_id | BIGINT | FK, Nullable | Associated product |
| expert_id | BIGINT | FK, Nullable | Assigned expert |
| verification_token | TEXT | UK, Nullable | Expert verification link |
| token_expires_at | TIMESTAMPTZ | Nullable | Verification link expiration |
| token_used_at | TIMESTAMPTZ | Nullable | Verification link usage time |
| estimated_min_price | NUMERIC(14,2) | Nullable | Minimum estimated valuation |
| estimated_max_price | NUMERIC(14,2) | Nullable | Maximum estimated valuation |
| expert_decision | VARCHAR(24) | NN, PENDING | Expert verification decision |
| remarks | TEXT | Nullable | Expert verification remarks |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Expert decisions:** PENDING, APPROVED, REJECTED, NOT_REQUIRED.

## **9. auctions**

**Purpose:** Stores auction configuration, pricing, bidding rules, scheduling and auction lifecycle.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| auction_id | BIGINT | PK, AI | Unique auction ID |
| product_request_id | BIGINT | FK, NN | Associated product verification request |
| auction_type | VARCHAR(32) | NN | Type of auction |
| base_price | NUMERIC(14,2) | NN | Starting bid price |
| minimum_bid_increment | NUMERIC(14,2) | NN, 0 | Minimum increase between bids |
| maximum_bid_limit | NUMERIC(14,2) | Nullable | Maximum permitted bid |
| start_time | TIMESTAMPTZ | NN | Auction starting time |
| end_time | TIMESTAMPTZ | NN | Auction ending time |
| proxy_bidding_enabled | BOOLEAN | NN, FALSE | Automatic bidding availability |
| buy_now_enabled | BOOLEAN | NN, FALSE | Direct purchase availability |
| buy_now_price | NUMERIC(14,2) | Nullable | Direct purchase price |
| anti_sniping_enabled | BOOLEAN | NN, FALSE | Automatic time extension availability |
| anti_sniping_seconds | INT | Nullable, 30 | Last-second bidding threshold |
| extending_seconds | INT | Nullable, 120 | Auction extension duration |
| security_deposit_percentage | NUMERIC(5,2) | NN, 10.00 | Required security deposit percentage |
| entry_fee | NUMERIC(14,2) | NN, 0 | Auction participation fee |
| price_reduction_enabled | BOOLEAN | NN, FALSE | Price reduction availability |
| price_reduction_percentage | NUMERIC(5,2) | Nullable | Price reduction percentage |
| payment_deadline_hours | INT | NN, 48 | Winner payment deadline |
| status | VARCHAR(24) | NN, DRAFT | Auction status |
| cancellation_reason | TEXT | Nullable | Reason for cancellation |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Allowed values**

| Field | Values |
| --- | --- |
| auction_type | Open-bid, First-price sealed, Second-price sealed, Buy Now |
| status | DRAFT, UPCOMING, LIVE, COMPLETED, CANCELLED |

**Business constraints**

| Rule | Description |
| --- | --- |
| end_time > start_time | Ending time must be after starting time |
| base_price > 0 | Starting price must be positive |
| reserve_price ≥ base_price | Reserve cannot be lower than base price |
| Security deposit: 0–100 | Valid deposit percentage |
| Price reduction: 0–100 | Valid reduction percentage |
| Buy Now price ≥ reserve price | Required when Buy Now is enabled |

## **10. participants**

**Purpose:** Manages auction participation, security deposits, entry fees and individual proxy bidding settings.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| participant_id | BIGINT | PK, AI | Unique participant ID |
| user_id | BIGINT | FK, NN | Registered buyer |
| auction_id | BIGINT | FK, NN | Associated auction |
| deposit_amount | NUMERIC(14,2) | NN, 0 | Security deposit amount |
| entry_fee_amount | NUMERIC(14,2) | NN, 0 | Participation fee amount |
| payment_status | VARCHAR(24) | NN, PENDING | Security deposit status |
| max_proxy_bid_price | NUMERIC(14,2) | Nullable | Maximum automatic bid amount |
| proxy_bidding_enabled | BOOLEAN | NN, FALSE | Participant proxy bidding preference |
| status | VARCHAR(24) | NN, PENDING | Participation status |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |

**Allowed values**

| Field | Values |
| --- | --- |
| deposit_status | PENDING, HELD, PAID, ADJUSTED, REFUNDED, FORFEITED, N/A |
| status | PENDING, ACTIVE, WINNER, LOST, CANCELLED |

**Business constraints**

| Rule | Description |
| --- | --- |
| UNIQUE(user_id, auction_id) | Prevents duplicate participation |
| payment_amount ≥ 0 | payment cannot be negative |
| Proxy bid validation | Maximum proxy bid must be positive when enabled |

## **11. bids**

**Purpose:** Records manual and automatic bids placed by auction participants.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| bid_id | BIGINT | PK, AI | Unique bid ID |
| auction_id | BIGINT | FK, NN | Associated auction |
| participant_id | BIGINT | FK, NN | Participant placing the bid |
| bid_amount | NUMERIC(14,2) | NN, Greater than 0 | Offered bid amount |
| bid_type | VARCHAR(16) | NN, MANUAL | Method of bidding |
| bid_time | TIMESTAMPTZ | NN, NOW() | Bid placement time |

**Bid types:** MANUAL, PROXY.

## **12. results**

**Purpose:** Stores final auction outcomes, winning participants, sale prices and payment deadlines.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| result_id | BIGINT | PK, AI | Unique result ID |
| auction_id | BIGINT | FK, NN, UK | Associated auction |
| participant_id | BIGINT | FK, Nullable | Winning participant |
| bid_id | BIGINT | FK, Nullable | Winning bid |
| sale_price | NUMERIC(14,2) | Nullable | Final product sale price |
| payment_deadline | TIMESTAMPTZ | Nullable | Final payment deadline |
| payment_status | VARCHAR(24) | NN, PENDING | Winner payment status |
| sale_method | VARCHAR(24) | Nullable | Product purchase method |
| result_status | VARCHAR(24) | NN | Final auction outcome |
| created_at | TIMESTAMPTZ | NN, NOW() | Result creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |

**Allowed values**

| Field | Values |
| --- | --- |
| payment_status | PENDING, PAID, DEFAULTED, N/A |
| sale_method | BID, BUY_NOW |
| result_status | SOLD, UNSOLD |

## **13. orders**

**Purpose:** Manages purchased product delivery, platform commission and seller settlement.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| order_id | BIGINT | PK, AI | Unique order ID |
| result_id | BIGINT | FK, NN, UK | Associated auction result |
| address_id | BIGINT | FK, NN | Buyer delivery address |
| order_amount | NUMERIC(14,2) | NN | Total order amount |
| commission_amount | NUMERIC(14,2) | NN | Platform commission amount |
| net_seller_payout | NUMERIC(14,2) | NN | Final amount payable to seller |
| courier_name | VARCHAR(120) | Nullable | Courier service name |
| tracking_number | VARCHAR(80) | Nullable | Shipment tracking number |
| dispatch_date | TIMESTAMPTZ | Nullable | Product dispatch time |
| delivery_date | TIMESTAMPTZ | Nullable | Product delivery time |
| settlement_status | VARCHAR(32) | NN, PENDING | Seller settlement status |
| order_status | VARCHAR(32) | NN, PENDING_DISPATCH | Order delivery status |
| created_at | TIMESTAMPTZ | NN, NOW() | Order creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |

**Allowed values**

| Field | Values |
| --- | --- |
| settlement_status | PENDING, SETTLED, REFUNDED_TO_BUYER |
| order_status | PENDING_DISPATCH, DISPATCHED, DELIVERED, CANCELLED |

## **14. transactions**

**Purpose:** Maintains financial records for payments, deposits, commissions, refunds and seller settlements.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| transaction_id | BIGINT | PK, AI | Unique transaction ID |
| user_id | BIGINT | FK, NN | Associated user |
| auction_id | BIGINT | FK, Nullable | Associated auction |
| order_id | BIGINT | FK, Nullable | Associated order |
| parent_transaction_id | BIGINT | FK, Nullable | Original related transaction |
| transaction_type | VARCHAR(32) | NN | Financial transaction type |
| amount | NUMERIC(14,2) | NN, Greater than 0 | Transaction amount |
| payment_method | VARCHAR(32) | Nullable | Payment method |
| status | VARCHAR(24) | NN, PENDING | Transaction status |
| completed_at | TIMESTAMPTZ | Nullable | Transaction completion time |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |

**Transaction types**

| Type | Description |
| --- | --- |
| SECURITY_DEPOSIT | Refundable auction security deposit |
| ENTRY_FEE | Auction participation fee |
| FINAL_PAYMENT | Winning buyer's remaining payment |
| COMMISSION | Platform service commission |
| SETTLEMENT | Payment transferred to seller |
| REFUND | Money returned to user |
| FORFEITURE | Security deposit retained under platform rules |

**Transaction statuses:** SUCCESS, PENDING, FAILED.

## **15. disputes**

**Purpose:** Manages complaints raised against auctions, orders or financial transactions and records their resolution.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| dispute_id | BIGINT | PK, AI | Unique dispute ID |
| order_id | BIGINT | FK, Nullable | Disputed order |
| auction_id | BIGINT | FK, Nullable | Disputed auction |
| transaction_id | BIGINT | FK, Nullable | Disputed transaction |
| user_raised_by | BIGINT | FK, NN | User raising the dispute |
| user_respondent_id | BIGINT | FK, Nullable | User against whom dispute is raised |
| subject | VARCHAR(48) | NN | Dispute subject or category |
| description | TEXT | NN | Detailed complaint |
| status | VARCHAR(32) | NN, OPEN | Current dispute status |
| resolved_by | BIGINT | FK, Nullable | User responsible for resolution |
| resolved_at | TIMESTAMPTZ | Nullable | Resolution time |
| created_at | TIMESTAMPTZ | NN, NOW() | Dispute creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Dispute statuses**

| Status | Description |
| --- | --- |
| OPEN | Dispute submitted |
| IN_REVIEW | Dispute under investigation |
| EVIDENCE_REQUIRED | Additional evidence requested |
| RESOLVED | Dispute successfully resolved |
| REJECTED | Dispute rejected |
| APPEALED | Resolution challenged |

## **16. dispute_messages**

**Purpose:** Maintains communication history between users and administrators during dispute resolution.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| dispute_message_id | BIGINT | PK, AI | Unique message ID |
| dispute_id | BIGINT | FK, NN | Associated dispute |
| user_sender_id | BIGINT | FK, NN | Message sender |
| message | TEXT | NN | Message content |
| created_at | TIMESTAMPTZ | NN, NOW() | Message submission time |

## **17. watchlists**

**Purpose:** Allows users to save auctions and receive reminders for auctions they are interested in.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| watchlist_id | BIGINT | PK, AI | Unique watchlist ID |
| user_id | BIGINT | FK, NN | Watchlist owner |
| auction_id | BIGINT | FK, NN | Saved auction |
| reminder_enabled | BOOLEAN | NN, TRUE | Auction reminder preference |
| created_at | TIMESTAMPTZ | NN, NOW() | Creation time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

## **18. notifications**

**Purpose:** Stores notifications related to auction activities, payments, verification, orders and disputes.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| notification_id | BIGINT | PK, AI | Unique notification ID |
| user_id | BIGINT | FK, NN | Notification recipient |
| title | VARCHAR(200) | NN | Notification title |
| message | TEXT | NN | Notification content |
| created_at | TIMESTAMPTZ | NN, NOW() | Notification creation time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

## **19. documents**

**Purpose:** Centralized storage of document links, including KYC documents, product certificates, images, invoices and dispute evidence.

| Column Name | Data Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| document_id | BIGINT | PK, AI | Unique document ID |
| user_id | BIGINT | FK, Nullable | User uploading document |
| expert_id | BIGINT | FK, Nullable | Expert uploading document |
| entity_id | BIGINT | NN | Associated entity ID |
| entity_name | VARCHAR(32) | NN | Associated entity type |
| document_type | VARCHAR(48) | Nullable | Type of uploaded document |
| document_link | VARCHAR(2048) | Nullable | Document storage URL |
| created_at | TIMESTAMPTZ | NN, NOW() | Upload time |
| updated_at | TIMESTAMPTZ | NN, NOW() | Last modification time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

**Intended document entity types** (the original CHECK constraint contains syntax errors):

| Entity Name | Purpose |
| --- | --- |
| USER | User-related documents |
| KYC | Identity and bank verification documents |
| PRODUCT | Product photos, videos and certificates |
| PRODUCT_REQUEST | Expert verification reports |
| ORDER | Delivery and shipment documents |
| TRANSACTION | Payment-related documents |
| INVOICE | Invoice documents |
| DISPUTE | Evidence and counter-evidence |

**Business constraint:** A document must be associated with either a user or an expert, but not both.