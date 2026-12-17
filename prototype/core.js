// Voltage Bids Core Engine — Unified Routing, Guards, Navigation Continuity, Layout Chrome & Auction Engine
(function (global) {
  const Store = global.VoltageBidsStore;
  let state = Store.loadState();

  const LEGACY_SCREEN_MAP = {
    S1: { screen: "browse" },
    S2: { screen: "auction-detail" },
    S3: { screen: "past-results" },
    S4: { screen: "auth" },
    S5: { screen: "dashboard" },
    S6: { screen: "profile-kyc", tabs: { profileKyc: "PERSONAL" } },
    S7: { screen: "profile-kyc", tabs: { profileKyc: "KYC" } },
    S8: { screen: "notifications" },
    S9: { screen: "participation" },
    S10: { screen: "live-auction" },
    S11: { screen: "my-bids" },
    S12: { screen: "watchlist" },
    S13: { screen: "checkout" },
    S14: { screen: "my-purchases" },
    S14D: { screen: "purchase-detail" },
    S15: { screen: "transactions" },
    S16: { screen: "disputes" },
    S17: { screen: "request-new" },
    S18: { screen: "product-requests" },
    S18D: { screen: "request-detail" },
    S19: { screen: "my-auctions" },
    S20: { screen: "sales-delivery" },
    S21: { screen: "earnings-reports", tabs: { earnings: "PENDING_SETTLEMENTS" } },
    S22: { screen: "earnings-reports", tabs: { earnings: "REPORTS" } },
    S23: { screen: "admin-dashboard" },
    S24: { screen: "admin-users", tabs: { adminUsers: "ALL" } },
    S25: { screen: "admin-users", tabs: { adminUsers: "PENDING_KYC" } },
    S25D: { screen: "admin-user-detail" },
    S26: { screen: "admin-verification" },
    S26D: { screen: "admin-verify-detail" },
    S27: { screen: "admin-catalog" },
    S28: { screen: "admin-auctions", tabs: { adminAuctions: "LIVE" } },
    S29: { screen: "admin-auctions", tabs: { adminAuctions: "COMPLETED" } },
    S30: { screen: "admin-finance" },
    S31: { screen: "admin-orders" },
    S32: { screen: "admin-disputes" },
    S33: { screen: "admin-reports" },
    S34: { screen: "admin-settings" }
  };

  const ROUTE_META = [
    // Public & Checkout
    { id: "home", legacy: "S1", group: "Public Storefront", title: "Home", role: "public", shell: "public" },
    { id: "browse", legacy: "S1", group: "Public Storefront", title: "Browse Auctions", role: "public", shell: "public" },
    { id: "past-results", legacy: "S3", group: "Public Storefront", title: "Past Sale Prices", role: "public", shell: "public" },
    { id: "auction-detail", legacy: "S2", group: "Public Storefront", title: "Auction Details", role: "public", shell: "public", isDetail: true },
    { id: "participation", legacy: "S9", group: "Buying Flow", title: "Auction Participation & Deposit", role: "checkout", shell: "public", isDetail: true },
    { id: "live-auction", legacy: "S10", group: "Buying Flow", title: "Live Bidding Room", role: "checkout", shell: "public", isDetail: true },
    { id: "checkout", legacy: "S13", group: "Buying Flow", title: "Winner Checkout & Payment", role: "checkout", shell: "public", isDetail: true },
    { id: "auth", legacy: "S4", group: "Public Storefront", title: "Login / Signup", role: "public", shell: "public" },
    { id: "expert-submit", legacy: "EXP", group: "Third-Party Portal", title: "Expert Inspection Submission", role: "expert", shell: "public", isDetail: true },

    // User Dashboard (4 sidebar groups + nested details)
    { id: "dashboard", legacy: "S5", group: "Overview", title: "Dashboard", role: "user", shell: "user" },
    { id: "my-bids", legacy: "S11", group: "Buying", title: "My Bids", role: "user", shell: "user" },
    { id: "watchlist", legacy: "S12", group: "Buying", title: "Watchlist", role: "user", shell: "user" },
    { id: "my-purchases", legacy: "S14", group: "Buying", title: "My Purchases", role: "user", shell: "user" },
    { id: "purchase-detail", legacy: "S14D", group: "Buying", title: "Order Details", role: "user", shell: "user", parent: "my-purchases", isDetail: true },
    { id: "product-requests", legacy: "S18", group: "Selling", title: "Product Requests", role: "user", shell: "user" },
    { id: "request-new", legacy: "S17", group: "Selling", title: "Create New Request", role: "user", shell: "user", parent: "product-requests", isDetail: true },
    { id: "request-detail", legacy: "S18D", group: "Selling", title: "Request Details", role: "user", shell: "user", parent: "product-requests", isDetail: true },
    { id: "my-auctions", legacy: "S19", group: "Selling", title: "My Auctions", role: "user", shell: "user" },
    { id: "seller-auction-detail", legacy: "S19", group: "Selling", title: "Auction Details (Seller)", role: "user", shell: "user", parent: "my-auctions", isDetail: true },
    { id: "sales-delivery", legacy: "S20", group: "Selling", title: "Sales & Delivery", role: "user", shell: "user" },
    { id: "sale-detail", legacy: "S20", group: "Selling", title: "Sale & Dispatch Details", role: "user", shell: "user", parent: "sales-delivery", isDetail: true },
    { id: "earnings-reports", legacy: "S21/S22", group: "Selling", title: "Earnings & Reports", role: "user", shell: "user" },
    { id: "transactions", legacy: "S15", group: "Account", title: "Transactions & Invoices", role: "user", shell: "user" },
    { id: "disputes", legacy: "S16", group: "Account", title: "Disputes", role: "user", shell: "user" },
    { id: "dispute-detail", legacy: "S16", group: "Account", title: "Dispute Details", role: "user", shell: "user", parent: "disputes", isDetail: true },
    { id: "profile-kyc", legacy: "S6/S7", group: "Account", title: "Profile & KYC", role: "user", shell: "user" },
    { id: "notifications", legacy: "S8", group: "Account", title: "Notifications", role: "user", shell: "user", isDetail: true },

    // Admin Console (5 sidebar groups + nested details)
    { id: "admin-dashboard", legacy: "S23", group: "Admin Overview", title: "Admin Dashboard", role: "admin", shell: "admin" },
    { id: "admin-users", legacy: "S24/S25", group: "Admin Verification", title: "Users & KYC", role: "admin", shell: "admin" },
    { id: "admin-user-detail", legacy: "S25D", group: "Admin Verification", title: "User & KYC Details", role: "admin", shell: "admin", parent: "admin-users", isDetail: true },
    { id: "admin-verification", legacy: "S26", group: "Admin Verification", title: "Product Verification", role: "admin", shell: "admin" },
    { id: "admin-verify-detail", legacy: "S26D", group: "Admin Verification", title: "Verification Workspace", role: "admin", shell: "admin", parent: "admin-verification", isDetail: true },
    { id: "admin-catalog", legacy: "S27", group: "Admin Operations", title: "Product Catalog", role: "admin", shell: "admin" },
    { id: "admin-auctions", legacy: "S28/S29", group: "Admin Operations", title: "Auction Management", role: "admin", shell: "admin" },
    { id: "admin-auction-detail", legacy: "S28/S29", group: "Admin Operations", title: "Auction Admin Details", role: "admin", shell: "admin", parent: "admin-auctions", isDetail: true },
    { id: "admin-orders", legacy: "S31", group: "Admin Operations", title: "Orders & Delivery", role: "admin", shell: "admin" },
    { id: "admin-order-detail", legacy: "S31", group: "Admin Operations", title: "Admin Order Details", role: "admin", shell: "admin", parent: "admin-orders", isDetail: true },
    { id: "admin-disputes", legacy: "S32", group: "Admin Operations", title: "Disputes", role: "admin", shell: "admin" },
    { id: "admin-dispute-detail", legacy: "S32", group: "Admin Operations", title: "Admin Dispute Workspace", role: "admin", shell: "admin", parent: "admin-disputes", isDetail: true },
    { id: "admin-finance", legacy: "S30", group: "Admin Finance", title: "Financial Management", role: "admin", shell: "admin" },
    { id: "admin-txn-detail", legacy: "S30", group: "Admin Finance", title: "Transaction Details", role: "admin", shell: "admin", parent: "admin-finance", isDetail: true },
    { id: "admin-reports", legacy: "S33", group: "Admin Finance", title: "Reports & Analytics", role: "admin", shell: "admin" },
    { id: "admin-settings", legacy: "S34", group: "Admin System", title: "Platform Settings", role: "admin", shell: "admin" }
  ];

  const CORRECTION_FIELD_DEFS = [
    { key: "product_photos", label: "Product Photos" },
    { key: "video_proof", label: "Video Proof" },
    { key: "ownership_invoice", label: "Ownership Proof / Invoice" },
    { key: "authenticity_certificate", label: "Authenticity Certificates" },
    { key: "serial_number", label: "Serial / Reference Number" },
    { key: "description", label: "Item Description" }
  ];

  const GUIDED_FLOWS = {
    buyer: {
      title: "Buyer Journey: Browse → Register (Upcoming) → Live Bid → Checkout → Order Details",
      steps: [
        { screen: "browse", label: "1. Browse Lots", tip: "Public catalog. Outcomes & bid history are restricted cleanly.", userId: null, auctionId: 101 },
        { screen: "auction-detail", label: "2. Register Upcoming Lot", tip: "Open Upcoming Lot #105 and click Join Auction (closed once LIVE).", userId: 1, auctionId: 105 },
        { screen: "participation", label: "3. Pay Deposit", tip: "Accept terms & pay refundable security deposit before start time.", userId: 1, auctionId: 105 },
        { screen: "live-auction", label: "4. Live Bidding Room", tip: "Open-bid enforces highest-bidder lock; Sealed allows 1 bid only.", userId: 1, auctionId: 101 },
        { screen: "checkout", label: "5. Final Checkout", tip: "Won Lot #106: choose saved or custom delivery address and pay balance.", userId: 1, auctionId: 106 },
        { screen: "my-purchases", label: "6. My Purchases", tip: "Tabbed purchase tracker (`Shipped` shows dispatched Order #702).", userId: 1, tabs: { myPurchases: "SHIPPED" } },
        { screen: "purchase-detail", label: "7. Order Details", tip: "Confirm delivery receipt or raise a dispute inside dispute window.", userId: 1, orderId: 702 }
      ]
    },
    kyc: {
      title: "KYC Verification Flow: Redirect Return → Resubmit Rejected Fields → Admin Approval",
      steps: [
        { screen: "auth", label: "1. Sign In", tip: "Sign in as Priya Sharma (KYC Rejected) or Rohan Patel (Unverified).", userId: 2 },
        { screen: "profile-kyc", label: "2. Fix Rejected KYC Fields", tip: "Exact rejected fields (PAN image & IFSC) are highlighted for correction.", userId: 2, tabs: { profileKyc: "KYC" } },
        { screen: "admin-users", label: "3. Admin Users & KYC", tip: "Click Pending KYC card/tab and open Kavya (#6) or Priya (#2).", userId: 99, tabs: { adminUsers: "PENDING_KYC" } },
        { screen: "admin-user-detail", label: "4. Approve KYC", tip: "Review KYC docs and buying/selling history in unified user detail page.", userId: 99, selectedUserId: 6 },
        { screen: "dashboard", label: "5. Verified Hub", tip: "Verified users unlock bidding, purchases, and consignments in one account.", userId: 1 }
      ]
    },
    seller: {
      title: "Seller Journey: 4-Step Request → Verification Workspace → Valuation → Schedule → Dispatch Settles Payout",
      steps: [
        { screen: "request-new", label: "1. 4-Step Consignment", tip: "Multi-step product submission with dynamic fields & multi-doc upload.", userId: 1 },
        { screen: "admin-verification", label: "2. Verification Queue", tip: "Central queue incl. New Requests, 3rd-Party, Appeals & Withdrawn (read-only).", userId: 99, tabs: { adminVerification: "THIRD_PARTY" } },
        { screen: "admin-verify-detail", label: "3. Admin Workspace", tip: "Record 3rd-party certificate links/photos, valuation range, or corrections.", userId: 99, requestId: 303 },
        { screen: "product-requests", label: "4. Product Requests", tip: "Action Required shows #301 (Valuation Acceptance) and #302 (Correction Required).", userId: 1, tabs: { productRequests: "ACTION_REQUIRED" } },
        { screen: "request-detail", label: "5. Accept Valuation", tip: "Accept estimated valuation on #301 to unlock scheduling in My Auctions.", userId: 1, requestId: 301 },
        { screen: "my-auctions", label: "6. Schedule & Publish", tip: "Set Start & End Time on Ready to Publish lots, then monitor Scheduled/Live.", userId: 1, tabs: { myAuctions: "READY_TO_PUBLISH" } },
        { screen: "sale-detail", label: "7. Dispatch & Instant Settle", tip: "Dispatch Order #703 after buyer payment confirmation -> settles seller payout immediately.", userId: 1, orderId: 703 }
      ]
    },
    admin_bid_control: {
      title: "Admin Operations: Monitor Live Lot → Cancel Flagged Bid → Block User",
      steps: [
        { screen: "admin-auctions", label: "1. Auction Management", tip: "Monitor Scheduled, Live, Completed, Cancelled, and Flagged lots.", userId: 99, tabs: { adminAuctions: "LIVE" } },
        { screen: "live-auction", label: "2. Inspect & Moderate", tip: "Admin inspects without participating; can cancel flagged bid #502 & block user.", userId: 99, auctionId: 101 },
        { screen: "admin-users", label: "3. Suspended Users Tab", tip: "Blocked/suspended accounts are isolated in Suspended Users tab.", userId: 99, tabs: { adminUsers: "SUSPENDED" } }
      ]
    },
    dispute: {
      title: "Dispute & Settlement Flow: Open Dispute → Hold Payout → Admin Decision → Finance Ledger",
      steps: [
        { screen: "disputes", label: "1. User Disputes", tip: "Track Dispute #802 on Delivered Order #704 and add buyer/seller response.", userId: 1 },
        { screen: "admin-dispute-detail", label: "2. Admin Resolution", tip: "Review conversation history & evidence; Release Settlement or Refund Buyer.", userId: 99, disputeId: 802 },
        { screen: "admin-finance", label: "3. Financial Management", tip: "Inspect Payments, Deposits, Refunds, Forfeitures, Settlements & Failed Txns.", userId: 99, tabs: { adminFinance: "FAILED" } }
      ]
    }
  };

  const uiFilters = {
    s1Search: "", s1Category: "", s1Condition: "", s1Location: "", s1MinPrice: "", s1MaxPrice: "", s1QuickTab: "ALL",
    s1Sort: "FEATURED", s1Format: "", s1DateRange: "",
    s2MediaIdx: 0, s3Search: "", s3Category: "", s3From: "", s3To: "", s8Search: "", s10Search: "",
    s11Search: "", s12Search: "", s13AddrChoice: "", s14Search: "", s15Type: "", s15Search: "", s16Search: "",
    s18Search: "", s19Search: "", s20Search: "", s21Search: "",
    s23Search: "", s24Search: "", s26Search: "", s27Search: "", s28Search: "", s30Search: "", s31Search: "", s32Search: "", s33Search: "",
    guidedFlowKey: "", guidedStepIdx: 0
  };

  if (!state.uiTabs) state.uiTabs = {};
  if (!state.uiPages) state.uiPages = {};
  if (!state.navHistory) state.navHistory = [];
  if (!state.audit_logs) state.audit_logs = [];
  if (state.darkMode === undefined) state.darkMode = false;
  const uiPages = state.uiPages;

  function applyTheme() {
    if (typeof document !== "undefined" && document.documentElement && typeof document.documentElement.setAttribute === "function") {
      document.documentElement.setAttribute("data-theme", state.darkMode ? "dark" : "light");
    }
  }
  applyTheme();

  global.toggleDarkMode = function () {
    state.darkMode = !state.darkMode;
    applyTheme();
    persist();
    renderHeader();
  };

  function resolveRoute(screenOrLegacy) {
    if (!screenOrLegacy) return "home";
    const mapped = LEGACY_SCREEN_MAP[screenOrLegacy];
    if (mapped) {
      if (mapped.tabs) Object.assign(state.uiTabs, mapped.tabs);
      return mapped.screen;
    }
    return ROUTE_META.some((m) => m.id === screenOrLegacy) ? screenOrLegacy : "home";
  }

  function getRouteMeta(id) {
    const resolved = resolveRoute(id);
    return ROUTE_META.find((m) => m.id === resolved) || ROUTE_META[0];
  }

  function setTab(groupKey, tabVal, pageKey) {
    state.uiTabs[groupKey] = tabVal;
    if (pageKey) uiPages[pageKey] = 1;
    persist();
    renderScreenOnly();
  }
  global.setTab = setTab;

  function getTab(groupKey, defaultVal) {
    return (state.uiTabs && state.uiTabs[groupKey]) || defaultVal;
  }

  function matchesQuery(query, ...parts) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    const hay = parts.filter((x) => x !== null && x !== undefined).join(" ").toLowerCase();
    return q.split(/\s+/).every((word) => hay.includes(word));
  }

  global.setSearchFilter = function (filterKey, pageKey, val) {
    uiFilters[filterKey] = val;
    if (pageKey) uiPages[pageKey] = 1;
    renderScreenOnly();
  };

  function renderSearchBar(filterKey, pageKey, placeholder, extraFieldsHtml = "", compact = false) {
    const val = uiFilters[filterKey] || "";
    const clearBtn = val ? `<button class="btn btn-sm btn-secondary" type="button" onclick="setSearchFilter('${filterKey}', '${pageKey || ""}', '')">Clear</button>` : "";
    if (compact) {
      return `<div class="btn-row" style="gap:6px;margin:0"><div class="search-input-wrap">${icon("search", 14)}<input id="searchInput_${filterKey}" type="text" placeholder="${esc(placeholder)}" value="${esc(val)}" oninput="setSearchFilter('${filterKey}', '${pageKey || ""}', this.value)" style="width:240px;max-width:100%" /></div>${clearBtn}</div>`;
    }
    return `<div class="filter-bar">
      <div class="field"><label>Search</label><div class="search-input-wrap">${icon("search", 15)}<input id="searchInput_${filterKey}" type="text" placeholder="${esc(placeholder)}" value="${esc(val)}" oninput="setSearchFilter('${filterKey}', '${pageKey || ""}', this.value)" /></div></div>
      ${extraFieldsHtml}
      ${clearBtn}
    </div>`;
  }

  function renderTabs(groupKey, pageKey, tabs) {
    const active = getTab(groupKey, tabs[0].id);
    return `<div class="tabs" role="tablist">${tabs.map((t) => `<button type="button" class="tab-btn ${active === t.id ? "active" : ""}" onclick="setTab('${groupKey}', '${t.id}', '${pageKey || ""}')">${esc(t.label)}${t.count !== undefined ? `<span class="tab-count">${t.count}</span>` : ""}</button>`).join("")}</div>`;
  }

  function renderBreadcrumbs(crumbs, fallbackScreen) {
    const backTarget = fallbackScreen || (crumbs.length >= 2 ? crumbs[crumbs.length - 2].screen : "dashboard");
    return `<div class="between" style="flex-wrap:wrap;gap:8px;margin-bottom:4px">
      <nav class="breadcrumbs" aria-label="Breadcrumb">${crumbs.map((c, idx) => {
        const isLast = idx === crumbs.length - 1;
        const sep = idx > 0 ? `<span class="crumb-sep">/</span>` : "";
        if (isLast || !c.screen) return `${sep}<span>${esc(c.label)}</span>`;
        const optJson = c.opts ? `, ${JSON.stringify(c.opts).replace(/"/g, "&quot;")}` : "";
        return `${sep}<button type="button" class="crumb-link" onclick="navigate('${c.screen}'${optJson})">${esc(c.label)}</button>`;
      }).join("")}</nav>
      <button type="button" class="btn btn-sm btn-secondary" onclick="goBack('${backTarget}')">← Back</button>
    </div>`;
  }

  function renderTimeline(items) {
    if (!items || !items.length) return `<div class="muted-xs">No timeline events recorded yet.</div>`;
    return `<div class="timeline">${items.map((it) => `<div class="timeline-item"><span class="timeline-dot ${it.tone || "done"}"></span><div><strong>${esc(it.title)}</strong>${it.time ? ` <span class="muted-xs">· ${esc(it.time)}</span>` : ""}</div>${it.desc ? `<div class="muted-xs">${esc(it.desc)}</div>` : ""}</div>`).join("")}</div>`;
  }

  // ==========================================================
  // PRODUCT REQUEST & AUCTION STATUS HELPERS
  // ==========================================================
  function normalizeRequestStatus(r) {
    if (!r) return "DRAFT";
    if (r.status === "DRAFT") return "DRAFT";
    if (r.status === "WITHDRAWN") return "WITHDRAWN";
    if (r.status === "UNLISTED" || r.verification_stage === "UNLISTED") return "UNLISTED";
    if (r.status === "REJECTED") return "REJECTED";
    if (r.status === "APPEALED") return "APPEAL_UNDER_REVIEW";
    if (r.verification_stage === "ADDITIONAL_EVIDENCE_REQUIRED" || r.status === "CORRECTION_REQUIRED") return "ADDITIONAL_EVIDENCE_REQUIRED";
    if (r.status === "APPROVED") return "APPROVED";
    if (r.status === "AWAITING_SELLER_ACCEPTANCE" || r.verification_stage === "AWAITING_SELLER_ACCEPTANCE" || r.verification_stage === "EXPERT_APPROVED") return "AWAITING_SELLER_ACCEPTANCE";
    if (r.verification_stage === "AWAITING_EXPERT_VERIFICATION") return "AWAITING_EXPERT_VERIFICATION";
    if (r.verification_stage === "PENDING_THIRD_PARTY_VERIFICATION") return "PENDING_THIRD_PARTY_VERIFICATION";
    if (r.verification_stage === "EXPERT_REPORT_SUBMITTED") return "EXPERT_REPORT_SUBMITTED";
    if (["DOCUMENT_REVIEW", "UNDER_ADMIN_REVIEW"].includes(r.verification_stage)) return "UNDER_ADMIN_REVIEW";
    if (r.status === "SUBMITTED") return "SUBMITTED";
    return "UNDER_ADMIN_REVIEW";
  }

  function getRequestDisplayStatus(r) {
    const code = normalizeRequestStatus(r);
    const map = {
      DRAFT: { code, label: "Draft", pill: "pill-gray", bucket: "DRAFTS", adminBucket: "NEW_REQUESTS" },
      SUBMITTED: { code, label: "Submitted for Admin Review", pill: "pill-amber", bucket: "UNDER_REVIEW", adminBucket: "NEW_REQUESTS" },
      PENDING_THIRD_PARTY_VERIFICATION: { code, label: "Pending Expert Selection", pill: "pill-amber", bucket: "ACTION_REQUIRED", adminBucket: "THIRD_PARTY" },
      AWAITING_EXPERT_VERIFICATION: { code, label: "Awaiting Expert Review (Link Emailed)", pill: "pill-blue", bucket: "UNDER_REVIEW", adminBucket: "THIRD_PARTY" },
      EXPERT_REPORT_SUBMITTED: { code, label: "Expert Report Submitted", pill: "pill-blue", bucket: "UNDER_REVIEW", adminBucket: "UNDER_ADMIN_REVIEW" },
      UNDER_ADMIN_REVIEW: { code, label: "Under Admin Review", pill: "pill-amber", bucket: "UNDER_REVIEW", adminBucket: "UNDER_ADMIN_REVIEW" },
      ADDITIONAL_EVIDENCE_REQUIRED: { code, label: "Additional Evidence Required", pill: "pill-amber", bucket: "ACTION_REQUIRED", adminBucket: "UNDER_ADMIN_REVIEW" },
      AWAITING_SELLER_ACCEPTANCE: { code, label: "Awaiting Seller Acceptance", pill: "pill-green", bucket: "ACTION_REQUIRED", adminBucket: "AWAITING_SELLER" },
      APPROVED: { code, label: "Approved", pill: "pill-green", bucket: "APPROVED", adminBucket: "APPROVED" },
      UNLISTED: { code, label: "Unlisted by Admin", pill: "pill-red", bucket: "REJECTED", adminBucket: "REJECTED" },
      REJECTED: { code, label: "Rejected", pill: "pill-red", bucket: "REJECTED", adminBucket: "REJECTED" },
      APPEAL_UNDER_REVIEW: { code, label: "Appeal Under Review", pill: "pill-amber", bucket: "UNDER_REVIEW", adminBucket: "APPEALS" },
      WITHDRAWN: { code, label: "Withdrawn", pill: "pill-red", bucket: "WITHDRAWN", adminBucket: "WITHDRAWN" }
    };
    return map[code] || map.SUBMITTED;
  }

  function getRequestStatusRule(r) {
    const code = normalizeRequestStatus(r);
    if (code === "WITHDRAWN") return { label: "Withdrawn", editable: "None", restrictions: "Withdrawn by seller — visible in verification queue as read-only; Admin cannot edit or approve", tone: "pill-red" };
    if (code === "UNLISTED") return { label: "Unlisted by Admin", editable: "None", restrictions: "Unlisted post-approval due to compliance remarks; seller notified", tone: "pill-red" };
    if (code === "AWAITING_SELLER_ACCEPTANCE") return { label: "Expert Approved — Awaiting Seller Acceptance", editable: "Accept Expert Valuation or Withdraw", restrictions: "Once accepted, product becomes Approved automatically without additional Admin review", tone: "pill-green" };
    if (code === "APPROVED") return { label: "Approved", editable: "Configure, Schedule & Publish Auction", restrictions: "Verified details locked; Admin retains authority to unlist with mandatory remarks", tone: "pill-green" };
    if (code === "ADDITIONAL_EVIDENCE_REQUIRED") return { label: "Additional Evidence Required", editable: "Requested correction fields", restrictions: "Maintain submission history; remaining verified fields locked", tone: "pill-amber" };
    if (code === "PENDING_THIRD_PARTY_VERIFICATION") return { label: "Pending Expert Selection", editable: "Select Active Available Expert", restrictions: "Only active, available experts matching product category can be selected", tone: "pill-amber" };
    if (code === "AWAITING_EXPERT_VERIFICATION") return { label: "Awaiting Expert Review", editable: "None (Link Emailed to Expert)", restrictions: "Secure verification link emailed strictly to expert — never visible to seller", tone: "pill-blue" };
    if (code === "EXPERT_REPORT_SUBMITTED") return { label: "Expert Report Submitted", editable: "Review Outcome", restrictions: "Verification link disabled upon submission", tone: "pill-blue" };
    if (code === "REJECTED") {
      if (r.remaining_resubmissions <= 0) return { label: "Rejected", editable: "Appeal justification only", restrictions: "No direct resubmission", tone: "pill-red" };
      return { label: "Rejected", editable: "Revise & Resubmit / Appeal", restrictions: `${r.remaining_resubmissions} resubmission(s) remaining`, tone: "pill-red" };
    }
    if (code === "DRAFT") return { label: "Draft", editable: "All fields", restrictions: "Schedule unlocks after verification & approval", tone: "pill-gray" };
    if (code === "APPEAL_UNDER_REVIEW") return { label: "Appeal under review", editable: "None", restrictions: "Wait for admin appeal decision", tone: "pill-amber" };
    if (code === "SUBMITTED") return { label: "Submitted for Admin Review", editable: "Withdraw", restrictions: "Admin screens initial documents and may approve, reject, request correction, or request third-party verification", tone: "pill-amber" };
    return { label: "Under Admin Review", editable: "None", restrictions: "Wait for admin verification decision", tone: "pill-amber" };
  }

  function getAuctionStatusRule(a) {
    const partCount = state.auction_participants.filter((p) => p.auction_id === a.auction_id).length;
    const res = getResultForAuction(a.auction_id);
    if (a.status === "DRAFT") return { label: "Approved, unpublished", editable: "Configure Auction & Schedule", restrictions: "Validated against platform rules at publish time", tone: "pill-amber" };
    if (a.status === "CANCELLED") return { label: "Cancelled", editable: "None", restrictions: "Refunds issued · 24h cooldown enforced on product", tone: "pill-red" };
    if (a.status === "UPCOMING" && partCount === 0) return { label: "Scheduled (0 joined)", editable: "Pre-start cancel (reason + 24h cooldown)", restrictions: "Auto-starts if min eligible participants join", tone: "pill-blue" };
    if (a.status === "UPCOMING" && partCount > 0) return { label: "Scheduled (Participants joined)", editable: "Pre-start cancel (refunds + 24h cooldown)", restrictions: "Pricing & timing locked once participants join", tone: "pill-amber" };
    if (a.status === "LIVE") return { label: "Live", editable: "None (Locked for seller)", restrictions: "Seller cannot cancel, reschedule, or edit; Admin emergency override only", tone: "pill-green" };
    if (a.status === "COMPLETED" && res && res.result_status === "UNSOLD") return { label: "Unsold", editable: "Reauction after 24h cooldown", restrictions: "Max 3 reauction attempts before Admin review", tone: "pill-amber" };
    return { label: "Completed", editable: "None", restrictions: "Read-only records · Seller delivers directly", tone: "pill-gray" };
  }

  function renderRuleBanner(rule) {
    return `<div class="rule-banner">
      <div><strong>Status:</strong> <span class="pill ${rule.tone}">${esc(rule.label)}</span></div>
      <div><strong>Editable:</strong> ${esc(rule.editable)}</div>
      <div><strong>Restrictions:</strong> <span class="muted-xs">${esc(rule.restrictions)}</span></div>
    </div>`;
  }

  // ==========================================================
  // PAGINATION HELPER
  // ==========================================================
  function paginate(items, pageKey, pageSize) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    let page = uiPages[pageKey] || 1;
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    uiPages[pageKey] = page;
    const start = (page - 1) * pageSize;
    return { slice: items.slice(start, start + pageSize), page, totalPages, total, startIdx: total === 0 ? 0 : start + 1, endIdx: Math.min(start + pageSize, total) };
  }

  function renderPagination(pageKey, pageInfo) {
    if (pageInfo.total === 0) return "";
    const { page, totalPages, total, startIdx, endIdx } = pageInfo;
    const btns = [];
    for (let i = 1; i <= totalPages; i++) {
      btns.push(`<button type="button" class="page-btn ${i === page ? "active" : ""}" onclick="gotoPage('${pageKey}', ${i})">${i}</button>`);
    }
    return `<div class="pagination-bar">
      <span>Showing <strong>${startIdx}–${endIdx}</strong> of <strong>${total}</strong></span>
      <div class="pagination-controls">
        <button type="button" class="page-btn" ${page <= 1 ? "disabled" : ""} onclick="gotoPage('${pageKey}', ${page - 1})">← Prev</button>
        ${btns.join("")}
        <button type="button" class="page-btn" ${page >= totalPages ? "disabled" : ""} onclick="gotoPage('${pageKey}', ${page + 1})">Next →</button>
      </div>
    </div>`;
  }

  global.gotoPage = function (pageKey, pNum) {
    uiPages[pageKey] = pNum;
    renderScreenOnly();
  };

  // ==========================================================
  // VISUALS, CORE LOOKUPS & NOTIFICATIONS
  // ==========================================================
  function renderLotArtwork(product, size = 132) {
    const catId = Number(product ? product.category_id : 1);
    if (catId === 1) return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="44" y="8" width="32" height="22" rx="4" fill="#334155"/><rect x="44" y="90" width="32" height="22" rx="4" fill="#334155"/><circle cx="60" cy="60" r="36" fill="#0f172a" stroke="#94a3b8" stroke-width="4"/><circle cx="60" cy="60" r="29" fill="#1e293b"/><circle cx="60" cy="48" r="6" stroke="#cbd5e1" stroke-width="1.2"/><circle cx="48" cy="65" r="6" stroke="#cbd5e1" stroke-width="1.2"/><circle cx="72" cy="65" r="6" stroke="#cbd5e1" stroke-width="1.2"/><line x1="60" y1="60" x2="60" y2="39" stroke="#f8fafc" stroke-width="2.2" stroke-linecap="round"/><line x1="60" y1="60" x2="76" y2="54" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/><circle cx="60" cy="60" r="2.5" fill="#fbbf24"/><rect x="95" y="55" width="5" height="10" rx="2" fill="#94a3b8"/></svg>`;
    if (catId === 2) return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="18" y="14" width="84" height="92" rx="4" fill="#78350f" stroke="#d97706" stroke-width="4"/><rect x="27" y="23" width="66" height="74" fill="#fef3c7"/><path d="M27 76 C45 60, 62 66, 93 52 L93 97 L27 97 Z" fill="#1e3a8a" opacity="0.85"/><circle cx="73" cy="42" r="9" fill="#f59e0b"/><path d="M27 84 C50 75, 70 86, 93 74 L93 97 L27 97 Z" fill="#065f46" opacity="0.8"/></svg>`;
    if (catId === 3) return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="34" width="88" height="56" rx="7" fill="#1e293b" stroke="#64748b" stroke-width="2.5"/><rect x="16" y="34" width="88" height="18" rx="5" fill="#e2e8f0"/><rect x="28" y="27" width="16" height="7" rx="2" fill="#94a3b8"/><rect x="26" y="38" width="16" height="9" rx="2" fill="#0f172a"/><circle cx="62" cy="65" r="21" fill="#0f172a" stroke="#cbd5e1" stroke-width="3.5"/><circle cx="62" cy="65" r="13" fill="#1d4ed8" opacity="0.7"/><circle cx="57" cy="60" r="4" fill="#93c5fd" opacity="0.8"/><circle cx="88" cy="42" r="4" fill="#f59e0b"/></svg>`;
    if (catId === 4) return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="42" fill="#f59e0b" stroke="#b45309" stroke-width="4"/><circle cx="60" cy="60" r="35" fill="#fbbf24" stroke="#92400e" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M44 72 L44 50 L53 58 L60 44 L67 58 L76 50 L76 72 Z" fill="#92400e"/><rect x="44" y="75" width="32" height="5" rx="2" fill="#92400e"/></svg>`;
    if (catId === 5) return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M60 52 C42 52, 34 65, 38 80 C34 94, 45 106, 60 106 C75 106, 86 94, 82 80 C86 65, 78 52, 60 52 Z" fill="#b45309" stroke="#78350f" stroke-width="3"/><rect x="56" y="16" width="8" height="44" fill="#334155"/><rect x="53" y="10" width="14" height="12" rx="3" fill="#0f172a"/><rect x="52" y="65" width="16" height="8" rx="2" fill="#e2e8f0"/><rect x="52" y="79" width="16" height="8" rx="2" fill="#e2e8f0"/><circle cx="71" cy="92" r="2.5" fill="#fef3c7"/><circle cx="65" cy="96" r="2.5" fill="#fef3c7"/></svg>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="80" height="80" rx="12" fill="#0f766e" stroke="#115e59" stroke-width="3"/><rect x="30" y="30" width="60" height="60" rx="6" fill="none" stroke="#fcd34d" stroke-width="2" stroke-dasharray="4 3"/><polygon points="60,36 78,60 60,84 42,60" fill="#f59e0b" opacity="0.9"/><circle cx="60" cy="60" r="8" fill="#fef3c7"/></svg>`;
  }

  global.openImagePopup = function (title, url, catId) {
    const content = url
      ? `<div class="ref-img-wrap"><img src="${esc(url)}" alt="${esc(title)}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" /><div style="display:none;padding:24px" class="muted-xs">External Image Reference: ${esc(url)}</div></div>`
      : `<div class="gallery-stage">${renderLotArtwork({ category_id: catId || 1 }, 200)}<div class="muted-xs" style="margin-top:8px">${esc(title)}</div></div>`;
    openModal(`Image Reference — ${title}`, content);
  };

  function getFormatExplainer(type) {
    const map = {
      "Open-bid": "Ascending bidding. Register before start; highest bidder cannot outbid themselves.",
      "First-price sealed": "Sealed-bid: one private bid per participant. Highest bid wins and pays exact amount.",
      "Second-price sealed": "Vickrey sealed-bid: one private bid per participant. Highest bidder pays 2nd-highest bid.",
      "Buy Now": "Fixed-price instant purchase. Skip bidding and proceed straight to checkout."
    };
    return map[type] || "Standard verified auction terms.";
  }

  function persist() { Store.saveState(state); }
  function currentUser() { return state.activeUserId ? state.users.find((u) => u.user_id === state.activeUserId) || null : null; }
  function getUser(id) { return state.users.find((u) => u.user_id === Number(id)) || null; }
  function getProduct(id) { return state.products.find((p) => p.product_id === Number(id)) || null; }
  function getCategory(id) { return state.categories.find((c) => c.category_id === Number(id)) || null; }
  function getAuction(id) { return state.auctions.find((a) => a.auction_id === Number(id)) || null; }
  function getAddress(id) { return state.addresses.find((a) => a.address_id === Number(id)) || null; }
  function getResultForAuction(auctionId) { return state.auction_results.find((r) => r.auction_id === Number(auctionId)) || null; }
  function getParticipant(auctionId, userId) { return userId ? state.auction_participants.find((p) => p.auction_id === Number(auctionId) && p.user_id === Number(userId)) || null : null; }

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function icon(name, size = 15) {
    const map = {
      dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
      layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
      gavel: '<path d="m14.5 12.5-8 8a2.12 2.12 0 1 1-3-3l8-8"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/>',
      package: '<path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
      scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
      "credit-card": '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
      trending: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
      home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
      bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
      "file-text": '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
      tag: '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>',
      truck: '<path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
      wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
      receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
      user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      "bell-off": '<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" x2="22" y1="2" y2="22"/>',
      star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
      "star-filled": '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
      camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
      video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/>',
      paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
      check: '<polyline points="20 6 9 17 4 12"/>',
      link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
      more: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>',
      eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
      trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
      logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
      plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
      sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
      "chevron-left": '<polyline points="15 18 9 12 15 6"/>',
      "chevron-right": '<polyline points="9 18 15 12 9 6"/>'
    };
    const path = map[name] || map.info;
    return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function toast(msg, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
  global.toast = toast;

  function statusPill(status) {
    const s = String(status || "").toUpperCase();
    let cls = "pill-gray";
    if (["APPROVED", "VERIFIED", "LIVE", "ACTIVE", "PAID", "SETTLED", "CONFIRMED", "DELIVERED", "SUCCESS", "SOLD", "RESOLVED", "WINNING", "LISTED", "THIRD_PARTY_VERIFIED", "VALUATION_ACCEPTANCE", "AWAITING_SELLER_ACCEPTANCE", "AVAILABLE", "ACCEPTED", "VERIFIED_INTACT", "AUTHENTIC"].includes(s)) cls = "pill-green";
    else if (["PENDING", "UPCOMING", "IN_PROGRESS", "CORRECTION_REQUIRED", "ADDITIONAL_EVIDENCE_REQUIRED", "PENDING_THIRD_PARTY_VERIFICATION", "AWAITING_EXPERT_VERIFICATION", "DISPATCHED", "IN_TRANSIT", "HELD", "DOCUMENT_REVIEW", "UNDER_REVIEW", "UNDER_ADMIN_REVIEW", "OPEN", "AWAITING_RESPONSE", "EVIDENCE_REQUIRED", "RETURN_REQUIRED", "RESOLUTION_PROCESSING", "FLAGGED", "PENDING_DISPATCH", "PENDING_DELIVERY", "EVIDENCE_REQUESTED", "APPEALED", "APPEAL_UNDER_REVIEW", "DRAFT", "SUBMITTED", "ON_HOLD", "INSPECTION_HOLD", "LINK_SENT"].includes(s)) cls = "pill-amber";
    else if (["REJECTED", "FAILED", "BLOCKED", "SUSPENDED", "INACTIVE", "UNAVAILABLE", "CANCELLED", "DEFAULTED", "FORFEITED", "REVOKED", "UNLISTED", "ON_HOLD_DISPUTE", "INVALID", "WITHDRAWN", "REFUNDED_TO_BUYER", "DAMAGED_BY_BUYER", "COUNTERFEIT", "SUSPICIOUS"].includes(s)) cls = "pill-red";
    else if (["COMPLETED", "REFUNDED", "ADJUSTED", "ELIGIBLE", "EXPERT_REPORT_SUBMITTED"].includes(s)) cls = "pill-blue";
    return `<span class="pill ${cls}">${esc(status.replace(/_/g, " "))}</span>`;
  }

  function addNotification(userId, title, message, type, screen, refId) {
    state.notifications.unshift({ notification_id: Store.nextId(state.notifications, "notification_id"), user_id: userId, title, message, notification_type: type, reference_screen: resolveRoute(screen || "dashboard"), reference_id: refId || null, is_read: false, created_at: new Date().toISOString() });
  }
  function addAudit(actor, action, target) {
    state.audit_logs.unshift({ log_id: Store.nextId(state.audit_logs, "log_id"), actor, action, target, at: new Date().toISOString() });
  }

  function openModal(title, bodyHtml, footerHtml) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("modalFooter").innerHTML = footerHtml || `<button type="button" class="btn btn-sm btn-secondary" onclick="closeModal()">Close</button>`;
    document.getElementById("modalBackdrop").classList.remove("hidden");
  }
  function closeModal() { document.getElementById("modalBackdrop").classList.add("hidden"); }
  global.closeModal = closeModal;

  // Reusable Button, Icon Button, Overflow Action Menu, Confirm & Duplicate Submit Lock Helpers
  const inFlightActionLocks = new Set();
  function withSubmitLock(el, lockKey, fn) {
    const key = String(lockKey || "action");
    if (inFlightActionLocks.has(key)) return;
    inFlightActionLocks.add(key);
    if (el && typeof el.setAttribute === "function") {
      el.classList.add("is-loading");
      el.setAttribute("aria-busy", "true");
      el.disabled = true;
    }
    try {
      if (typeof fn === "function") return fn();
    } finally {
      setTimeout(() => {
        inFlightActionLocks.delete(key);
        if (el && typeof el.removeAttribute === "function") {
          el.classList.remove("is-loading");
          el.removeAttribute("aria-busy");
          el.disabled = false;
        }
      }, 280);
    }
  }
  global.withSubmitLock = withSubmitLock;

  function uiButton({ label, variant = "secondary", size = "", iconName = "", onclick = "", title = "", disabled = false, type = "button", id = "", style = "" }) {
    const cls = ["btn", variant ? `btn-${variant}` : "", size ? `btn-${size}` : ""].filter(Boolean).join(" ");
    const ic = iconName ? icon(iconName, size === "sm" ? 13 : 15) : "";
    return `<button type="${type}" ${id ? `id="${esc(id)}"` : ""} class="${cls}" ${title ? `title="${esc(title)}"` : ""} ${disabled ? "disabled" : ""} ${style ? `style="${esc(style)}"` : ""} ${onclick ? `onclick="${onclick}"` : ""}>${ic}<span>${esc(label)}</span></button>`;
  }

  function uiIconButton({ iconName, label, onclick = "", variant = "outline", size = "sm", disabled = false }) {
    const cls = ["btn", "btn-icon", variant ? `btn-${variant}` : "", size ? `btn-${size}` : ""].filter(Boolean).join(" ");
    return `<button type="button" class="${cls}" title="${esc(label)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""} ${onclick ? `onclick="${onclick}"` : ""}>${icon(iconName, size === "sm" ? 14 : 16)}</button>`;
  }

  function closeActionMenus() {
    if (typeof document.querySelectorAll !== "function") return;
    document.querySelectorAll(".action-menu.open").forEach((m) => m.classList.remove("open"));
  }
  global.closeActionMenus = closeActionMenus;

  global.toggleActionMenu = function (btnEl) {
    const menu = btnEl && typeof btnEl.closest === "function" ? btnEl.closest(".action-menu") : null;
    if (!menu) return;
    const willOpen = !menu.classList.contains("open");
    closeActionMenus();
    if (willOpen) menu.classList.add("open");
  };

  function renderActionMenu(primaryHtml = "", items = [], compact = true) {
    const visibleItems = (items || []).filter(Boolean);
    if (!visibleItems.length) return `<div class="action-group">${primaryHtml}</div>`;
    return `<div class="action-group">
      ${primaryHtml}
      <div class="action-menu">
        <button type="button" class="btn btn-icon btn-outline ${compact ? "btn-sm" : ""}" onclick="event.stopPropagation(); toggleActionMenu(this)" title="More actions" aria-label="More actions" aria-haspopup="menu">${icon("more", 14)}</button>
        <div class="action-menu-list" role="menu">
          ${visibleItems.map((it) => `<button type="button" class="action-menu-item ${it.danger ? "danger" : ""}" role="menuitem" onclick="closeActionMenus(); ${it.onclick}">${it.icon ? icon(it.icon, 13) : ""}<span>${esc(it.label)}</span></button>`).join("")}
        </div>
      </div>
    </div>`;
  }

  let _pendingConfirmHandler = null;
  global.confirmAction = function (fnName, args = [], opts = {}) {
    const title = opts.title || "Confirm Action";
    const message = opts.message || "Are you sure you want to proceed? This action may not be reversible.";
    const confirmLabel = opts.confirmLabel || "Confirm";
    const confirmVariant = opts.confirmVariant || "danger";
    _pendingConfirmHandler = () => {
      const fn = global[fnName];
      if (typeof fn === "function") fn.apply(null, Array.isArray(args) ? args : []);
    };
    openModal(
      title,
      `<div class="notice ${confirmVariant === "danger" ? "notice-red" : "notice-amber"}"><span>${icon("alert", 16)} ${esc(message)}</span></div>`,
      `<button type="button" class="btn btn-sm btn-secondary" onclick="closeModal()">Cancel</button>
       <button type="button" class="btn btn-sm btn-${esc(confirmVariant)}" onclick="executeConfirmedAction()">${esc(confirmLabel)}</button>`
    );
  };

  global.executeConfirmedAction = function () {
    const fn = _pendingConfirmHandler;
    _pendingConfirmHandler = null;
    closeModal();
    if (typeof fn === "function") fn();
  };

  if (typeof document.addEventListener === "function") {
    document.addEventListener("click", (e) => {
      const t = e && e.target;
      if (!t || typeof t.closest !== "function" || !t.closest(".action-menu")) closeActionMenus();
    });
    document.addEventListener("keydown", (e) => {
      if (e && e.key === "Escape") {
        closeActionMenus();
        if (state.mobileSidebarOpen) global.toggleMobileSidebar(false);
        if (typeof global.closeBrowseFilterSheet === "function") global.closeBrowseFilterSheet();
      }
    });
    document.addEventListener("focusin", (e) => {
      const t = e && e.target;
      if (!t || !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (typeof t.scrollIntoView === "function") {
        setTimeout(() => {
          try { t.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" }); } catch (err) { /* ignore */ }
        }, 120);
      }
    });
  }

  // ==========================================================
  // NAVIGATION + BACK CONTINUITY + AUTH/KYC INTENT REDIRECT
  // ==========================================================
  function navigate(screenOrLegacy, opts = {}) {
    const targetScreen = resolveRoute(screenOrLegacy);
    const currScreen = resolveRoute(state.currentScreen);
    if (!opts.skipHistory && currScreen !== targetScreen) {
      state.navHistory.push({
        screen: currScreen,
        auctionId: state.selectedAuctionId,
        requestId: state.selectedRequestId,
        orderId: state.selectedOrderId,
        disputeId: state.selectedDisputeId,
        userId: state.selectedUserId,
        txnId: state.selectedTxnId,
        uiTabs: { ...state.uiTabs },
        uiPages: { ...uiPages }
      });
      if (state.navHistory.length > 20) state.navHistory.shift();
    }
    if (opts.auctionId !== undefined) { state.selectedAuctionId = Number(opts.auctionId); uiFilters.s2MediaIdx = 0; }
    if (opts.requestId !== undefined) state.selectedRequestId = Number(opts.requestId);
    if (opts.orderId !== undefined) state.selectedOrderId = Number(opts.orderId);
    if (opts.disputeId !== undefined) state.selectedDisputeId = Number(opts.disputeId);
    if (opts.selectedUserId !== undefined) state.selectedUserId = Number(opts.selectedUserId);
    if (opts.kycId !== undefined) {
      state.selectedKycId = Number(opts.kycId);
      const k = state.kyc_requests.find((x) => x.kyc_id === Number(opts.kycId));
      if (k) state.selectedUserId = k.user_id;
    }
    if (opts.txnId !== undefined) state.selectedTxnId = Number(opts.txnId);
    if (opts.tabs) Object.assign(state.uiTabs, opts.tabs);
    state.mobileSidebarOpen = false;
    state.currentScreen = targetScreen;
    persist();
    renderAll();
    if (typeof global.scrollTo === "function") global.scrollTo({ top: 0, behavior: "instant" });
  }
  global.navigate = navigate;

  function goBack(fallbackScreen) {
    const prev = state.navHistory.pop();
    if (prev) {
      state.selectedAuctionId = prev.auctionId;
      state.selectedRequestId = prev.requestId;
      state.selectedOrderId = prev.orderId;
      state.selectedDisputeId = prev.disputeId;
      state.selectedUserId = prev.userId;
      state.selectedTxnId = prev.txnId;
      if (prev.uiTabs) state.uiTabs = { ...prev.uiTabs };
      if (prev.uiPages) Object.assign(uiPages, prev.uiPages);
      state.currentScreen = prev.screen;
      persist();
      renderAll();
      return;
    }
    navigate(fallbackScreen || "dashboard", { skipHistory: true });
  }
  global.goBack = goBack;

  function guardProtectedAction(targetScreen, actionName, opts = {}) {
    const u = currentUser();
    const resolved = resolveRoute(targetScreen);
    if (!u) {
      state.pendingIntent = { screen: resolved, actionName, opts };
      persist();
      toast(`Please sign in to ${actionName}. We'll return you after verification.`, "warn");
      navigate("auth");
      return false;
    }
    if (u.status !== "ACTIVE") {
      toast(`Your account is ${u.status}. Action restricted.`, "error");
      return false;
    }
    if (u.role === "ADMIN") {
      toast("Admins cannot participate in buying or selling.", "error");
      return false;
    }
    if (u.kyc_status !== "APPROVED") {
      state.pendingIntent = { screen: resolved, actionName, opts };
      state.uiTabs.profileKyc = "KYC";
      persist();
      toast(`KYC verification (${u.kyc_status}) required before you ${actionName}. Returning you after KYC approval.`, "warn");
      navigate("profile-kyc");
      return false;
    }
    return true;
  }

  function resumePendingIntent() {
    const u = currentUser();
    const intent = state.pendingIntent;
    if (!intent || !u || u.status !== "ACTIVE" || u.role === "ADMIN") return false;
    if (u.kyc_status !== "APPROVED") {
      state.uiTabs.profileKyc = "KYC";
      navigate("profile-kyc");
      return true;
    }
    state.pendingIntent = null;
    toast(`Verified! Continuing to ${intent.actionName || "your destination"}.`, "success");
    navigate(intent.screen, intent.opts || {});
    return true;
  }

  function switchPersona(userIdVal) {
    state.activeUserId = userIdVal ? Number(userIdVal) : null;
    state.pendingIntent = null;
    const u = currentUser();
    const meta = getRouteMeta(state.currentScreen);
    if (!u) {
      toast("Signed out (Public Storefront)");
      if (meta.shell !== "public") state.currentScreen = "home";
    } else if (u.role === "ADMIN") {
      toast(`Signed in as Admin: ${u.legal_first_name} ${u.legal_last_name}`);
      if (meta.shell !== "admin") state.currentScreen = "admin-dashboard";
    } else {
      toast(`Signed in as ${u.legal_first_name} ${u.legal_last_name}`);
      if (meta.shell === "admin") state.currentScreen = "dashboard";
    }
    persist();
    renderAll();
  }

  global.toggleSidebar = function () {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    persist();
    renderAppSidebar();
  };

  global.toggleMobileSidebar = function (force) {
    state.mobileSidebarOpen = typeof force === "boolean" ? force : !state.mobileSidebarOpen;
    renderAppSidebar();
  };

  global.selectGuidedFlow = function (flowKey) {
    uiFilters.guidedFlowKey = flowKey;
    uiFilters.guidedStepIdx = 0;
    if (flowKey && GUIDED_FLOWS[flowKey]) runGuidedStep(0);
    else renderAll();
  };

  global.runGuidedStep = function (idx) {
    const flow = GUIDED_FLOWS[uiFilters.guidedFlowKey];
    if (!flow) return;
    uiFilters.guidedStepIdx = Math.max(0, Math.min(idx, flow.steps.length - 1));
    const step = flow.steps[uiFilters.guidedStepIdx];
    if (step.userId !== undefined) state.activeUserId = step.userId;
    if (step.auctionId) state.selectedAuctionId = step.auctionId;
    if (step.requestId) state.selectedRequestId = step.requestId;
    if (step.orderId) state.selectedOrderId = step.orderId;
    if (step.disputeId) state.selectedDisputeId = step.disputeId;
    if (step.selectedUserId) state.selectedUserId = step.selectedUserId;
    if (step.kycId) state.selectedKycId = step.kycId;
    if (step.tabs) Object.assign(state.uiTabs, step.tabs);
    state.currentScreen = resolveRoute(step.screen);
    persist();
    renderAll();
  };

  // ==========================================================
  // HEADER, COLLAPSIBLE SIDEBARS & MODALS
  // ==========================================================
  function renderHeader() {
    const u = currentUser();
    const s = resolveRoute(state.currentScreen);
    const meta = getRouteMeta(s);
    const unread = u ? state.notifications.filter((n) => n.user_id === u.user_id && !n.is_read).length : 0;
    const watchCount = u ? state.watchlists.filter((w) => w.user_id === u.user_id).length : 0;
    const adminPendingCount = state.kyc_requests.filter((k) => k.status === "PENDING").length
      + state.product_requests.filter((r) => ["SUBMITTED", "UNDER_ADMIN_REVIEW", "PENDING_THIRD_PARTY_VERIFICATION", "AWAITING_EXPERT_VERIFICATION", "APPEAL_UNDER_REVIEW"].includes(normalizeRequestStatus(r))).length
      + state.disputes.filter((d) => !isDisputeClosedStatus(d.status)).length;

    const themeBtn = `<button type="button" class="btn btn-sm btn-outline topbar-pill-btn" onclick="toggleDarkMode()" title="Toggle light/dark theme">${icon(state.darkMode ? "sun" : "moon", 14)}<span>${state.darkMode ? "Light" : "Dark"}</span></button>`;

    if (s === "expert-submit") {
      document.getElementById("appHeader").innerHTML = `
        <div class="header-inner">
          <div class="btn-row" style="gap:8px;flex-wrap:nowrap">
            <span class="brand-status-dot"></span>
            <span class="topbar-title">Voltage Bids · Restricted Expert Verification Link</span>
          </div>
          <div class="header-actions">
            ${themeBtn}
            <span class="pill pill-blue">OTP Protected · Single Assignment Scope</span>
            <button type="button" class="btn btn-sm btn-outline" onclick="navigate('home')">Exit Portal</button>
          </div>
        </div>
      `;
      return;
    }

    const contextTitle = meta.shell === "admin"
      ? "Voltage Bids Admin"
      : (u && u.role === "ADMIN" ? "Voltage Bids Admin" : (u ? "Voltage Bids Member" : "Voltage Bids Marketplace"));

    const alertsBadge = u
      ? (u.role === "ADMIN"
          ? `<button type="button" class="alert-chip-btn" onclick="navigate('admin-verification')" title="View pending verification &amp; compliance alerts">Pending Alerts: ${adminPendingCount}</button>`
          : `<button type="button" class="alert-chip-btn" onclick="navigate('notifications')" title="View notifications">Alerts: ${unread}</button>`)
      : `<button type="button" class="alert-chip-btn" onclick="openBackendAuditModal()" title="View Sandbox Simulation &amp; Backend API Status">Sandbox Mode</button>`;

    document.getElementById("appHeader").innerHTML = `
      <div class="header-inner">
        <div class="topbar-left">
          <button type="button" class="btn btn-sm btn-outline mobile-menu-btn" onclick="toggleMobileSidebar()" aria-label="Toggle workspace menu">${icon("menu", 16)}</button>
          <div class="topbar-brand-title" onclick="navigate('${u ? (u.role === "ADMIN" ? "admin-dashboard" : "dashboard") : "home"}')">
            <span class="brand-status-dot"></span>
            <span class="topbar-title">${esc(contextTitle)}</span>
          </div>
        </div>
        <div class="header-actions">
          ${(!u || u.role !== "ADMIN") && s !== "browse" ? `<button type="button" class="icon-btn mobile-search-shortcut" onclick="navigate('browse')" title="Search auctions" aria-label="Search auctions">${icon("search", 15)}</button>` : ""}
          ${themeBtn}
          ${alertsBadge}
          ${u && u.role !== "ADMIN" ? `<button type="button" class="icon-btn" onclick="navigate('watchlist')" title="Watchlist" aria-label="Watchlist">${icon("star", 15)}${watchCount ? `<span class="badge-dot">${watchCount}</span>` : ""}</button>` : ""}
          ${
            !u
              ? `<button type="button" class="btn btn-sm btn-primary" onclick="navigate('auth')">Login / Sign Up</button>`
              : `${u.role !== "ADMIN" ? `<button type="button" class="user-chip-btn" onclick="navigate('profile-kyc')" title="Open Profile &amp; KYC"><span class="avatar-circle">${esc(u.profile_photo)}</span><span>${esc(u.legal_first_name)}</span></button>` : ""}
                 <button type="button" class="btn btn-sm btn-outline" onclick="switchPersonaPublic()">Logout</button>`
          }
        </div>
      </div>
    `;
  }
  global.switchPersonaPublic = function () { switchPersona(""); };

  function renderAppSidebar() {
    const s = resolveRoute(state.currentScreen);
    const meta = getRouteMeta(s);
    const sidebar = document.getElementById("appSidebar");
    const shell = document.getElementById("appShell");
    const u = currentUser();

    const backdrop = document.getElementById("sidebarBackdrop");
    if (s === "expert-submit") {
      sidebar.classList.add("hidden");
      if (backdrop) backdrop.classList.add("hidden");
      shell.classList.add("full-bleed");
      sidebar.innerHTML = "";
      return;
    }

    sidebar.classList.remove("hidden");
    shell.classList.remove("full-bleed");
    sidebar.classList.toggle("collapsed", !!state.sidebarCollapsed);
    sidebar.classList.toggle("mobile-open", !!state.mobileSidebarOpen);
    if (backdrop) backdrop.classList.toggle("hidden", !state.mobileSidebarOpen);

    const rolePillText = (meta.shell === "admin" || (u && u.role === "ADMIN")) ? "Admin" : (u ? "Member" : "Guest");
    const brandHomeTarget = u ? (u.role === "ADMIN" ? "admin-dashboard" : "dashboard") : "home";
    const sidebarTop = `
      <div class="sidebar-brand-bar">
        <div class="sidebar-brand-left" onclick="navigate('${brandHomeTarget}')">
          <span class="brand-status-dot"></span>
          <span class="side-title-text sidebar-brand-name">Voltage Bids</span>
          <span class="side-title-text sidebar-role-badge">${esc(rolePillText)}</span>
        </div>
        <div class="btn-row" style="gap:4px">
          <button type="button" class="btn btn-sm btn-ghost sidebar-collapse-btn" onclick="toggleSidebar()" title="${state.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}">${state.sidebarCollapsed ? "»" : "«"}</button>
          <button type="button" class="btn btn-sm btn-ghost mobile-drawer-close" onclick="toggleMobileSidebar(false)" aria-label="Close navigation">${icon("x", 16)}</button>
        </div>
      </div>
    `;

    const buildNavHtml = (groups) => sidebarTop + `<div class="sidebar-nav-scroll">` + groups.map((g) =>
      (g.group ? `<div class="side-group-title">${esc(g.group)}</div>` : "") +
      g.items.map((it) => {
        const isAct = it.activeMatch ? it.activeMatch.includes(s) : s === it.id;
        return `<button type="button" class="side-link ${isAct ? "active" : ""}" onclick="${it.action || `navigate('${it.id}')`}" title="${esc(it.label)}"><span class="side-left"><span class="side-icon">${it.icon}</span><span class="side-label">${esc(it.label)}</span></span>${it.count ? `<span class="side-count">${it.count}</span>` : ""}</button>`;
      }).join("")
    ).join("") + `</div>`;

    if (meta.shell === "admin" || (u && u.role === "ADMIN")) {
      const pendingKyc = state.kyc_requests.filter((k) => ["PENDING", "REJECTED"].includes(k.status)).length;
      const pendingProd = state.product_requests.filter((r) => !["APPROVED", "REJECTED", "WITHDRAWN", "DRAFT"].includes(r.status)).length;
      const openDisp = state.disputes.filter((d) => !isDisputeClosedStatus(d.status)).length;
      const adminNav = [
        { group: "", items: [
          { id: "admin-dashboard", icon: icon("dashboard"), label: "Dashboard" },
          { id: "admin-users", icon: icon("users"), label: "Users & KYC", count: pendingKyc, activeMatch: ["admin-users", "admin-user-detail"] },
          { id: "admin-verification", icon: icon("shield"), label: "Product Verification", count: pendingProd, activeMatch: ["admin-verification", "admin-verify-detail"] },
          { id: "admin-catalog", icon: icon("layers"), label: "Product Catalog" },
          { id: "admin-auctions", icon: icon("gavel"), label: "Auction Management", activeMatch: ["admin-auctions", "admin-auction-detail"] },
          { id: "admin-orders", icon: icon("package"), label: "Orders & Delivery", activeMatch: ["admin-orders", "admin-order-detail"] },
          { id: "admin-disputes", icon: icon("scale"), label: "Disputes", count: openDisp, activeMatch: ["admin-disputes", "admin-dispute-detail"] },
          { id: "admin-finance", icon: icon("credit-card"), label: "Financial Management", activeMatch: ["admin-finance", "admin-txn-detail"] },
          { id: "admin-reports", icon: icon("trending"), label: "Reports & Analytics" },
          { id: "admin-settings", icon: icon("settings"), label: "Platform Settings" }
        ] }
      ];
      sidebar.innerHTML = buildNavHtml(adminNav);
      return;
    }

    // Unified Buyer & Seller Sidebar across all buyer, seller, and storefront pages
    const activeBidsCount = u ? state.auction_participants.filter((p) => {
      const a = getAuction(p.auction_id);
      return p.user_id === u.user_id && a && (a.status === "LIVE" || a.status === "UPCOMING");
    }).length : 0;
    const reqActionCount = u ? state.product_requests.filter((r) => r.seller_id === u.user_id && ["ADDITIONAL_EVIDENCE_REQUIRED", "PENDING_THIRD_PARTY_VERIFICATION", "AWAITING_SELLER_ACCEPTANCE"].includes(normalizeRequestStatus(r))).length : 0;
    const dispatchCount = u ? state.orders.filter((o) => o.seller_id === u.user_id && o.order_status === "PENDING_DISPATCH").length : 0;
    const userNav = [
      { group: "", items: [
        { id: "dashboard", icon: icon("dashboard"), label: "Dashboard" },
        { id: "browse", icon: icon("search"), label: "Browse Auctions", activeMatch: ["browse", "auction-detail", "participation", "live-auction", "checkout"] },
        { id: "past-results", icon: icon("trending"), label: "Past Sale Prices" }
      ] },
      { group: "Buying", items: [
        { id: "my-bids", icon: icon("gavel"), label: "My Bids", count: activeBidsCount, activeMatch: ["my-bids", "watchlist"] },
        { id: "my-purchases", icon: icon("bag"), label: "My Purchases", activeMatch: ["my-purchases", "purchase-detail"] }
      ] },
      { group: "Selling", items: [
        { id: "product-requests", icon: icon("file-text"), label: "Product Requests", count: reqActionCount, activeMatch: ["product-requests", "request-new", "request-detail"] },
        { id: "my-auctions", icon: icon("tag"), label: "My Auctions", activeMatch: ["my-auctions", "seller-auction-detail"] },
        { id: "sales-delivery", icon: icon("truck"), label: "Sales & Delivery", count: dispatchCount, activeMatch: ["sales-delivery", "sale-detail"] },
        { id: "earnings-reports", icon: icon("wallet"), label: "Earnings & Reports" }
      ] },
      { group: "Account", items: [
        { id: "transactions", icon: icon("receipt"), label: "Transactions & Invoices" },
        { id: "disputes", icon: icon("scale"), label: "Disputes", activeMatch: ["disputes", "dispute-detail"] },
        { id: "profile-kyc", icon: icon("user"), label: "Profile & KYC", activeMatch: ["profile-kyc", "notifications", "auth"] }
      ] }
    ];
    sidebar.innerHTML = buildNavHtml(userNav);
  }

  function renderFooter() {
    const el = document.getElementById("appFooter");
    if (!el) return;
    const u = currentUser();
    const isAdmin = u && u.role === "ADMIN";
    el.innerHTML = `
      <div class="footer-inner">
        <div><strong>Voltage Bids</strong> · Verified Heritage &amp; Collectible Auction Platform <span class="muted-xs">(Demo Sandbox Store)</span></div>
        <div class="btn-row">
          ${!isAdmin ? `<button type="button" class="btn btn-sm btn-ghost" onclick="navigate('browse')">Browse Auctions</button>
          <button type="button" class="btn btn-sm btn-ghost" onclick="navigate('past-results')">Past Sale Prices</button>
          <button type="button" class="btn btn-sm btn-ghost" onclick="handleSellEntry()">Sell an Item</button>` : ""}
          <button type="button" class="btn btn-sm btn-ghost" onclick="openFlowGuideModal('interactive')">Architecture &amp; IA Map</button>
          <button type="button" class="btn btn-sm btn-ghost" onclick="openBackendAuditModal()">Backend API Audit</button>
        </div>
      </div>
    `;
  }

  function renderWalkthroughBar() {
    const bar = document.getElementById("guidedWalkthroughBar");
    const flow = GUIDED_FLOWS[uiFilters.guidedFlowKey];
    if (!bar) return;
    if (!flow) { bar.classList.add("hidden"); bar.innerHTML = ""; return; }
    bar.classList.remove("hidden");
    const currStep = flow.steps[uiFilters.guidedStepIdx] || flow.steps[0];
    const hasNext = uiFilters.guidedStepIdx < flow.steps.length - 1;
    bar.innerHTML = `
      <div class="walkthrough-inner">
        <div class="walkthrough-top">
          <div><strong>Walkthrough:</strong> ${esc(flow.title)}<div class="muted-xs">${icon("info", 13)} ${esc(currStep.tip)}</div></div>
          <div class="btn-row">
            ${uiFilters.guidedStepIdx > 0 ? `<button type="button" class="btn btn-sm" onclick="runGuidedStep(${uiFilters.guidedStepIdx - 1})">← Prev</button>` : ""}
            ${hasNext ? `<button type="button" class="btn btn-sm btn-primary" onclick="runGuidedStep(${uiFilters.guidedStepIdx + 1})">Next Step →</button>` : `<span class="pill pill-green">Flow Complete</span>`}
            <button type="button" class="btn btn-sm btn-ghost" onclick="document.getElementById('guidedFlowSelect').value=''; selectGuidedFlow('')">Close</button>
          </div>
        </div>
        <div class="walkthrough-steps">${flow.steps.map((st, i) => `<button type="button" class="wt-step ${i === uiFilters.guidedStepIdx ? "active" : ""}" onclick="runGuidedStep(${i})">${esc(st.label)}</button>`).join("")}</div>
      </div>
    `;
  }

  function renderProtoDrawer() {
    const sel = document.getElementById("personaSwitcher");
    const u = currentUser();
    const s = resolveRoute(state.currentScreen);
    if (sel) {
      sel.innerHTML = [`<option value="">Public Visitor (Guest)</option>`].concat(state.users.map((usr) => `<option value="${usr.user_id}" ${u && u.user_id === usr.user_id ? "selected" : ""}>${esc(usr.legal_first_name)} ${esc(usr.legal_last_name)} (${usr.role === "ADMIN" ? "Admin" : `KYC: ${usr.kyc_status}`}${usr.status !== "ACTIVE" ? " · " + usr.status : ""})</option>`)).join("");
    }
    const chip = document.getElementById("protoScreenChip");
    if (chip) chip.textContent = getRouteMeta(s).legacy;
    const dir = document.getElementById("protoScreenDirectory");
    if (dir) {
      dir.innerHTML = ROUTE_META.map((m) => `<button type="button" class="proto-screen-btn ${m.id === s ? "active" : ""}" onclick="navigate('${m.id}'); document.getElementById('protoDrawer').classList.add('hidden')"><span class="proto-code">${esc(m.legacy)}</span><span>${esc(m.title)}</span></button>`).join("");
    }
  }

  function openBackendAuditModal() {
    openModal("Backend Integration & Sandbox Status", `
      <div class="notice notice-amber" style="margin-bottom:14px">
        <div><strong>Demo Sandbox Mode Active:</strong> All payments, escrow deposits, KYC approvals, 3rd-party lab certifications, and seller payouts run against browser <code>localStorage</code>.</div>
        <span class="pill pill-amber">No Live DB / Payment Calls</span>
      </div>
      <div class="card">
        <h3>Repository Audit (` + "`backend/src/app.js`" + `)</h3>
        <p class="muted-xs" style="margin:6px 0 12px">Verified routes currently implemented in backend Express app: only <code>GET /api/ip</code> and <code>GET /api/health</code>. The following endpoints must be wired before production deployment:</p>
        <table><thead><tr><th>Domain Module</th><th>Frontend Trigger</th><th>Required Backend API / Status</th></tr></thead><tbody>
          <tr><td><strong>Auth &amp; KYC</strong></td><td>Login, Signup, KYC Verification, Admin KYC Actions</td><td><span class="pill pill-red">Missing API</span> <code>POST /api/auth/*</code>, <code>POST /api/kyc</code>, <code>PATCH /api/admin/kyc/:id</code></td></tr>
          <tr><td><strong>Product Requests &amp; 3rd-Party</strong></td><td>4-Step Wizard, Valuation Acceptance, Lab Reports, Appeals</td><td><span class="pill pill-red">Missing API</span> <code>POST /api/product-requests</code>, <code>PATCH /api/admin/requests/:id/stage</code></td></tr>
          <tr><td><strong>Auction Engine</strong></td><td>Pre-start Deposit Join, Manual/Proxy/Sealed Bid, Auto-Close</td><td><span class="pill pill-red">Missing API</span> <code>POST /api/auctions/:id/join</code>, <code>POST /api/auctions/:id/bids</code>, WebSocket feed</td></tr>
          <tr><td><strong>Payments &amp; Settlements</strong></td><td>Remaining Winner Balance, Dispatch Settlement, Refunds</td><td><span class="pill pill-red">Missing API</span> Razorpay/Stripe Escrow webhook + <code>POST /api/orders/:id/dispatch</code></td></tr>
          <tr><td><strong>Disputes</strong></td><td>Raise Dispute, Evidence Replies, Hold/Refund/Release</td><td><span class="pill pill-red">Missing API</span> <code>POST /api/disputes</code>, <code>POST /api/admin/disputes/:id/resolve</code></td></tr>
        </tbody></table>
      </div>
    `);
  }
  global.openBackendAuditModal = openBackendAuditModal;

  function openFlowGuideModal(activeTab = "interactive") {
    const u = currentUser();
    const curr = resolveRoute(state.currentScreen);
    function node(screenId, label, sub) {
      return `<div class="flow-node ${curr === screenId ? "current-node" : ""}" onclick="closeModal(); navigate('${screenId}')"><div><div><strong>${esc(label)}</strong></div><div class="muted-xs">${esc(sub)}</div></div><span class="muted-xs">Open →</span></div>`;
    }
    const interactiveHtml = `
      <div class="notice notice-blue" style="margin-bottom:12px"><span>Click any module to open. Current: <strong>${esc(getRouteMeta(curr).title)}</strong></span><span>User: <strong>${u ? `${u.legal_first_name} (${u.role}, KYC: ${u.kyc_status})` : "Guest"}</strong></span></div>
      <div class="flow-diagram-grid">
        <div class="flow-lane"><strong>1. Public Storefront &amp; Redirect Guard</strong>${node("home", "Home", "Featured lots & onboarding CTA")}${node("browse", "Browse Auctions", "Paginated filters; listed lots")}${node("past-results", "Past Sale Prices", "Completed archive")}${node("auction-detail", "Auction Details", "Contextual Join / Bid / Buy Now")}${node("auth", "Login / Signup", "Returns to pendingIntent post-KYC")}</div>
        <div class="flow-lane"><strong>2. User Buying &amp; Account Hub</strong>${node("dashboard", "Dashboard", "Contextual KPIs + Action Required queue")}${node("my-bids", "My Bids", "Upcoming | Live | Won | Lost")}${node("watchlist", "Watchlist", "Saved lots + alerts")}${node("my-purchases", "My Purchases", "6 tabs → Order Details")}${node("profile-kyc", "Profile & KYC", "Personal | Address | Bank | KYC | Security")}</div>
        <div class="flow-lane"><strong>3. User Selling Hub</strong>${node("product-requests", "Product Requests", "Drafts | Under Review | Action Required | Approved | Rejected | Withdrawn")}${node("request-new", "Create New Request", "4-step dynamic wizard")}${node("my-auctions", "My Auctions", "Ready to Publish | Scheduled | Live | Completed | Unsold | Cancelled")}${node("sales-delivery", "Sales & Delivery", "Dispatch settles seller payout")}${node("earnings-reports", "Earnings & Reports", "Overview | Pending | Completed | Reports")}</div>
        <div class="flow-lane"><strong>4. Admin Control Center</strong>${node("admin-dashboard", "Admin Dashboard", "7 filter-linked KPIs + Work Queue")}${node("admin-users", "Users & KYC", "6 tabs → Unified User & KYC Detail")}${node("admin-verification", "Product Verification", "New | Review | 3rd-Party | Seller Resp | Appeals | Withdrawn")}${node("admin-auctions", "Auction Management", "Monitor Live / Flagged → Inspect & Block")}${node("admin-finance", "Financial Management", "Payments | Deposits | Refunds | Forfeitures | Settlements | Failed")}</div>
      </div>
    `;
    const tabContent = activeTab === "interactive" ? interactiveHtml : activeTab === "main_flow" ? `<div class="ref-img-wrap"><img src="main_flow.jpg" alt="Main Flow Chart" /></div>` : activeTab === "role_chart" ? `<div class="ref-img-wrap"><img src="Role_chart.jpg" alt="Role Chart" /></div>` : `<div class="ref-img-wrap"><img src="mermaid-diagram.png" alt="ER Diagram" /></div>`;
    openModal("Voltage Bids Information Architecture & Reference Maps", `<div class="tabs" style="margin-bottom:12px"><button type="button" class="tab-btn ${activeTab === "interactive" ? "active" : ""}" onclick="openFlowGuideModal('interactive')">Unified IA Map</button><button type="button" class="tab-btn ${activeTab === "main_flow" ? "active" : ""}" onclick="openFlowGuideModal('main_flow')">main_flow.jpg</button><button type="button" class="tab-btn ${activeTab === "role_chart" ? "active" : ""}" onclick="openFlowGuideModal('role_chart')">Role_chart.jpg</button><button type="button" class="tab-btn ${activeTab === "er" ? "active" : ""}" onclick="openFlowGuideModal('er')">ER Diagram</button></div>${tabContent}`);
  }
  global.openFlowGuideModal = openFlowGuideModal;

  // ==========================================================
  // AUCTION ENGINE & SHARED DOMAIN MUTATIONS
  // ==========================================================
  function getAuctionBids(auctionId) {
    return state.bids.filter((b) => b.auction_id === Number(auctionId) && b.bid_status === "VALID").sort((a, b) => b.bid_amount - a.bid_amount || new Date(a.bid_time) - new Date(b.bid_time));
  }
  function recalculateAuctionPrice(auction) {
    const valid = getAuctionBids(auction.auction_id);
    auction.current_price = valid.length === 0 ? auction.base_price : valid[0].bid_amount;
  }
  function isSealedAuction(auction) { return auction.auction_type === "First-price sealed" || auction.auction_type === "Second-price sealed"; }
  function isProxyEnabledEffective(auction) { return !!(auction.proxy_bidding_enabled && state.platform_settings.enable_proxy_bidding && !isSealedAuction(auction)); }
  function isBuyNowEnabledEffective(auction) { return !!(auction.buy_now_enabled && state.platform_settings.enable_buy_now); }
  function isAntiSnipingEnabledEffective(auction) { return !!(auction.anti_sniping_enabled && state.platform_settings.enable_anti_sniping); }

  function processProxyAutoBids(auction) {
    if (!isProxyEnabledEffective(auction)) return;
    let safety = 0;
    while (safety < 10) {
      safety++;
      const bids = getAuctionBids(auction.auction_id);
      const highestBid = bids[0] || null;
      const proxies = state.auction_participants
        .filter((p) => {
          const usr = getUser(p.user_id);
          return p.auction_id === auction.auction_id && p.proxy_bidding_enabled && p.max_proxy_bid_price > auction.current_price && usr && usr.status === "ACTIVE";
        })
        .sort((a, b) => b.max_proxy_bid_price - a.max_proxy_bid_price);
      if (proxies.length === 0) break;
      const topProxy = proxies[0];
      if (highestBid && highestBid.participant_id === topProxy.participant_id) break;
      const secondProxy = proxies[1] || null;
      const competingFloor = secondProxy
        ? Math.min(topProxy.max_proxy_bid_price, secondProxy.max_proxy_bid_price + auction.minimum_bid_increment)
        : (highestBid ? auction.current_price + auction.minimum_bid_increment : auction.base_price);
      const nextBidAmt = Math.min(topProxy.max_proxy_bid_price, Math.max(competingFloor, auction.current_price + (highestBid ? auction.minimum_bid_increment : 0)));
      if (nextBidAmt <= auction.current_price && highestBid) break;
      const usr = getUser(topProxy.user_id);
      state.bids.push({
        bid_id: Store.nextId(state.bids, "bid_id"),
        auction_id: auction.auction_id,
        participant_id: topProxy.participant_id,
        user_id: topProxy.user_id,
        bidder_name: usr ? `${usr.legal_first_name} ${usr.legal_last_name}` : `Participant #${topProxy.participant_id}`,
        bid_amount: nextBidAmt,
        bid_type: "PROXY",
        bid_status: "VALID",
        is_anonymous_flag: false,
        bid_time: new Date().toISOString()
      });
      auction.current_price = nextBidAmt;
      toast(`Proxy auto-bid placed: ${Store.formatINR(nextBidAmt)}`, "info");
      if (!secondProxy) break;
    }
  }

  function applyAntiSnipingIfNeeded(auction) {
    if (!isAntiSnipingEnabledEffective(auction)) return false;
    const remainingSec = (new Date(auction.end_time).getTime() - Date.now()) / 1000;
    if (remainingSec > 0 && remainingSec <= auction.anti_sniping_seconds) {
      auction.end_time = new Date(new Date(auction.end_time).getTime() + auction.extending_seconds * 1000).toISOString();
      toast(`Anti-sniping protection: extended closing time by +${auction.extending_seconds}s.`, "warn");
      return true;
    }
    return false;
  }

  // ==========================================================
  // DISPUTE ENGINE, ELIGIBILITY, INSPECTION WINDOW & EXECUTION
  // ==========================================================
  const DISPUTE_REASON_DEFS = [
    { code: "AUCTION_RESULT", label: "Auction Result Discrepancy", entities: ["AUCTION", "ORDER"] },
    { code: "SUSPICIOUS_BIDDING", label: "Suspicious / Irregular Bidding", entities: ["AUCTION"] },
    { code: "PAYMENT", label: "Payment / Deposit / Fee Issue", entities: ["ORDER", "TRANSACTION", "AUCTION"] },
    { code: "REFUND", label: "Refund Missing or Delayed", entities: ["TRANSACTION", "ORDER", "AUCTION"] },
    { code: "PRODUCT_AUTHENTICITY", label: "Product Authenticity Concern", entities: ["ORDER", "AUCTION"] },
    { code: "DELIVERY", label: "Delivery Issue / Non-Delivery", entities: ["ORDER"] },
    { code: "DAMAGED_PRODUCT", label: "Damaged / Defective Item", entities: ["ORDER"] },
    { code: "SELLER_SETTLEMENT", label: "Seller Settlement Hold / Payout Issue", entities: ["ORDER", "TRANSACTION"] }
  ];

  const DISPUTE_RESOLUTION_DEFS = [
    { code: "FULL_REFUND", label: "Full Refund to Buyer" },
    { code: "PARTIAL_REFUND", label: "Partial Refund + Remainder Release" },
    { code: "PRODUCT_RETURN_AND_REFUND", label: "Require Product Return Then Refund" },
    { code: "RELEASE_SETTLEMENT", label: "Release Seller Settlement" },
    { code: "RECHECK_AUTHENTICITY", label: "Third-Party Authenticity Verification" },
    { code: "INVESTIGATE_BIDDING", label: "Bidding Audit & Bid Cancellation" },
    { code: "PENALTY_AND_REVIEW", label: "Penalty Deduction & Compliance Warning" }
  ];

  function getInspectionStatus(order) {
    const ps = state.platform_settings || {};
    const hrs = Number(ps.post_delivery_inspection_hours || 48);
    const holdEnabled = !!ps.hold_settlement_during_inspection;
    if (!order) return { holdEnabled, hours: hrs, inWindow: false, endsAt: null, hoursRemaining: 0 };
    const anchor = order.delivery_date || order.dispatch_date;
    if (!anchor || order.delivery_confirmed_at || order.order_status === "CONFIRMED") {
      return { holdEnabled, hours: hrs, inWindow: false, endsAt: null, hoursRemaining: 0 };
    }
    const endsMs = new Date(anchor).getTime() + hrs * 3600000;
    const remMs = endsMs - Date.now();
    return {
      holdEnabled,
      hours: hrs,
      inWindow: remMs > 0,
      endsAt: new Date(endsMs).toISOString(),
      hoursRemaining: Math.max(0, Math.ceil(remMs / 3600000))
    };
  }

  function isDisputeClosedStatus(status) {
    return ["RESOLVED", "REJECTED", "WITHDRAWN"].includes(String(status || "").toUpperCase());
  }

  function restoreHeldOrderSettlement(ord) {
    if (!ord || ord.settlement_status !== "ON_HOLD_DISPUTE") return false;
    const stillHeld = state.disputes.some((x) => x.order_id === ord.order_id && !isDisputeClosedStatus(x.status));
    if (stillHeld) return false;
    const prev = ord.prior_settlement_status;
    if (prev && prev !== "ON_HOLD_DISPUTE") {
      ord.settlement_status = prev;
    } else {
      const insp = getInspectionStatus(ord);
      ord.settlement_status = (insp.holdEnabled && insp.inWindow) ? "INSPECTION_HOLD" : "PENDING";
    }
    delete ord.prior_settlement_status;
    return true;
  }

  function validateDisputeEligibility(entityType, entityId, user = currentUser()) {
    if (!user) return { eligible: false, reason: "Sign in required to file a dispute." };
    if (user.status !== "ACTIVE") return { eligible: false, reason: `Account is ${user.status}.` };
    if (user.role === "ADMIN") return { eligible: false, reason: "Admins cannot file user disputes." };
    if (user.kyc_status !== "APPROVED") return { eligible: false, reason: "KYC verification required before raising a dispute." };

    const ps = state.platform_settings || {};
    const id = Number(entityId);
    let anchorIso = null;
    let windowHrs = Number(ps.dispute_period_hours || 72);
    let auctionObj = null;
    let orderObj = null;
    let txnObj = null;
    let respondentId = null;

    if (entityType === "ORDER") {
      orderObj = state.orders.find((o) => o.order_id === id);
      if (!orderObj) return { eligible: false, reason: "Order not found." };
      if (orderObj.buyer_id !== user.user_id && orderObj.seller_id !== user.user_id) {
        return { eligible: false, reason: "Only the buyer or seller of this order can raise a dispute." };
      }
      respondentId = orderObj.buyer_id === user.user_id ? orderObj.seller_id : orderObj.buyer_id;
      auctionObj = getAuction(orderObj.auction_id);
      windowHrs = Number((auctionObj && auctionObj.dispute_period_hours) || ps.dispute_period_hours || 72);
      const res = getResultForAuction(orderObj.auction_id);
      anchorIso = orderObj.delivery_date || orderObj.dispatch_date || (res && res.declared_at);
    } else if (entityType === "AUCTION") {
      auctionObj = getAuction(id);
      if (!auctionObj) return { eligible: false, reason: "Auction not found." };
      if (auctionObj.status === "UPCOMING" || auctionObj.status === "DRAFT") {
        return { eligible: false, reason: "Disputes cannot be filed before an auction begins." };
      }
      const part = getParticipant(auctionObj.auction_id, user.user_id);
      if (auctionObj.seller_id !== user.user_id && !part) {
        return { eligible: false, reason: "Only participating bidders or the seller can dispute this auction." };
      }
      respondentId = auctionObj.seller_id === user.user_id ? null : auctionObj.seller_id;
      windowHrs = Number(auctionObj.dispute_period_hours || ps.dispute_period_hours || 72);
      const res = getResultForAuction(auctionObj.auction_id);
      anchorIso = (res && res.declared_at) || auctionObj.end_time || auctionObj.start_time;
    } else if (entityType === "TRANSACTION") {
      txnObj = state.transactions.find((t) => t.transaction_id === id);
      if (!txnObj) return { eligible: false, reason: "Transaction not found." };
      orderObj = txnObj.order_id ? state.orders.find((o) => o.order_id === txnObj.order_id) : null;
      auctionObj = txnObj.auction_id ? getAuction(txnObj.auction_id) : null;
      const involved = txnObj.user_id === user.user_id || (orderObj && (orderObj.buyer_id === user.user_id || orderObj.seller_id === user.user_id));
      if (!involved) return { eligible: false, reason: "You are not authorized to dispute this transaction." };
      respondentId = orderObj ? (orderObj.buyer_id === user.user_id ? orderObj.seller_id : orderObj.buyer_id) : (auctionObj && auctionObj.seller_id !== user.user_id ? auctionObj.seller_id : null);
      windowHrs = Number((auctionObj && auctionObj.dispute_period_hours) || ps.dispute_period_hours || 72);
      anchorIso = txnObj.created_at;
    } else {
      return { eligible: false, reason: "Unsupported dispute target." };
    }

    const existing = state.disputes.find((d) => {
      if (isDisputeClosedStatus(d.status)) return false;
      if (entityType === "ORDER" && d.order_id === id) return true;
      if (entityType === "AUCTION" && d.entity_type === "AUCTION" && d.auction_id === id && d.raised_by === user.user_id) return true;
      if (entityType === "TRANSACTION" && d.transaction_id === id && d.raised_by === user.user_id) return true;
      return false;
    });
    if (existing) {
      return { eligible: false, reason: `Active Dispute #${existing.dispute_id} (${existing.status}) already exists for this record.`, existingDisputeId: existing.dispute_id };
    }

    let deadlineIso = null;
    if (anchorIso && (!auctionObj || auctionObj.status !== "LIVE")) {
      const deadlineMs = new Date(anchorIso).getTime() + windowHrs * 3600000;
      deadlineIso = new Date(deadlineMs).toISOString();
      if (Date.now() > deadlineMs) {
        return { eligible: false, reason: `Dispute filing window (${windowHrs}h) expired on ${Store.formatDateTime(deadlineIso)}.` };
      }
    }

    return {
      eligible: true,
      entityType,
      entityId: id,
      orderId: orderObj ? orderObj.order_id : null,
      auctionId: auctionObj ? auctionObj.auction_id : null,
      transactionId: txnObj ? txnObj.transaction_id : null,
      respondentId,
      deadlineIso,
      windowHrs
    };
  }

  let draftDisputeEvidence = ["supporting_evidence.jpg"];
  function renderDraftDisputeEvidenceList() {
    const host = document.getElementById("draftDispEvidenceList");
    if (!host) return;
    host.innerHTML = draftDisputeEvidence.map((f, idx) => `<div class="doc-row"><span>${icon("paperclip", 13)} ${esc(f)}</span><button type="button" class="btn btn-sm btn-ghost" onclick="removeDraftDisputeEvidence(${idx})">Remove</button></div>`).join("") || `<div class="muted-xs">No files attached yet.</div>`;
  }
  global.addDraftDisputeEvidence = function () {
    const inp = document.getElementById("newDispEvInput");
    const name = (inp && inp.value || "").trim() || `evidence_${draftDisputeEvidence.length + 1}.pdf`;
    draftDisputeEvidence.push(name);
    if (inp) inp.value = "";
    renderDraftDisputeEvidenceList();
  };
  global.removeDraftDisputeEvidence = function (idx) {
    draftDisputeEvidence.splice(idx, 1);
    renderDraftDisputeEvidenceList();
  };

  function openRaiseDisputeModal(entityType, entityId) {
    const check = validateDisputeEligibility(entityType, entityId);
    if (!check.eligible) {
      toast(check.reason, "warn");
      if (check.existingDisputeId) navigate("dispute-detail", { disputeId: check.existingDisputeId });
      return;
    }
    draftDisputeEvidence = [entityType === "ORDER" ? "unboxing_photo.jpg" : entityType === "AUCTION" ? "bid_screenshot.png" : "payment_receipt.pdf"];
    const reasons = DISPUTE_REASON_DEFS.filter((r) => r.entities.includes(entityType)).concat(DISPUTE_REASON_DEFS.filter((r) => !r.entities.includes(entityType)));
    const targetLabel = `${entityType} #${entityId}`;
    openModal(`Raise Dispute · ${targetLabel}`, `
      <div class="notice notice-blue" style="margin-bottom:10px"><span>Filing deadline: ${check.deadlineIso ? Store.formatDateTime(check.deadlineIso) : "Active while lot runs"} (${check.windowHrs}h window). ${check.orderId ? "Related pending seller payout will be held until resolution." : ""}</span></div>
      <div class="form-grid" style="grid-template-columns:1fr">
        <div class="field"><label>Dispute Reason / Category</label><select id="dispReasonSelect">${reasons.map((r) => `<option value="${r.code}">${esc(r.label)}</option>`).join("")}</select></div>
        <div class="field"><label>Requested Resolution</label><select id="dispReqResSelect">${DISPUTE_RESOLUTION_DEFS.map((r) => `<option value="${r.code}">${esc(r.label)}</option>`).join("")}</select></div>
        <div class="field"><label>Detailed Description</label><textarea id="dispDescInput" placeholder="Explain what happened, dates, amounts, and discrepancy details..."></textarea></div>
        <div class="field"><label>Supporting Evidence Files</label>
          <div id="draftDispEvidenceList" style="display:flex;flex-direction:column;gap:5px;margin-bottom:6px">${draftDisputeEvidence.map((f, idx) => `<div class="doc-row"><span>${icon("paperclip", 13)} ${esc(f)}</span><button type="button" class="btn btn-sm btn-ghost" onclick="removeDraftDisputeEvidence(${idx})">Remove</button></div>`).join("")}</div>
          <div class="btn-row"><input id="newDispEvInput" placeholder="receipt_or_photo.jpg" style="flex:1" /><button type="button" class="btn btn-sm" onclick="addDraftDisputeEvidence()">+ Attach File</button></div>
        </div>
      </div>
    `, `<button type="button" class="btn btn-danger btn-sm" onclick="submitDisputeFiling('${entityType}', ${entityId})">Submit Dispute</button><button type="button" class="btn btn-sm" onclick="closeModal()">Cancel</button>`);
  }
  global.openRaiseDisputeModal = openRaiseDisputeModal;

  function submitDisputeFiling(entityType, entityId) {
    const u = currentUser();
    const check = validateDisputeEligibility(entityType, entityId, u);
    if (!check.eligible) { toast(check.reason, "error"); return; }
    const reason = (document.getElementById("dispReasonSelect") || {}).value || "DELIVERY";
    const reqRes = (document.getElementById("dispReqResSelect") || {}).value || "FULL_REFUND";
    const desc = ((document.getElementById("dispDescInput") || {}).value || "").trim();
    if (!desc) { toast("Please enter a complaint description.", "warn"); return; }

    const initialStatus = check.respondentId ? "AWAITING_RESPONSE" : "OPEN";
    const ord = check.orderId ? state.orders.find((o) => o.order_id === check.orderId) : null;
    const nowIso = new Date().toISOString();
    const evList = draftDisputeEvidence.length ? [...draftDisputeEvidence] : ["claim_summary.pdf"];

    const disp = {
      dispute_id: Store.nextId(state.disputes, "dispute_id"),
      entity_type: entityType,
      order_id: check.orderId,
      auction_id: check.auctionId,
      transaction_id: check.transactionId,
      raised_by: u.user_id,
      respondent_id: check.respondentId,
      dispute_type: reason,
      requested_resolution: reqRes,
      description: desc,
      evidence: evList,
      counter_evidence: [],
      requested_evidence_note: "",
      requested_from: "",
      third_party_verification: { requested: false, agency: "", status: "NOT_REQUESTED", report_url: "", findings: "" },
      return_logistics: { required: false, courier: "", tracking_number: "", dispatched_at: null, received_at: null, condition_status: "PENDING", condition_notes: "" },
      conversation_history: [{ by: `${u.legal_first_name} ${u.legal_last_name}`, role: "Claimant", text: desc, evidence: evList, at: nowIso }],
      status_history: [{ status: initialStatus, by: `${u.legal_first_name} ${u.legal_last_name}`, note: `Filed ${reason} dispute requesting ${reqRes}${ord ? " — settlement hold evaluated" : ""}.`, at: nowIso }],
      status: initialStatus,
      approved_resolution: "",
      resolution_type: "",
      refund_amount: 0,
      penalty_amount: 0,
      penalty_target_user_id: null,
      resolution_executed: false,
      resolution_remarks: "",
      decision_issued_at: null,
      appeal_deadline: null,
      acknowledged_at: null,
      appeal_submitted_at: null,
      appeal_reason: "",
      appeal_evidence: [],
      withdrawn_at: null,
      withdrawal_reason: "",
      dispute_deadline: check.deadlineIso,
      resolved_by: null,
      created_at: nowIso,
      resolved_at: null
    };
    state.disputes.unshift(disp);

    if (ord && !["SETTLED", "REFUNDED_TO_BUYER"].includes(ord.settlement_status)) {
      if (ord.settlement_status !== "ON_HOLD_DISPUTE") ord.prior_settlement_status = ord.settlement_status;
      ord.settlement_status = "ON_HOLD_DISPUTE";
    }
    if (check.respondentId) {
      addNotification(check.respondentId, `Dispute #${disp.dispute_id} Raised (${reason})`, `${u.legal_first_name} opened a dispute on ${entityType} #${entityId}. Respond with supporting evidence.`, "DISPUTE_OPEN", "dispute-detail", disp.dispute_id);
    }
    addNotification(99, `New Dispute #${disp.dispute_id} (${reason})`, `${u.legal_first_name} filed a dispute on ${entityType} #${entityId}.`, "DISPUTE_OPEN", "admin-dispute-detail", disp.dispute_id);
    addAudit(u.legal_first_name, "FILE_DISPUTE", `Dispute #${disp.dispute_id} (${entityType} #${entityId})`);
    persist();
    closeModal();
    toast(`Dispute #${disp.dispute_id} filed (${initialStatus}).`, "warn");
    navigate("dispute-detail", { disputeId: disp.dispute_id });
  }
  global.submitDisputeFiling = submitDisputeFiling;

  // Exported below
  function refundOtherParticipants(auction, winnerParticipantId, reasonText) {
    state.auction_participants.filter((p) => p.auction_id === auction.auction_id).forEach((p) => {
      if (winnerParticipantId && p.participant_id === winnerParticipantId) return;
      if (p.deposit_status === "HELD" && p.deposit_amount > 0) {
        p.deposit_status = "REFUNDED"; p.status = winnerParticipantId ? "LOST" : "REFUNDED";
        state.transactions.unshift({ transaction_id: Store.nextId(state.transactions, "transaction_id"), user_id: p.user_id, auction_id: auction.auction_id, order_id: null, transaction_type: "REFUND", amount: p.deposit_amount, payment_method: "ORIGINAL_SOURCE", provider_reference: `REF-${auction.auction_id}-${p.user_id}`, status: "SUCCESS", remarks: reasonText, created_at: new Date().toISOString() });
      }
    });
  }

  function finalizeAuction(auction) {
    if (auction.status === "COMPLETED" && getResultForAuction(auction.auction_id)) return getResultForAuction(auction.auction_id);
    auction.status = "COMPLETED";
    if (!auction.end_time || new Date(auction.end_time).getTime() > Date.now()) auction.end_time = new Date().toISOString();
    const bids = getAuctionBids(auction.auction_id);
    const participants = state.auction_participants.filter((p) => p.auction_id === auction.auction_id);
    const topBid = bids[0] || null;
    if (!topBid || topBid.bid_amount < auction.reserve_price) {
      refundOtherParticipants(auction, null, "Auction unsold — security deposit refunded");
      const res = { result_id: Store.nextId(state.auction_results, "result_id"), auction_id: auction.auction_id, winner_user_id: null, winner_participant_id: null, winning_bid_amount: 0, final_payable_price: 0, deposit_adjusted: 0, remaining_payment: 0, payment_deadline: null, payment_status: "N/A", sale_method: "BID", result_status: "UNSOLD", review_status: "NORMAL", admin_remarks: bids.length === 0 ? "No valid bids placed prior to close." : "Highest bid did not meet reserve price.", declared_at: new Date().toISOString() };
      state.auction_results.push(res);
      addNotification(auction.seller_id, `Lot #${auction.auction_id} Closed Unsold`, `Create a new auction round with updated dates/pricing in My Auctions.`, "UNSOLD_ALERT", "my-auctions", auction.auction_id);
      addAudit("System", "AUCTION_UNSOLD", `Auction #${auction.auction_id}`); persist(); return res;
    }
    let finalPayable = topBid.bid_amount;
    if (auction.auction_type === "Second-price sealed") finalPayable = bids[1] ? Math.max(bids[1].bid_amount, auction.reserve_price) : Math.max(auction.base_price, auction.reserve_price);
    const winnerPart = participants.find((p) => p.participant_id === topBid.participant_id) || null;
    const winnerUserId = winnerPart ? winnerPart.user_id : topBid.user_id || null;
    const depositAdj = winnerPart ? winnerPart.deposit_amount : 0;
    const remaining = Math.max(0, finalPayable - depositAdj);
    if (winnerPart) winnerPart.status = "WINNER";
    refundOtherParticipants(auction, winnerPart ? winnerPart.participant_id : null, "Did not win auction — security deposit refunded");
    const deadline = new Date(Date.now() + auction.payment_deadline_hours * 3600000).toISOString();
    const res = { result_id: Store.nextId(state.auction_results, "result_id"), auction_id: auction.auction_id, winner_user_id: winnerUserId, winner_participant_id: winnerPart ? winnerPart.participant_id : null, winning_bid_amount: topBid.bid_amount, final_payable_price: finalPayable, deposit_adjusted: depositAdj, remaining_payment: remaining, payment_deadline: deadline, payment_status: remaining === 0 ? "PAID" : "PENDING", sale_method: "BID", result_status: "SOLD", review_status: "NORMAL", admin_remarks: "", declared_at: new Date().toISOString() };
    state.auction_results.push(res);
    if (winnerUserId) addNotification(winnerUserId, `You Won Lot #${auction.auction_id}!`, `Hammer price ${Store.formatINR(finalPayable)}. Complete remaining payment in Checkout.`, "AUCTION_WON", "checkout", auction.auction_id);
    addNotification(auction.seller_id, `Lot #${auction.auction_id} Sold!`, `Sold for ${Store.formatINR(finalPayable)}.`, "AUCTION_SOLD", "sales-delivery", auction.auction_id);
    addAudit("System", "AUCTION_SOLD", `Auction #${auction.auction_id} -> ${Store.formatINR(finalPayable)}`);
    persist(); return res;
  }

  function releaseOrderSettlement(o, skipConfirmDelivery) {
    if (!o || o.settlement_status === "SETTLED" || o.settlement_status === "REFUNDED_TO_BUYER") return false;
    if (!skipConfirmDelivery && ["DISPATCHED", "DELIVERED"].includes(o.order_status)) {
      o.order_status = "CONFIRMED";
      o.delivery_date = o.delivery_date || new Date().toISOString();
      o.delivery_confirmed_at = o.delivery_confirmed_at || new Date().toISOString();
    }
    o.settlement_status = "SETTLED";
    state.transactions.unshift({ transaction_id: Store.nextId(state.transactions, "transaction_id"), user_id: o.seller_id, auction_id: o.auction_id, order_id: o.order_id, transaction_type: "COMMISSION", amount: o.commission_amount, payment_method: "ESCROW", provider_reference: `COM-${o.order_id}`, status: "SUCCESS", remarks: "Platform commission deducted", created_at: new Date().toISOString() });
    const setTxn = { transaction_id: Store.nextId(state.transactions, "transaction_id"), user_id: o.seller_id, auction_id: o.auction_id, order_id: o.order_id, transaction_type: "SETTLEMENT", amount: o.net_seller_payout, payment_method: "IMPS", provider_reference: `SET-${o.order_id}`, status: "SUCCESS", remarks: "Seller payout released upon order dispatch", created_at: new Date().toISOString() };
    state.transactions.unshift(setTxn);
    state.invoices.unshift({ invoice_id: Store.nextId(state.invoices, "invoice_id"), transaction_id: setTxn.transaction_id, invoice_number: `INV-2026-${o.order_id}S`, invoice_type: "SELLER_SETTLEMENT", amount: o.net_seller_payout, tax_amount: o.commission_amount, total_amount: o.order_amount, issued_at: new Date().toISOString() });
    addNotification(o.seller_id, `Payout Settled for Order #${o.order_id}`, `${Store.formatINR(o.net_seller_payout)} released upon order dispatch.`, "SETTLEMENT_PAID", "earnings-reports", o.order_id);
    return true;
  }

  function renderOrderProgress(o) {
    const res = getResultForAuction(o.auction_id);
    const paidDone = res ? res.payment_status === "PAID" : true;
    const dispDone = ["DISPATCHED", "DELIVERED", "CONFIRMED"].includes(o.order_status);
    const delDone = ["DELIVERED", "CONFIRMED"].includes(o.order_status);
    const setDone = o.settlement_status === "SETTLED";
    return `<div class="progress-track">
      <div class="progress-node ${paidDone ? "done" : ""}">1. Buyer Payment ${paidDone ? "(Paid)" : "(Pending)"}</div>
      <div class="progress-node ${dispDone ? "done" : ""}">2. Seller Dispatch ${dispDone ? "(Done)" : "(Pending)"}</div>
      <div class="progress-node ${setDone ? "done" : ""}">3. Payout (${esc(o.settlement_status)})</div>
      <div class="progress-node ${delDone ? "done" : ""}">4. Delivery (${esc(o.order_status)})</div>
    </div>`;
  }

  // ==========================================================
  // THIRD-PARTY EXPERT MATCHING & SECURE EMAIL LINK ENGINE
  // ==========================================================
  function getExpert(expertId) {
    return (state.experts || []).find((e) => e.expert_id === Number(expertId)) || null;
  }

  function suggestExpertsForCriteria(categoryId) {
    return (state.experts || [])
      .filter((e) => e.status === "ACTIVE" && e.availability === "AVAILABLE" && (!categoryId || (Array.isArray(e.specializations) && e.specializations.includes(Number(categoryId)))))
      .sort((a, b) => Number(b.experience_years || 0) - Number(a.experience_years || 0));
  }

  function suggestExpertsForRequest(r) {
    if (!r) return [];
    const p = getProduct(r.product_id);
    return suggestExpertsForCriteria(p ? p.category_id : null);
  }

  function generateExpertTokenLink({ requestId, expertId, purpose = "PRODUCT_VERIFICATION" }) {
    state.verification_links = state.verification_links || [];
    state.verification_links.filter((l) => l.request_id === Number(requestId) && !l.used && !l.revoked).forEach((l) => { l.revoked = true; });
    const randHex = Math.floor(0x100000 + Math.random() * 0x8fffff).toString(16);
    const otpCode = String(Math.floor(100000 + Math.random() * 899999));
    const link = {
      link_id: Store.nextId(state.verification_links, "link_id"),
      token: `vb_exp_${requestId}_${randHex}`,
      request_id: Number(requestId),
      expert_id: Number(expertId),
      otp_code: otpCode,
      otp_verified: false,
      used: false,
      revoked: false,
      failed_otp_attempts: 0,
      purpose,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 48 * 3600000).toISOString(),
      submitted_at: null
    };
    state.verification_links.unshift(link);
    return link;
  }

  function openExpertLink(token) {
    const link = (state.verification_links || []).find((l) => l.token === token);
    const r = link ? state.product_requests.find((x) => x.request_id === link.request_id) : null;
    const u = currentUser();
    if (u && u.role !== "ADMIN" && r && u.user_id === r.seller_id) {
      toast("Access restricted: Verification links are emailed exclusively to the assigned expert.", "error");
      return;
    }
    state.activeExpertToken = token;
    persist();
    navigate("expert-submit");
  }
  global.openExpertLink = openExpertLink;

  function openExpertLinkAsRecipient(token) {
    state.activeUserId = null;
    state.activeExpertToken = token;
    persist();
    navigate("expert-submit");
  }
  global.openExpertLinkAsRecipient = openExpertLinkAsRecipient;

  function assignExpertAndSendLink(requestId, expertId) {
    const r = state.product_requests.find((x) => x.request_id === Number(requestId));
    const p = r ? getProduct(r.product_id) : null;
    const exp = getExpert(expertId);
    if (!r || !exp) return { ok: false, reason: "Request or expert not found." };
    if (r.status === "WITHDRAWN") return { ok: false, reason: "Withdrawn requests cannot be assigned." };
    if (exp.status !== "ACTIVE" || exp.availability !== "AVAILABLE") {
      return { ok: false, reason: `Expert ${exp.name} is currently ${exp.status} / ${exp.availability} and cannot be selected.` };
    }
    if (p && (!Array.isArray(exp.specializations) || !exp.specializations.includes(Number(p.category_id)))) {
      return { ok: false, reason: `Expert ${exp.name} does not match the product's category specialization.` };
    }

    const nowIso = new Date().toISOString();
    r.verification_type = "THIRD_PARTY";
    r.verification_stage = "AWAITING_EXPERT_VERIFICATION";
    r.third_party_status = "LINK_SENT";
    r.status = "PENDING";
    if (p) p.verification_status = "PENDING_THIRD_PARTY_VERIFICATION";
    r.expert_info = {
      expert_id: exp.expert_id,
      name: exp.name,
      email: exp.email,
      mobile_no: exp.mobile_no,
      qualifications: exp.qualifications,
      experience_years: exp.experience_years
    };
    r.third_party_details = { expert_name: exp.name, reference: `EXP-${r.request_id}-${exp.expert_id}` };
    r.submission_history = r.submission_history || [];
    r.submission_history.push({ version: r.submission_history.length + 1, action: "EXPERT_LINK_EMAILED", at: nowIso, remarks: `Seller selected ${exp.name}; secure link emailed directly to ${exp.email}` });

    const link = generateExpertTokenLink({ requestId: r.request_id, expertId: exp.expert_id, purpose: "PRODUCT_VERIFICATION" });
    // Dispatch notification ONLY with confirmation to Seller (NEVER expose link/OTP to Seller)
    addNotification(r.seller_id, `Expert Assigned — Req #${r.request_id}`, `Selected ${exp.name}. A secure verification link has been sent directly to the expert's registered email.`, "EXPERT_ASSIGNED", "request-detail", r.request_id);
    addNotification(99, `Verification Link Emailed to Expert · Req #${r.request_id}`, `Link dispatched to ${exp.email} for ${exp.name}.`, "EXPERT_LINK_SENT", "admin-verify-detail", r.request_id);
    addAudit("System", "EMAIL_EXPERT_VERIFICATION_LINK", `Req #${r.request_id} -> ${exp.email} (Token ${link.token})`);
    persist();
    return { ok: true, link, expert: exp };
  }

  // ==========================================================
  // PLATFORM AUCTION RULES, COOLDOWN & CANCELLATION ENGINE
  // ==========================================================
  const RULE_DEFAULTS = {
    min_registration_hours: 24,
    min_auction_duration_minutes: 30,
    max_auction_duration_days: 7,
    registration_close_minutes_before_start: 5,
    min_eligible_participants: 2,
    cancellation_cooldown_hours: 24,
    reauction_cooldown_hours: 24,
    max_reauction_attempts: 3,
    max_active_auctions_per_product: 1,
    allow_immediate_start: false,
    allow_join_after_start: false,
    allow_seller_live_cancel: false,
    allow_seller_self_bid: false
  };

  function getPlatformRule(key, explicitFallback) {
    const ps = state.platform_settings || {};
    if (ps[key] !== undefined && ps[key] !== null) return ps[key];
    return explicitFallback !== undefined ? explicitFallback : RULE_DEFAULTS[key];
  }

  function formatDurationShort(ms) {
    const totalMin = Math.max(1, Math.ceil(ms / 60000));
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }

  function getProductCooldown(productId) {
    const p = getProduct(productId);
    if (!p || !p.cooldown_until) return { active: false, remainingMs: 0, remainingText: "", reason: "", until: null };
    const remMs = new Date(p.cooldown_until).getTime() - Date.now();
    if (remMs <= 0) return { active: false, remainingMs: 0, remainingText: "", reason: p.cooldown_reason || "", until: p.cooldown_until };
    return { active: true, remainingMs: remMs, remainingText: formatDurationShort(remMs), reason: p.cooldown_reason || "Product cooldown active", until: p.cooldown_until };
  }

  function getActiveAuctionsForProduct(productId) {
    return state.auctions.filter((a) => a.product_id === Number(productId) && ["UPCOMING", "LIVE", "DRAFT"].includes(a.status));
  }

  function getProductReauctionCount(productId) {
    const p = getProduct(productId);
    const closedAttempts = state.auctions.filter((a) => a.product_id === Number(productId) && (a.status === "CANCELLED" || (a.status === "COMPLETED" && getResultForAuction(a.auction_id) && getResultForAuction(a.auction_id).result_status === "UNSOLD"))).length;
    return Math.max(Number((p && p.reauction_attempts) || 0), closedAttempts);
  }

  function validateAuctionSchedule(product, startIso, endIso, cfg = {}) {
    if (!product) return { valid: false, reason: "Product not found." };
    const now = Date.now();
    const sMs = new Date(startIso).getTime();
    const eMs = new Date(endIso).getTime();
    if (isNaN(sMs) || isNaN(eMs)) return { valid: false, reason: "Valid start time and end time are required." };

    if (!getPlatformRule("allow_immediate_start", false) && sMs <= now) {
      return { valid: false, reason: "Immediate auction start is not allowed by platform rules." };
    }
    const minRegHrs = Number(getPlatformRule("min_registration_hours", 24));
    if (sMs - now < minRegHrs * 3600000 - 60000) {
      return { valid: false, reason: `Minimum registration period is ${minRegHrs} hours before start time.` };
    }
    const durMs = eMs - sMs;
    const minDurMin = Number(getPlatformRule("min_auction_duration_minutes", 30));
    const maxDurDays = Number(getPlatformRule("max_auction_duration_days", 7));
    if (durMs < minDurMin * 60000) {
      return { valid: false, reason: `Minimum auction duration is ${minDurMin} minutes.` };
    }
    if (durMs > maxDurDays * 86400000) {
      return { valid: false, reason: `Maximum auction duration is ${maxDurDays} days.` };
    }

    const activeCount = getActiveAuctionsForProduct(product.product_id).length;
    const maxActive = Number(getPlatformRule("max_active_auctions_per_product", 1));
    if (activeCount >= maxActive) {
      return { valid: false, reason: `Maximum active auctions per product (${maxActive}) reached for #${product.product_id}.` };
    }

    const cd = getProductCooldown(product.product_id);
    if (cd.active) {
      return { valid: false, reason: `${cd.reason}: ${cd.remainingText} remaining before rescheduling or relisting.` };
    }

    const maxAttempts = Number(getPlatformRule("max_reauction_attempts", 3));
    if (getProductReauctionCount(product.product_id) >= maxAttempts && !product.reauction_admin_cleared) {
      return { valid: false, reason: `Maximum reauction attempts (${maxAttempts}) reached. Admin review clearance required.` };
    }

    if (cfg.base_price !== undefined && Number(cfg.base_price) <= 0) {
      return { valid: false, reason: "Starting/base price must exceed ₹0." };
    }
    if (cfg.reserve_price !== undefined && cfg.base_price !== undefined && Number(cfg.reserve_price) < Number(cfg.base_price)) {
      return { valid: false, reason: "Reserve price cannot be lower than starting price." };
    }
    return { valid: true };
  }

  function validateParticipantRegistration(auction, user) {
    if (!auction) return { eligible: false, reason: "Auction not found." };
    if (!user) return { eligible: false, reason: "Sign in required to participate." };
    if (user.status !== "ACTIVE") return { eligible: false, reason: `Account is ${user.status}.` };
    if (user.role === "ADMIN") return { eligible: false, reason: "Admins cannot participate in auctions." };
    if (user.kyc_status !== "APPROVED") return { eligible: false, reason: "Approved KYC is required to register." };
    if (!getPlatformRule("allow_seller_self_bid", false) && user.user_id === auction.seller_id) {
      return { eligible: false, reason: "Seller bidding on own product is not allowed." };
    }
    if (auction.status !== "UPCOMING") {
      return { eligible: false, reason: "New participants after auction starts are not allowed." };
    }
    const closeMin = Number(getPlatformRule("registration_close_minutes_before_start", 5));
    const closeMs = new Date(auction.start_time).getTime() - closeMin * 60000;
    if (Date.now() > closeMs) {
      return { eligible: false, reason: `Participant registration closed ${closeMin} minutes before scheduled start.` };
    }
    return { eligible: true };
  }

  function cancelAuctionWithRefunds({ auction, actorRole, actorName, reason, cooldownHours }) {
    if (!auction || auction.status === "CANCELLED") return false;
    const nowIso = new Date().toISOString();
    state.auction_participants.filter((p) => p.auction_id === auction.auction_id).forEach((p) => {
      if (p.deposit_status === "HELD" && p.deposit_amount > 0) {
        p.deposit_status = "REFUNDED";
        state.transactions.unshift({ transaction_id: Store.nextId(state.transactions, "transaction_id"), user_id: p.user_id, auction_id: auction.auction_id, order_id: null, transaction_type: "REFUND", amount: p.deposit_amount, payment_method: "ORIGINAL_SOURCE", provider_reference: `REF-CANC-${auction.auction_id}-${p.user_id}`, status: "SUCCESS", remarks: `Deposit refunded — ${reason}`, created_at: nowIso });
      }
      if (p.entry_fee_status === "PAID" && p.entry_fee_amount > 0) {
        p.entry_fee_status = "REFUNDED";
        state.transactions.unshift({ transaction_id: Store.nextId(state.transactions, "transaction_id"), user_id: p.user_id, auction_id: auction.auction_id, order_id: null, transaction_type: "REFUND", amount: p.entry_fee_amount, payment_method: "ORIGINAL_SOURCE", provider_reference: `FEE-CANC-${auction.auction_id}-${p.user_id}`, status: "SUCCESS", remarks: `Entry fee refunded — ${reason}`, created_at: nowIso });
      }
      p.status = "CANCELLED_REFUNDED";
      addNotification(p.user_id, `Auction Lot #${auction.auction_id} Cancelled`, `${reason}. Applicable security deposit and entry fee refunds initiated.`, "AUCTION_CANCELLED", "transactions", auction.auction_id);
    });

    auction.status = "CANCELLED";
    auction.cancellation_reason = reason;
    auction.cancellation_history = auction.cancellation_history || [];
    auction.cancellation_history.push({ by: actorName, role: actorRole, reason, at: nowIso });

    const prod = getProduct(auction.product_id);
    if (prod) {
      prod.reauction_attempts = Number(prod.reauction_attempts || 0) + 1;
      const hrs = cooldownHours !== undefined ? cooldownHours : Number(getPlatformRule("cancellation_cooldown_hours", 24));
      if (hrs > 0) {
        prod.cooldown_until = new Date(Date.now() + hrs * 3600000).toISOString();
        prod.cooldown_reason = `${actorRole === "SYSTEM" ? "Auto-cancellation reauction cooldown" : "Cancellation cooldown"} (${hrs}h)`;
      }
    }
    addAudit(actorName, "CANCEL_AUCTION", `Lot #${auction.auction_id}: ${reason}`);
    return true;
  }

  let syncingStatuses = false;
  function syncAuctionStatuses() {
    if (syncingStatuses) return false;
    syncingStatuses = true;
    let changed = false;
    const now = Date.now();
    try {
      state.auctions.forEach((a) => {
        const sMs = a.start_time ? new Date(a.start_time).getTime() : NaN;
        const eMs = a.end_time ? new Date(a.end_time).getTime() : NaN;
        if (a.status === "UPCOMING" && !isNaN(sMs) && sMs <= now) {
          const minParts = Number(getPlatformRule("min_eligible_participants", 2));
          const partCount = state.auction_participants.filter((p) => p.auction_id === a.auction_id && p.status === "ACTIVE").length;
          if (partCount < minParts) {
            const cdHrs = Number(getPlatformRule("reauction_cooldown_hours", 24));
            cancelAuctionWithRefunds({
              auction: a,
              actorRole: "SYSTEM",
              actorName: "System Scheduler",
              reason: `Auto-cancelled: only ${partCount}/${minParts} eligible participants registered before start`,
              cooldownHours: cdHrs
            });
            addNotification(a.seller_id, `Lot #${a.auction_id} Auto-Cancelled (Min Participants Not Met)`, `Fewer than ${minParts} eligible participants joined before start. ${cdHrs}h reauction cooldown active.`, "AUCTION_CANCELLED", "my-auctions", a.auction_id);
            changed = true;
          } else if (isNaN(eMs) || eMs > now) {
            a.status = "LIVE";
            changed = true;
          }
        }
        if ((a.status === "LIVE" || a.status === "UPCOMING") && !isNaN(eMs) && eMs <= now) {
          finalizeAuction(a);
          const p = getProduct(a.product_id);
          const res = getResultForAuction(a.auction_id);
          if (p && res && res.result_status === "UNSOLD") {
            const cdHrs = Number(getPlatformRule("reauction_cooldown_hours", 24));
            p.reauction_attempts = Number(p.reauction_attempts || 0) + 1;
            p.cooldown_until = new Date(Date.now() + cdHrs * 3600000).toISOString();
            p.cooldown_reason = `Reauction cooldown (${cdHrs}h after unsold round)`;
          }
          changed = true;
        }
      });
      if (changed) persist();
    } finally {
      syncingStatuses = false;
    }
    return changed;
  }
  global.syncAuctionStatuses = syncAuctionStatuses;

  // ==========================================================
  // RENDER ENGINE WITH FOCUS PRESERVATION
  // ==========================================================
  const RENDERERS = {};
  function registerScreens(map) {
    Object.assign(RENDERERS, map);
  }

  global.toggleMobileTableDetails = function (btnEl) {
    const tr = btnEl && typeof btnEl.closest === "function" ? btnEl.closest("tr") : null;
    if (!tr || !tr.classList) return;
    const expanded = tr.classList.toggle("mobile-row-expanded");
    btnEl.textContent = expanded ? "Hide details ▴" : "More details ▾";
  };

  function enhanceResponsiveView(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    // 1. Auto-scroll active tabs into view smoothly
    rootEl.querySelectorAll(".tabs .tab-btn.active").forEach((tabBtn) => {
      if (typeof tabBtn.scrollIntoView === "function") {
        try { tabBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch (e) { /* ignore */ }
      }
    });

    // 2. Transform complex tables into labeled mobile cards with expandable secondary details
    rootEl.querySelectorAll(".table-wrap:not(.table-scroll-only) table").forEach((tbl) => {
      if (typeof tbl.querySelectorAll !== "function") return;
      const headers = Array.from(tbl.querySelectorAll("thead th")).map((th) => (th.textContent || "").trim());
      if (!headers.length) return;
      if (tbl.classList) tbl.classList.add("mobile-card-table");
      tbl.querySelectorAll("tbody tr").forEach((tr) => {
        const cells = Array.from(tr.children || []).filter((el) => el.tagName === "TD");
        if (cells.length <= 1) return; // skip empty-state colspan row
        let nonActionIdx = 0;
        let hasSecondary = false;
        let actionCell = null;
        cells.forEach((td, idx) => {
          const label = headers[idx] || "";
          if (typeof td.setAttribute === "function" && label) td.setAttribute("data-label", label);
          const isActions = (td.classList && td.classList.contains("col-actions")) || /action|moderation/i.test(label);
          if (isActions) {
            if (td.classList) td.classList.add("mobile-cell-actions");
            actionCell = td;
          } else {
            if (nonActionIdx === 0 && td.classList) td.classList.add("mobile-cell-primary");
            if (nonActionIdx >= 3 && td.classList) {
              td.classList.add("mobile-cell-secondary");
              hasSecondary = true;
            }
            nonActionIdx += 1;
          }
        });
        if (hasSecondary && actionCell && typeof document.createElement === "function" && !actionCell.querySelector(".mobile-row-toggle")) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-sm btn-ghost mobile-row-toggle";
          btn.textContent = "More details ▾";
          btn.setAttribute("onclick", "toggleMobileTableDetails(this)");
          actionCell.insertBefore(btn, actionCell.firstChild);
        }
      });
    });

    // 3. Account for sticky mobile bidding bar so nothing is obscured
    const hasSticky = typeof rootEl.querySelector === "function" && !!rootEl.querySelector(".mobile-sticky-bid-bar");
    if (rootEl.classList) rootEl.classList.toggle("has-sticky-bar", hasSticky);
    if (typeof document !== "undefined" && document.body && document.body.classList) {
      document.body.classList.toggle("has-sticky-bar", hasSticky);
    }
  }

  function renderScreenOnly() {
    const active = document.activeElement;
    let focusId = null;
    let selStart = null;
    let selEnd = null;
    if (active && active.id && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
      const root = document.getElementById("screenRoot");
      if (root && root.contains(active)) {
        focusId = active.id;
        try { selStart = active.selectionStart; selEnd = active.selectionEnd; } catch (e) { /* ignore */ }
      }
    }
    const screen = resolveRoute(state.currentScreen);
    const fn = RENDERERS[screen] || RENDERERS.home;
    const html = fn ? fn() : `<div class="empty-state">Screen "${esc(screen)}" unavailable.</div>`;
    const rootEl = document.getElementById("screenRoot");
    if (rootEl) {
      rootEl.innerHTML = html;
      enhanceResponsiveView(rootEl);
    }
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) {
        el.focus();
        try {
          const len = (el.value || "").length;
          if (selStart !== null) el.setSelectionRange(Math.min(selStart, len), Math.min(selEnd !== null ? selEnd : selStart, len));
        } catch (e) { /* ignore */ }
      }
    }
  }

  function renderAll() {
    applyTheme();
    syncAuctionStatuses();
    renderHeader();
    renderWalkthroughBar();
    renderAppSidebar();
    renderFooter();
    renderScreenOnly();
    renderProtoDrawer();
  }

  global.VB = {
    Store,
    getState: () => state,
    setState: (next) => { state = next; },
    persist,
    resolveRoute,
    getRouteMeta,
    LEGACY_SCREEN_MAP,
    ROUTE_META,
    CORRECTION_FIELD_DEFS,
    GUIDED_FLOWS,
    uiFilters,
    uiPages,
    setTab,
    getTab,
    matchesQuery,
    renderSearchBar,
    renderTabs,
    renderBreadcrumbs,
    renderTimeline,
    renderOrderProgress,
    paginate,
    renderPagination,
    renderLotArtwork,
    getFormatExplainer,
    normalizeRequestStatus,
    getRequestDisplayStatus,
    getRequestStatusRule,
    getAuctionStatusRule,
    renderRuleBanner,
    currentUser,
    getUser,
    getProduct,
    getCategory,
    getAuction,
    getAddress,
    getResultForAuction,
    getParticipant,
    esc,
    icon,
    uiButton,
    uiIconButton,
    renderActionMenu,
    withSubmitLock,
    confirmAction: global.confirmAction,
    toast,
    statusPill,
    addNotification,
    addAudit,
    openModal,
    closeModal,
    navigate,
    goBack,
    guardProtectedAction,
    resumePendingIntent,
    switchPersona,
    getAuctionBids,
    recalculateAuctionPrice,
    isSealedAuction,
    isProxyEnabledEffective,
    isBuyNowEnabledEffective,
    isAntiSnipingEnabledEffective,
    DISPUTE_REASON_DEFS,
    DISPUTE_RESOLUTION_DEFS,
    isDisputeClosedStatus,
    restoreHeldOrderSettlement,
    getInspectionStatus,
    validateDisputeEligibility,
    openRaiseDisputeModal,
    submitDisputeFiling,
    getExpert,
    suggestExpertsForCriteria,
    suggestExpertsForRequest,
    generateExpertTokenLink,
    openExpertLink,
    openExpertLinkAsRecipient,
    assignExpertAndSendLink,
    RULE_DEFAULTS,
    getPlatformRule,
    getProductCooldown,
    getActiveAuctionsForProduct,
    getProductReauctionCount,
    validateAuctionSchedule,
    validateParticipantRegistration,
    cancelAuctionWithRefunds,
    processProxyAutoBids,
    applyAntiSnipingIfNeeded,
    refundOtherParticipants,
    finalizeAuction,
    releaseOrderSettlement,
    syncAuctionStatuses,
    registerScreens,
    renderScreenOnly,
    renderAll
  };
})(window);
