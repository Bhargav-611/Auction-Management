# **API Endpoints**

All endpoints below are relative to /api/v1.

## **1 Authentication APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | PUBLIC | Register user |
| POST | `/auth/login` | PUBLIC | User/Admin login |
| POST | `/auth/refresh` | Refresh token | Refresh access token |
| POST | `/auth/logout` | Authenticated | Logout |

## **2 User APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/users/me` | USER / ADMIN | Get own profile |
| PATCH | `/users/me` | USER / ADMIN | Update profile |
| GET | `/users/me/dashboard` | USER | User dashboard |
| GET | `/users/me/bank-details` | USER | View own masked bank details |
| PUT | `/users/me/bank-details` | USER | Update bank details |

## **3 Address APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/addresses` | USER | Get own addresses |
| POST | `/addresses` | USER | Add address |
| PATCH | `/addresses/:id` | OWNER | Update address |
| DELETE | `/addresses/:id` | OWNER | Delete address |

## **4 KYC APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/kyc` | USER | Submit KYC |
| GET | `/kyc/me` | USER | Get KYC status |
| PATCH | `/kyc/:id` | OWNER | Correct and resubmit rejected KYC |
| GET | `/admin/kyc` | ADMIN | View all KYC requests |
| GET | `/admin/kyc/:id` | ADMIN | View KYC details |
| PATCH | `/admin/kyc/:id/review` | ADMIN | Approve or reject KYC |

## **5 Category APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/categories` | PUBLIC | Get all active categories |
| POST | `/admin/categories` | ADMIN | Add category |
| PATCH | `/admin/categories/:id` | ADMIN | Update category |
| DELETE | `/admin/categories/:id` | ADMIN | Soft delete category |

## **6 Expert APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/experts` | VERIFIED USER | Get available experts |
| GET | `/admin/experts` | ADMIN | View all experts |
| POST | `/admin/experts` | ADMIN | Add expert |
| PATCH | `/admin/experts/:id` | ADMIN | Update expert |
| DELETE | `/admin/experts/:id` | ADMIN | Deactivate expert |

## **7 Product APIs**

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

## **8 Product Verification APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/products/:id/verification-requests` | OWNER + KYC | Select expert and request verification |
| GET | `/products/:id/verification-requests` | OWNER / ADMIN | View verification history |
| GET | `/verification-requests/:id` | OWNER / ADMIN | View verification report |
| POST | `/verification/access` | EXPERT TOKEN | Validate token and access product |
| POST | `/verification/submit` | EXPERT TOKEN | Approve/reject with remarks and estimated price |
| GET | `/admin/verification-requests` | ADMIN | Monitor verification requests |

## **9 Auction APIs**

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

## **10 Auction Participation APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auctions/:id/join` | VERIFIED USER | Accept terms and initiate participation payment |
| GET | `/participations/me` | USER | View joined auctions |
| GET | `/participations/:id` | OWNER / ADMIN | View participation details |
| GET | `/auctions/:id/participants` | Auction owner / ADMIN | View participants with privacy restrictions |
| PATCH | `/participations/:id/proxy-bid` | PARTICIPANT | Configure automatic bidding |

Participation is confirmed only after successful payment verification.

## **11 Bidding APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auctions/:id/bids` | PARTICIPANT + KYC | Place bid |
| GET | `/auctions/:id/bids` | PARTICIPANT / Auction owner / ADMIN | View permitted bid history |
| GET | `/auctions/:id/highest-bid` | PUBLIC* | Get current highest bid |
| GET | `/bids/me` | USER | Get own bidding history |
| POST | `/auctions/:id/buy-now` | PARTICIPANT + KYC | Purchase at Buy Now price |

*Highest bid is public only where auction rules permit.*

Bid validation must check auction status, participation payment, minimum bid increment, seller identity, bidding limit and auction end time.

## **12 Payment and Refund APIs**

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

## **13 Order APIs**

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

## **14 Shipment and Delivery APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/orders/:id/shipment` | Order seller | Submit shipment details |
| GET | `/orders/:id/shipment` | Order buyer / Seller / ADMIN | Get shipment details |
| PATCH | `/orders/:id/shipment` | Order seller | Correct permitted shipment details |
| GET | `/orders/:id/tracking` | Order buyer / Seller / ADMIN | Track shipment |
| POST | `/webhooks/shipments` | WEBHOOK | Receive courier verification and tracking updates |
| GET | `/admin/shipments` | ADMIN | Monitor shipments |

## **15 Seller Settlement APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/settlements/me` | USER | View own seller settlements |
| GET | `/settlements/:id` | OWNER / ADMIN | View settlement details |
| POST | `/webhooks/settlements` | WEBHOOK | Receive payout status |
| GET | `/admin/settlements` | ADMIN | Monitor settlements |

## **16 Dispute APIs**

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

## **17 Document APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/documents` | USER / ADMIN | Upload document |
| GET | `/documents/:id` | Authorized accessor | Access document |
| DELETE | `/documents/:id` | OWNER / ADMIN | Delete eligible document |

Document types can include KYC documents, product photos, videos, certificates, invoices, verification reports, shipment proofs and dispute evidence.

Private documents should use temporary signed URLs instead of publicly accessible storage links.

## **18 Notification APIs**

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications` | Authenticated | Get own notifications |
| GET | `/notifications/unread-count` | Authenticated | Get unread count |
| PATCH | `/notifications/:id/read` | OWNER | Mark as read |
| PATCH | `/notifications/read-all` | Authenticated | Mark all as read |

## **19 Admin Management APIs**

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

# **4. WebSocket Events**

Use Socket.IO for live bidding and real-time notifications.

## **Client to Server**

| Event | Access | Purpose |
| --- | --- | --- |
| `auction:join-room` | Authorized viewer | Subscribe to auction updates |
| `auction:leave-room` | Authorized viewer | Leave auction room |
| `notification:subscribe` | Authenticated | Subscribe to own notifications |

## **Server to Client**

| Event | Receiver | Purpose |
| --- | --- | --- |
| `auction:started` | Auction room | Auction started |
| `bid:placed` | Authorized auction room | New valid bid |
| `bid:outbid` | Affected participant | Buyer outbid |
| `auction:extended` | Auction room | Anti-sniping extension |
| `auction:ended` | Auction room | Auction completed |
| `auction:won` | Winning buyer | Winner notification |
| `auction:cancelled` | Auction room | Auction cancelled |
| `payment:updated` | Payment owner | Payment status |
| `order:updated` | Order parties | Order status |
| `settlement:updated` | Seller | Settlement status |
| `notification:new` | Target user | New notification |