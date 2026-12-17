### Definition

Users can create auctions for products, allow other users to participate and place bids, and track the highest bidders in real time. The auction ends at a predefined time, and the user with the highest valid bid wins the auction.

# **1. Introduction**

- **Project Name:** MyLegacy
- **Prepared by:** Bhargav Chalodiya
- **Version:** 1.0.0
- **Date:**

# **2.** Flow **Charts**

### **Authentication and KYC Flow**

```mermaid
flowchart TD
 A[Register / Login] --> B[Buyer or Seller]
 B --> C{KYC Status}
 C -->|Not Submitted| D[Submit KYC]
 D --> E[Admin Verification]
 C -->|Pending| E
 E --> F{Approved?}
 F -->|No| G[Reject with Reason]
 G --> D
 C -->|Rejected| D
 F -->|Yes| H[Access Buying / Selling]
 C -->|Approved| H
```

### **Product submission and verification**

```mermaid
flowchart TD
 A[Seller Dashboard] --> B[Add Product]
 B --> C[Enter Title, Description, Photos, Videos and Documents]
 C --> D[Select Available Expert]
 D --> E[Generate Secure Verification Token]
 E --> F[Send Verification Link to Expert via Email]
 F --> G[Expert Verifies Product]
 G --> H{Expert Decision}
 H -->|Rejected| I[Reject Product with Reason]
 I --> J[Seller Corrects Product Details]
 J --> D
 H -->|Approved| K[Provide Estimated Price and Verification Report]
 K --> L[Product Approved]
 L --> M[Seller Configures Auction]
 M --> N[Publish Auction]
 N --> O[Upcoming Auction]
 O --> P[Live Auction]
 P --> Q[Auction Result]
```

### **Auction participation**

```mermaid
flowchart TD
 A[Browse Auctions] --> B[Select Auction]
 B --> C{Login and KYC Approved?}
 C -->|No| D[Complete Authentication / KYC]
 D --> C
 C -->|Yes| E[Accept Auction Terms]
 E --> F[Pay Entry Fee + Security Deposit]
 F --> G{Payment Successful?}
 G -->|No| F
 G -->|Yes| H[Participation Confirmed]
 H --> I[Receive Reminders]
 I --> J[Join Live Auction]
```

### **Live bidding flow**

```mermaid
flowchart TD
 A[Auction Starts] --> B[Buyer Places Bid]
 B --> E[Save Bid]
 E --> F[Update Highest Bid]
 F --> G[Process Proxy Bids]
 G --> H{Anti-sniping Applicable?}
 H -->|Yes| I[Extend by 2 Minutes]
 H -->|No| J[Continue Auction]
 I --> J
 J --> K{End Time Reached?}
 K -->|No| B
 K -->|Yes| L[Declare Result]
```

### **Order, delivery and seller settlement**

```mermaid
flowchart TD
 A[Auction Winner Declared] --> B[Create Order]
 B --> C[Adjust Security Deposit]
 C --> D[Buyer Pays Remaining Amount]
 D --> E{Payment Successful?}
 E -->|No| F[Retry Before Deadline]
 F --> D
 E -->|Yes| G[Notify Seller]
 G --> H[Seller Ships Product]
 H --> I[Submit Shipment and Tracking Details]
 I --> J[Validate Shipment]
 J --> K[Deduct Platform Commission]
 K --> L[Initiate Seller Settlement]
 L --> M[Product in Transit]
 M --> N[Product Delivered]
 N --> O{Buyer Has Complaint?}
 O -->|No| P[Order Completed]
 O -->|Yes| Q[Raise Dispute]
 Q --> R[Dispute Resolution]
```

### **Dispute management flow**

```mermaid
flowchart TD
 A[Buyer / Seller Raises Dispute] --> B[Submit Reason and Evidence]
 B --> C[Notify Respondent]
 C --> D[Respondent Submits Counter Evidence]
 D --> E[Discussion and Proposed Resolution]
 E --> F{Raiser Accepts?}
 F -->|Yes| G[Resolve Dispute]
 F -->|No| H[Continue Discussion]
 H --> E
 H --> I[Escalate to Admin]
 I --> J[Admin Reviews Evidence]
 J --> K[Final Decision]
```

