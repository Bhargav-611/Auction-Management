## **1. Registration and KYC**

- User visits the auction platform and browses available auctions without login.
- User registers or logs in.
- User submits personal information and KYC documents.
- Admin verifies and approves or rejects KYC.
- After KYC approval, the user can perform buying or selling activities.

## **2. Seller Flow**

- Seller adds a product with title, description, category, photos, videos and supporting documents.
- Seller selects an available expert for product verification.
- System generates a secure verification token and sends the verification link to the expert via email.
- Expert verifies the product's authenticity, condition and estimated price.
- Expert approves or rejects the product with remarks.
- If rejected, the seller corrects the details and resubmits the product.
- If approved, the seller can configure the auction directly without admin approval.
- Seller sets the base price, entry fee, security deposit, start time, end time and bidding rules.
- Seller publishes the auction.
- Admin only monitors and manages the products and auctions.

## **3. Buyer Flow**

- Buyer browses, searches and filters available auctions.
- Buyer selects an auction and views product details, verification reports and auction rules.
- Buyer accepts the auction terms.
- Buyer pays the entry fee and security deposit through a combined payment.
- After successful payment, participation is confirmed.
- Buyer receives reminders one day before, one hour before and at the auction start time.
- Buyer joins the live auction and places bids.

## **4. Live Auction Flow**

- System automatically starts the auction at the scheduled time.
- New participants cannot join after the auction starts.
- Registered participants place bids in real time.
- System validates each bid and updates the highest bid.
- Proxy bidding automatically places bids within the buyer's maximum bidding limit, if enabled.
- If anti-sniping is enabled, a valid bid in the last 30 seconds extends the auction by two minutes.
- Buyer can use the Buy Now option if available.
- Seller cannot cancel the auction after it starts.
- System automatically closes the auction when the end time is reached.

## **5. Auction Result Flow**

- System identifies the highest valid bidder.
- If winner exists, the product remains unsold.
- Losing participants receive their security deposit refunds.
- System creates an order for the winning buyer.
- Winner's security deposit is adjusted against the final purchase price.
- Winner receives a notification to complete the remaining payment.

## **6. Order, Delivery and Seller Settlement Flow**

- Buyer pays the remaining purchase amount.
- After successful payment, the seller receives an order confirmation.
- Seller packs and ships the product.
- Seller provides courier and shipment tracking details.
- System validates the shipment.
- System deducts the platform commission and initiates seller settlement immediately after verified shipment.
- Buyer tracks and receives the product.
- If the buyer has no complaint, the order is completed.
- If there is any issue, the buyer can raise a dispute.

**Seller settlement does not depend on product delivery or buyer confirmation.**

## **7. Dispute Management Flow**

- Buyer or seller raises a dispute against an order, auction or transaction.
- Dispute raiser provides a description, evidence and requested resolution.
- Respondent receives a notification.
- Respondent submits counter-evidence and proposes a resolution.
- Both parties communicate and try to resolve the issue.
- Only the person who raised the dispute can voluntarily mark it as resolved.
- Admin monitors disputes and intervenes in exceptional cases or .

## **8. Admin Flow**

- Manage buyers and sellers.
- Verify KYC requests.
- Manage product categories.
- Add and manage third-party experts and their availability.
- Monitor and manage product verification reports.
- Monitor and manage auctions.
- Unlist suspicious products or auctions.
- Monitor payments, refunds and seller settlements.
- Monitor orders, deliveries and disputes.
- Manage platform commission, rules and policies.
- View reports and audit log.

Admin is not involved in routine product approval, auction publishing or seller settlement.

## **9. Automated System Flow**

- Generate expert verification tokens.
- Send emails and notifications.
- Start and end auctions automatically.
- Validate bids and process proxy bidding.
- Apply anti-sniping rules.
- Declare auction winners.
- Process security deposit refunds.
- Generate orders and payment records.
- Initiate seller settlement after verified shipment.
- Enforce the 24-hour reauction when a seller cancels an upcoming auction.
- Maintain transaction records and audit logs.