# **3. Role-wise Functional Requirements**

## **1. User**

### **1.1 Public User (Without Login)**

- Browse, search and filter auctions by category, price, location, condition and auction type.
- View upcoming, live and completed auctions.
- View past sale prices, product certificates and estimated prices.
- Register or log in to buy or sell products.

### **1.2 Registered User**

- Manage personal profile, addresses and bank details.
- Submit KYC documents and track verification status.
- View rejection reasons and resubmit documents within allowed limits.
- Access buying and selling activities after KYC approval.
- View notifications and transaction history.

### **1.3 Buying Activities**

- Register for auctions by accepting terms and paying applicable deposits and entry fees.
- Add auctions to the watchlist and receive auction reminders.
- Participate in bidding according to the auction format.
- Configure proxy bidding and maximum bid amounts.
- Purchase products using Buy Now, if available.
- View bidding history and auction results.
- Receive eligible security deposit refunds.
- Complete remaining payment within the payment deadline.
- Track product delivery and confirm receipt.
- View invoices, payments and refunds.
- Raise disputes and submit supporting evidence.

### **1.4 Selling Activities**

- Submit products with descriptions, photographs, videos, ownership proof and certificates.
- Select an available expert when third-party verification is required.
- Track verification status, rejection reasons and resubmit requests.
- View and accept the estimated product price range.
- Create and publish auctions after final product approval.
- Configure auction parameters:
    - Auction type, base price and reserve price.
    - Start time and end time.
    - Minimum bid increment and maximum bid limit.
    - Entry fee and security deposit.
    - Proxy bidding, anti-sniping and Buy Now.
    - Automatic price reduction and payment deadline.
- Monitor auction participation, bidding and results.
- Cancel eligible auctions before their start time.
- Reauction unsold products after the cooldown period.
- Dispatch products after payment confirmation.
- Track delivery, commission deductions and seller settlements.
- View sales and revenue reports.

## **2. Admin**

### **2.1 User and KYC Management**

- Manage registered users and verify KYC documents.
- Approve or reject KYC requests with reasons.
- Manage resubmission limits.
- Block, suspend or reactivate user accounts.

### **2.2 Category and Expert Management**

- Create, update and manage product categories.
- Configure category-wise commission and third-party verification requirements.
- Manage expert information and availability.
- Generate and email secure, temporary verification links.
- Review expert verification reports and decisions.

### **2.3 Product Management**

- Review product details and submitted documents.
- Verify product authenticity, ownership and condition.
- Manage third-party verification requests.
- Review or provide estimated product price ranges.
- Approve or reject products after seller valuation acceptance.
- Manage resubmission limits and product unlisting.

### **2.4 Auction Management**

- Monitor auctions, participants and bidding activities.
- Ensure auctions follow platform rules.
- Detect fraudulent and suspicious bidding.
- Cancel auctions that violate platform policies.
- Monitor auction results and handle exceptional cases.

### **2.5 Payment and Refund Management**

- Monitor security deposits, entry fees and final payments.
- Manage deposit adjustments, refunds and forfeitures.
- Monitor payment deadlines and payment defaults.
- Manage transactions and invoices.

### **2.6 Delivery and Seller Settlement**

- Monitor product dispatch and delivery.
- Calculate platform commission and seller payout.
- Process seller settlements after delivery and dispute checks.

### **2.7 Dispute Management**

- Manage disputes related to auctions, orders and transactions.
- Review evidence and counter-evidence.
- Communicate with involved users.
- Process applicable refunds or settlements.

### **2.8 Platform Settings and Reports**

- Configure default commission and resubmission limits.
- Configure auction duration and registration requirements.
- Configure minimum participants and reauction cooldown.
- Manage platform terms and policies.
- Generate user, product, auction, sales and financial reports.

## **3. Third-Party Expert**

- Access assigned verification requests through secure, temporary links.
- Review product information and supporting documents.
- Verify product authenticity and condition.
- Provide estimated minimum and maximum market prices.
- Submit verification decisions, remarks and reports.
- Approve or reject product verification requests.

# 4. Screens

## **1. Public Screens**

| No. | Screen | Fields / Information | Buttons / Navigation |
| --- | --- | --- | --- |
| S1 | Home & Browse | Search (Text), filters (Dropdown), price (Number), auctions (List) | Details → S2, Login → S4, Sell → S17 |
| S2 | Auction Details | Photos, videos, description, certificates, price, timing, condition report (View) | Join → S9, Watchlist, Live → S10, Buy Now → S13 |
| S3 | Past Sale Prices | Sold products (List), category (Dropdown), date range (Date) | Filter, Details → S2 |
| S4 | Login / Signup | Name, email, mobile (Text), password (Password) | Login → S5, Signup → S7 |

## **2. User Account & KYC**

| No. | Screen | Fields / Information | Buttons / Navigation |
| --- | --- | --- | --- |
| S5 | MyLegacy Dashboard | Bids, auctions, orders, payments (View) | Profile → S6, My Bids → S11, Requests → S18, Auctions → S19, Orders → S14 |
| S6 | Manage Profile | Name, mobile, address, photo (Upload), KYC status (View) | Edit, Save, KYC → S7 |
| S7 | KYC Management | Personal details (Text), DOB (Date), bank details (Text), documents (Upload), status and remarks (View) | Submit, Resubmit |
| S8 | Notifications | Messages, date, time, status (List) | Mark as Read |

## **3. Buying Screens**

| No. | Screen | Fields / Information | Buttons / Navigation |
| --- | --- | --- | --- |
| S9 | Auction Participation | Deposit, entry fee, terms (View), accept terms (Checkbox), payment method (Dropdown) | Pay & Join → S11, Cancel |
| S10 | Live Auction & Result | Highest bid, timer, result (View), bid history (List), bid amount, proxy limit (Number) | Place Bid, Proxy Bid, Buy Now → S13, Pay Remaining → S13 |
| S11 | My Bids | Active, won, lost (List) | Filter, Details → S10 |
| S12 | Watchlist | Saved auctions (List) | Remove, Set Reminder, Details → S2 |
| S13 | Payment | Total amount, deposit adjustment, remaining amount (View), payment method (Dropdown) | Pay Now, Retry, View Order → S14 |
| S14 | Orders & Delivery | Orders (List), tracking and delivery status (View) | Track, Confirm Delivery, Dispute → S16 |
| S15 | Transactions & Invoices | Payments, refunds, invoices (List) | Filter, View, Download |
| S16 | Dispute | Order, reason (Dropdown), description (Text), evidence (Upload), status (View) | Submit, View Dispute |

## **4. Selling Screens**

| No. | Screen | Fields / Information | Buttons / Navigation |
| --- | --- | --- | --- |
| S17 | Product & Auction Request | Product details (Text), category, condition, auction type (Dropdown), documents (Upload), prices, fees, deposit, bid limit (Number), start/end (Date/Time), auction features (Checkbox) | Next, Back, Save Draft, Submit → S18 |
| S18 | Product Requests | Requests (List), estimated price, status, admin remarks, remaining attempts (View), corrections (Editable) | Accept Valuation, Request Review, Resubmit, Withdraw, Appeal, Manage → S19 |
| S19 | My Auction Management | Auctions (List), participants, bids, results (View), permitted auction settings (Editable) | Publish → S2, Edit, Cancel, Reschedule, Live → S10, Sales → S20 |
| S20 | Sales & Delivery | Sold products (List), buyer address, payment status (View), courier, tracking ID (Text), shipping proof (Upload) | Dispatch, Update Tracking, Settlement → S21 |
| S21 | Seller Settlement | Sale amount, commission, net payout, status (View), settlements (List) | View, Download Statement, Dispute → S16 |
| S22 | Seller Reports | Sold/unsold products, revenue, earnings (View), date range (Date) | Filter, Download Report |

## **5. Admin Screens**

| No. | Screen | Fields / Information | Buttons / Navigation |
| --- | --- | --- | --- |
| S23 | Admin Dashboard | Users, KYC, products, auctions, revenue, disputes (View) | Users → S24, KYC → S25, Products → S26, Auctions → S28 |
| S24 | User Management | Users (List), search (Text), status (Dropdown) | View, Block, Suspend, Activate |
| S25 | KYC Verification | Requests (List), documents (View), remarks (Text) | Approve, Reject, Request Correction |
| S26 | Product Verification | Requests (List), documents and auction details (View), estimated price range (Number), remarks, condition report (Text) | Approve → S27, Reject, Request Correction, Review Appeal |
| S27 | Product Catalog | Products (List), description, condition report (Editable), photos/videos (Upload) | View, Edit, Save, Unlist |
| S28 | Live Auction Monitoring | Auctions, bids, participants, suspicious activity (List) | Monitor, Flag, Suspend, Cancel |
| S29 | Auction Results | Completed auctions (List), winner, seller, winning price (View) | View Result, Flag Result, Payment → S30 |
| S30 | Payments & Refunds | Payments, deposits, refunds, forfeitures (List) | View, Filter, Retry Refund, Review Default |
| S31 | Order & Delivery | Orders, tracking, delivery status (List) | View Order, Review Issue, Dispute → S32 |
| S32 | Dispute Management | Disputes (List), evidence (View), resolution (Text) | Resolve, Reject, Request Evidence, Hold/Release Settlement |
| S33 | Reports & Analytics | Sales, revenue, settlements, payout exceptions (List/Chart) | Filter, Retry Payout, Download Report |
| S34 | Platform Settings | Commission, resubmission limit, deadlines (Number), policies (Text), categories (List), features (Checkbox) | Add, Edit, Delete, Save |

# 5. ER diagram

ER-daigram.jpg

# 6. Database Schema

Untitled (4).svg.svg)

# 7. Tables

### 1. Table names

| No. | Table Name | Purpose |
| --- | --- | --- |
| 1 | platform_settings | Global platform rules and configuration |
| 2 | users | User accounts and authentication |
| 3 | experts | Third-party verification experts |
| 4 | addresses | User addresses |
| 5 | kycs | KYC and bank account information |
| 6 | categories | Product categories and commission rules |
| 7 | products | Product information and approval status |
| 8 | product_requests | Product verification and valuation |
| 9 | auctions | Auction configuration and lifecycle |
| 10 | participants | Auction registration and deposits |
| 11 | bids | Bidding history |
| 12 | results | Auction results and winning participants |
| 13 | orders | Delivery and seller settlement |
| 14 | transactions | Payments, refunds and settlements |
| 15 | invoices | Financial invoices |
| 16 | disputes | Dispute management and resolution |
| 17 | dispute_messages | Dispute communication history |
| 18 | watchlists | Saved auctions and reminders |
| 19 | notifications | User notifications |
| 20 | documents | Document links and ownership |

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

# 8. API Endpoints

Base Url: /api/v1.

## **1. Authentication APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | PUBLIC | Register user |
| POST | `/auth/login` | PUBLIC | User/Admin login |
| POST | `/auth/refresh` | Refresh token | Refresh access token |
| POST | `/auth/logout` | Authenticated | Logout |
| POST | `/auth/verify-email` | Verification token | Verify email |

## **2. User APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/users/me` | USER / ADMIN | Get own profile |
| PATCH | `/users/me` | USER / ADMIN | Update profile |
| GET | `/users/me/dashboard` | USER | User dashboard |
| GET | `/users/me/bank-details` | USER | View own masked bank details |
| PUT | `/users/me/bank-details` | USER | Update bank details |

## **3. Address APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/addresses` | USER | Get own addresses |
| POST | `/addresses` | USER | Add address |
| PATCH | `/addresses/:id` | OWNER | Update address |
| DELETE | `/addresses/:id` | OWNER | Delete address |

## **4. KYC APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/kyc` | USER | Submit KYC |
| GET | `/kyc/me` | USER | Get KYC status |
| PATCH | `/kyc/:id` | OWNER | Correct and resubmit rejected KYC |
| GET | `/admin/kyc` | ADMIN | View all KYC requests |
| GET | `/admin/kyc/:id` | ADMIN | View KYC details |
| PATCH | `/admin/kyc/:id/review` | ADMIN | Approve or reject KYC |

## **5. Category APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/categories` | PUBLIC | Get all active categories |
| POST | `/admin/categories` | ADMIN | Add category |
| PATCH | `/admin/categories/:id` | ADMIN | Update category |
| DELETE | `/admin/categories/:id` | ADMIN | Soft delete category |

## **6. Expert APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/experts` | VERIFIED USER | Get available experts |
| GET | `/admin/experts` | ADMIN | View all experts |
| POST | `/admin/experts` | ADMIN | Add expert |
| PATCH | `/admin/experts/:id` | ADMIN | Update expert |
| DELETE | `/admin/experts/:id` | ADMIN | Deactivate expert |

## **7. Product APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/products` | VERIFIED USER | Add product |
| GET | `/products/me` | USER | Get own products |
| GET | `/products/:id` | OWNER / ADMIN | View private product details |
| PATCH | `/products/:id` | OWNER + KYC | Update product |
| DELETE | `/products/:id` | OWNER + KYC | Soft delete product |
| GET | `/admin/products` | ADMIN | Monitor all products |
| PATCH | `/admin/products/:id/unlist` | ADMIN | Unlist suspicious product |

Public product details are available through the auction details API. Unpublished products remain private.

## **8. Product Verification APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/products/:id/verification-requests` | OWNER + KYC | Select expert and request verification |
| GET | `/products/:id/verification-requests` | OWNER / ADMIN | View verification history |
| GET | `/verification-requests/:id` | OWNER / ADMIN | View verification report |
| POST | `/verification/access` | EXPERT TOKEN | Validate token and access product |
| POST | `/verification/submit` | EXPERT TOKEN | Approve/reject with remarks and estimated price |
| GET | `/admin/verification-requests` | ADMIN | Monitor verification requests |

## **9. Auction APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/auctions` | PUBLIC | Browse, search and filter auctions |
| GET | `/auctions/past-sales` | PUBLIC | View past sale prices |
| GET | `/auctions/me` | USER | Get own created auctions |
| GET | `/auctions/:id` | PUBLIC* | View auction details |
| POST | `/auctions` | VERIFIED USER | Create auction for own approved product |
| PATCH | `/auctions/:id` | OWNER + KYC | Update unpublished auction |
| POST | `/auctions/:id/publish` | OWNER + KYC | Publish auction |
| POST | `/auctions/:id/cancel` | OWNER + KYC | Cancel upcoming auction |
| POST | `/auctions/:id/reauction` | OWNER + KYC | Create another auction |
| GET | `/auctions/:id/result` | PUBLIC* | View public auction result |
| GET | `/admin/auctions` | ADMIN | Monitor auctions |
| PATCH | `/admin/auctions/:id/unlist` | ADMIN | Unlist auction |

## **10. Auction Participation APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auctions/:id/join` | VERIFIED USER | Accept terms and initiate participation payment |
| GET | `/participations/me` | USER | View joined auctions |
| GET | `/participations/:id` | OWNER / ADMIN | View participation details |
| GET | `/auctions/:id/participants` | Auction owner / ADMIN | View participants with privacy restrictions |
| PATCH | `/participations/:id/proxy-bid` | PARTICIPANT | Configure automatic bidding |

Participation is confirmed only after successful payment verification.

## **11. Bidding APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auctions/:id/bids` | PARTICIPANT + KYC | Place bid |
| GET | `/auctions/:id/bids` | PARTICIPANT / Auction owner / ADMIN | View permitted bid history |
| GET | `/auctions/:id/highest-bid` | PUBLIC* | Get current highest bid |
| GET | `/bids/me` | USER | Get own bidding history |
| POST | `/auctions/:id/buy-now` | PARTICIPANT + KYC | Purchase at Buy Now price |

*Highest bid is public only where auction rules permit.*

Bid validation must check auction status, participation payment, minimum bid increment, seller identity, bidding limit and auction end time.

## **12. Payment and Refund APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/payments` | VERIFIED USER | Initiate authorized payment |
| GET | `/payments/me` | USER | View own payment history |
| GET | `/payments/:id` | OWNER / ADMIN | View payment details |
| GET | `/payments/:id/invoice` | OWNER / ADMIN | Get payment invoice |
| POST | `/webhooks/payments` | WEBHOOK | Receive payment gateway updates |
| GET | `/refunds/me` | USER | View own refunds |
| GET | `/refunds/:id` | OWNER / ADMIN | Track refund |
| GET | `/admin/payments` | ADMIN | Monitor payments |
| GET | `/admin/refunds` | ADMIN | Monitor refunds |

## **13. Order APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/orders/me?type=purchase` | USER | View purchased orders |
| GET | `/orders/me?type=sale` | USER | View sold orders |
| GET | `/orders/:id` | Order buyer / Seller / ADMIN | View order details |
| POST | `/orders/:id/pay` | Order buyer | Initiate remaining payment |
| PATCH | `/orders/:id/delivery-address` | Order buyer | Update address before shipment |
| POST | `/orders/:id/confirm-delivery` | Order buyer | Confirm product received |
| GET | `/admin/orders` | ADMIN | Monitor all orders |

Order creation is an automated system operation. Users cannot directly create orders.

## **14. Shipment and Delivery APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/orders/:id/shipment` | Order seller | Submit shipment details |
| GET | `/orders/:id/shipment` | Order buyer / Seller / ADMIN | Get shipment details |
| PATCH | `/orders/:id/shipment` | Order seller | Correct permitted shipment details |
| GET | `/orders/:id/tracking` | Order buyer / Seller / ADMIN | Track shipment |
| POST | `/webhooks/shipments` | WEBHOOK | Receive courier verification and tracking updates |
| GET | `/admin/shipments` | ADMIN | Monitor shipments |

## **15. Seller Settlement APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/settlements/me` | USER | View own seller settlements |
| GET | `/settlements/:id` | OWNER / ADMIN | View settlement details |
| POST | `/webhooks/settlements` | WEBHOOK | Receive payout status |
| GET | `/admin/settlements` | ADMIN | Monitor settlements |

## **16. Dispute APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/disputes` | Related USER | Raise dispute |
| GET | `/disputes/me` | USER | View own disputes |
| GET | `/disputes/:id` | Dispute parties / ADMIN | View dispute |
| POST | `/disputes/:id/evidence` | Dispute parties | Submit evidence or counter-evidence |
| POST | `/disputes/:id/messages` | Dispute parties | Communicate |
| GET | `/disputes/:id/messages` | Dispute parties / ADMIN | View conversation |
| POST | `/disputes/:id/proposals` | Dispute parties | Propose resolution |
| POST | `/disputes/:id/resolve` | Dispute raiser only | Voluntarily resolve dispute |
| GET | `/admin/disputes` | ADMIN | Monitor disputes |
| POST | `/admin/disputes/:id/intervene` | ADMIN | Exceptional intervention |

Admin cannot use the normal resolve endpoint. Exceptional intervention must follow a separate platform policy and be recorded in the audit log.

## **17. Document APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/documents` | USER / ADMIN | Upload document |
| GET | `/documents/:id` | Authorized accessor | Access document |
| DELETE | `/documents/:id` | OWNER / ADMIN | Delete eligible document |

Document types can include KYC documents, product photos, videos, certificates, invoices, verification reports, shipment proofs and dispute evidence.

Private documents should use temporary signed URLs instead of publicly accessible storage links.

## **18. Notification APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications` | Authenticated | Get own notifications |
| GET | `/notifications/unread-count` | Authenticated | Get unread count |
| PATCH | `/notifications/:id/read` | OWNER | Mark as read |
| PATCH | `/notifications/read-all` | Authenticated | Mark all as read |

## **19. Admin Management APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/dashboard` | ADMIN | Platform statistics |
| GET | `/admin/users` | ADMIN | View all users |
| GET | `/admin/users/:id` | ADMIN | View user details |
| PATCH | `/admin/users/:id/status` | ADMIN | Suspend or activate user |
| GET | `/admin/settings` | ADMIN | View platform settings |
| PATCH | `/admin/settings` | ADMIN | Update platform rules |
| GET | `/admin/commission` | ADMIN | View commission configuration |
| PATCH | `/admin/commission` | ADMIN | Update commission |
| GET | `/admin/reports` | ADMIN | View platform reports |
| GET | `/admin/audit-logs` | ADMIN | View audit logs |