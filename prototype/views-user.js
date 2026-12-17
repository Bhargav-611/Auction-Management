// Voltage Bids User Workspace — Dashboard, Buying, Selling, Account & Detail Pages
(function (global) {
  const VB = global.VB;
  const {
    Store, getState, persist, CORRECTION_FIELD_DEFS, uiFilters, uiPages, getTab,
    matchesQuery, renderSearchBar, renderTabs, renderBreadcrumbs, renderTimeline, renderOrderProgress,
    paginate, renderPagination, renderLotArtwork, normalizeRequestStatus, getRequestDisplayStatus,
    getRequestStatusRule, getAuctionStatusRule, renderRuleBanner, currentUser, getUser, getProduct,
    getCategory, getAuction, getAddress, getResultForAuction, esc, icon, toast, statusPill, addNotification,
    addAudit, openModal, closeModal, navigate, resumePendingIntent, renderActionMenu, getAuctionBids, releaseOrderSettlement,
    registerScreens
  } = VB;

  function renderNeedLogin() {
    return `<div class="card"><div class="notice notice-amber"><span>Please sign in to access your workspace.</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('auth')">Login / Signup</button></div></div>`;
  }

  // ==========================================================
  // 1. ACTION-ORIENTED USER DASHBOARD OVERVIEW
  // ==========================================================
  function renderDashboard() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const uid = u.user_id;

    // Contextual KPI counts
    const myParts = st.auction_participants.filter((p) => p.user_id === uid);
    const activeBids = myParts.filter((p) => { const a = getAuction(p.auction_id); return a && a.status === "LIVE"; }).length;
    const upcomingJoined = myParts.filter((p) => { const a = getAuction(p.auction_id); return a && a.status === "UPCOMING"; }).length;
    const pendingReqs = st.product_requests.filter((r) => r.seller_id === uid && !["APPROVED", "REJECTED", "WITHDRAWN"].includes(r.status)).length;
    const pendingPayments = st.auction_results.filter((r) => r.winner_user_id === uid && r.result_status === "SOLD" && r.payment_status === "PENDING");
    const ordersInProgress = st.orders.filter((o) => (o.buyer_id === uid || o.seller_id === uid) && ["PENDING_DISPATCH", "DISPATCHED", "DELIVERED"].includes(o.order_status)).length;
    const sellerOrders = st.orders.filter((o) => o.seller_id === uid);
    const pendingEarnings = sellerOrders.filter((o) => o.settlement_status !== "SETTLED" && o.settlement_status !== "REFUNDED_TO_BUYER").reduce((s, o) => s + o.net_seller_payout, 0);
    const settledEarnings = sellerOrders.filter((o) => o.settlement_status === "SETTLED").reduce((s, o) => s + o.net_seller_payout, 0);

    // Show relevant summary cards based on user activity
    const cards = [];
    if (activeBids > 0 || myParts.length > 0) cards.push({ label: "Active Live Bids", val: activeBids, hint: "Participating live lots", screen: "my-bids", tabs: { myBids: "LIVE" } });
    if (upcomingJoined > 0 || st.watchlists.some((w) => w.user_id === uid)) cards.push({ label: "Upcoming Lots", val: upcomingJoined, hint: "Registered pre-start", screen: "my-bids", tabs: { myBids: "UPCOMING" } });
    if (pendingPayments.length > 0) cards.push({ label: "Pending Payments", val: pendingPayments.length, hint: "Won lots awaiting balance", screen: "my-bids", tabs: { myBids: "WON" } });
    if (ordersInProgress > 0) cards.push({ label: "Orders in Progress", val: ordersInProgress, hint: "Active shipments & receipts", screen: "my-purchases", tabs: { myPurchases: "SHIPPED" } });
    if (pendingReqs > 0 || st.product_requests.some((r) => r.seller_id === uid)) cards.push({ label: "Pending Product Requests", val: pendingReqs, hint: "Verification & action queue", screen: "product-requests", tabs: { productRequests: "ACTION_REQUIRED" } });
    if (pendingEarnings > 0 || settledEarnings > 0) cards.push({ label: pendingEarnings > 0 ? "Pending Seller Payouts" : "Settled Earnings", val: Store.formatINR(pendingEarnings > 0 ? pendingEarnings : settledEarnings), hint: `Total settled: ${Store.formatINR(settledEarnings)}`, screen: "earnings-reports", tabs: { earnings: "OVERVIEW" } });
    if (cards.length === 0) cards.push({ label: "KYC Verification", val: u.kyc_status, hint: "Complete verification to bid or sell", screen: "profile-kyc", tabs: { profileKyc: "KYC" } });

    // Action Required Queue (linked directly to exact entity & workflow)
    const actions = [];
    const kyc = st.kyc_requests.find((k) => k.user_id === uid);
    if (u.kyc_status === "NOT_SUBMITTED" || u.kyc_status === "PENDING") {
      actions.push({ pri: "high", title: u.kyc_status === "NOT_SUBMITTED" ? "Complete KYC Verification" : "KYC Under Admin Review", desc: "Required before participating in auctions or submitting consignments.", cta: "Open KYC", screen: "profile-kyc", tabs: { profileKyc: "KYC" } });
    } else if (u.kyc_status === "REJECTED") {
      const fields = kyc && kyc.rejected_fields ? kyc.rejected_fields.join(", ") : "Documents";
      actions.push({ pri: "high", title: "Correct Rejected KYC Documents", desc: `Rejected fields (${fields}): ${kyc ? kyc.admin_remarks : "Update documents & resubmit"}`, cta: "Fix KYC", screen: "profile-kyc", tabs: { profileKyc: "KYC" } });
    }

    pendingPayments.forEach((res) => {
      const a = getAuction(res.auction_id); const p = a ? getProduct(a.product_id) : null;
      actions.push({ pri: "high", title: `Pay Remaining Auction Balance — Lot #${res.auction_id}`, desc: `${p ? p.title : ""} · Remaining ${Store.formatINR(res.remaining_payment)} due before ${Store.formatDateTime(res.payment_deadline)}`, cta: "Pay Balance", screen: "checkout", opts: { auctionId: res.auction_id } });
    });

    st.product_requests.filter((r) => r.seller_id === uid).forEach((r) => {
      const p = getProduct(r.product_id);
      const ns = normalizeRequestStatus(r);
      if (ns === "AWAITING_SELLER_ACCEPTANCE") {
        actions.push({ pri: "med", title: `Accept Expert Valuation — Request #${r.request_id}`, desc: `${p ? p.title : ""} · Expert Est. ${Store.formatINR(r.estimated_min_price)}–${Store.formatINR(r.estimated_max_price)}`, cta: "Accept or Withdraw", screen: "request-detail", opts: { requestId: r.request_id } });
      } else if (ns === "ADDITIONAL_EVIDENCE_REQUIRED") {
        actions.push({ pri: "high", title: `Additional Evidence / Correction — Request #${r.request_id}`, desc: `${p ? p.title : ""} · Requested: ${r.correction_fields.join(", ")}`, cta: "Fix & Resubmit", screen: "request-detail", opts: { requestId: r.request_id } });
      } else if (ns === "PENDING_THIRD_PARTY_VERIFICATION") {
        actions.push({ pri: "med", title: `Select Third-Party Expert — Request #${r.request_id}`, desc: `${p ? p.title : ""} · Admin requested verification. Select an available category expert.`, cta: "Select Expert", screen: "request-detail", opts: { requestId: r.request_id } });
      }
    });

    st.orders.filter((o) => o.seller_id === uid && o.order_status === "PENDING_DISPATCH").forEach((o) => {
      const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
      actions.push({ pri: "med", title: `Dispatch Sold Product — Order #${o.order_id}`, desc: `${p ? p.title : ""} · Buyer paid ${Store.formatINR(o.order_amount)}. Dispatch unlocks ${Store.formatINR(o.net_seller_payout)} settlement.`, cta: "Dispatch Order", screen: "sale-detail", opts: { orderId: o.order_id } });
    });

    st.orders.filter((o) => o.buyer_id === uid && ["DISPATCHED", "DELIVERED"].includes(o.order_status) && !o.delivery_confirmed_at).forEach((o) => {
      const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
      actions.push({ pri: "info", title: `Confirm Product Delivery — Order #${o.order_id}`, desc: `${p ? p.title : ""} · Tracking ${o.tracking_number || "Available"}`, cta: "Track & Confirm", screen: "purchase-detail", opts: { orderId: o.order_id } });
    });

    st.disputes.filter((d) => !VB.isDisputeClosedStatus(d.status)).forEach((d) => {
      const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
      const involved = d.raised_by === uid || d.respondent_id === uid || (o && (o.buyer_id === uid || o.seller_id === uid));
      if (involved) {
        const refLabel = d.order_id ? `Order #${d.order_id}` : d.transaction_id ? `Txn #${d.transaction_id}` : `Auction #${d.auction_id}`;
        actions.push({ pri: "high", title: `Active Dispute #${d.dispute_id} (${d.status.replace(/_/g, " ")})`, desc: `${refLabel} · ${d.description}`, cta: "Open Dispute", screen: "dispute-detail", opts: { disputeId: d.dispute_id } });
      }
    });

    const upcomingItems = st.auctions.filter((a) => a.status === "UPCOMING" && (myParts.some((p) => p.auction_id === a.auction_id) || st.watchlists.some((w) => w.user_id === uid && w.auction_id === a.auction_id))).slice(0, 4);
    const recentNotifs = st.notifications.filter((n) => n.user_id === uid).slice(0, 4);
    const recentTxns = st.transactions.filter((t) => t.user_id === uid).slice(0, 4);

    const cooldownItems = st.products.filter((p) => p.seller_id === uid).map((p) => ({ p, cd: VB.getProductCooldown(p.product_id) })).filter((x) => x.cd.active);

    return `
      <div class="page-head">
        <div><h1 class="page-title">Welcome back, ${esc(u.legal_first_name)}</h1><p class="page-sub">Unified Buying &amp; Selling Overview · Single account access with contextual tasks.</p></div>
        <div class="btn-row">
          <button type="button" class="btn btn-sm btn-secondary" onclick="navigate('browse')">Browse Lots</button>
          <button type="button" class="btn btn-sm btn-primary" onclick="handleSellEntry()">+ Create New Request</button>
        </div>
      </div>

      ${cooldownItems.length ? `<div class="notice notice-amber" style="margin-bottom:12px"><div><strong>Seller Cooldown Active (${cooldownItems.length}):</strong> ${cooldownItems.map((x) => `${esc(x.p.title)} (${x.cd.remainingText} left — ${esc(x.cd.reason)})`).join(" · ")}</div><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('my-auctions')">View My Auctions</button></div>` : ""}

      <div class="kpi-grid">
        ${cards.map((c) => `<div class="card kpi-card kpi-card-clickable" onclick="navigate('${c.screen}', ${c.tabs ? `{ tabs: ${JSON.stringify(c.tabs).replace(/"/g, "&quot;")} }` : "{}"})"><div class="kpi-label">${esc(c.label)}</div><div class="kpi-val">${esc(c.val)}</div><div class="kpi-hint">${esc(c.hint)}</div></div>`).join("")}
      </div>

      <div class="card">
        <div class="between" style="margin-bottom:10px"><h3>Action Required (${actions.length})</h3><span class="muted-xs">Direct deep links to pending items</span></div>
        ${actions.length === 0 ? `<div class="notice notice-green"><span>All caught up! Zero pending actions require your attention.</span></div>` : `
          <div style="display:flex;flex-direction:column;gap:8px">
            ${actions.map((act) => {
              const opts = { ...(act.opts || {}), ...(act.tabs ? { tabs: act.tabs } : {}) };
              return `<div class="action-queue-item priority-${act.pri}">
                <div><strong>${esc(act.title)}</strong><div class="muted-xs">${esc(act.desc)}</div></div>
                <button type="button" class="btn btn-sm btn-primary" onclick="navigate('${act.screen}', ${JSON.stringify(opts).replace(/"/g, "&quot;")})">${esc(act.cta)} →</button>
              </div>`;
            }).join("")}
          </div>
        `}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="between" style="margin-bottom:8px"><h3>Upcoming &amp; Watchlisted Auctions</h3><button type="button" class="btn btn-sm btn-ghost" onclick="navigate('my-bids')">All Bids →</button></div>
          ${upcomingItems.length === 0 ? `<div class="muted-xs">No joined or watchlisted upcoming auctions yet.</div>` : upcomingItems.map((a) => {
            const p = getProduct(a.product_id);
            const joined = myParts.some((x) => x.auction_id === a.auction_id);
            return `<div class="between" style="padding:8px 0;border-bottom:1px solid var(--border)"><div><strong>${esc(p ? p.title : a.auction_id)}</strong><div class="muted-xs">Starts in ${Store.formatCountdown(a.start_time)} · ${joined ? "Joined" : "Watchlisted"}</div></div><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">Open</button></div>`;
          }).join("")}
        </div>

        <div class="card">
          <div class="between" style="margin-bottom:8px"><h3>Recent Activity</h3><button type="button" class="btn btn-sm btn-ghost" onclick="navigate('notifications')">Inbox →</button></div>
          ${recentNotifs.length === 0 ? `<div class="muted-xs">No recent alerts.</div>` : recentNotifs.map((n) => `<div style="padding:7px 0;border-bottom:1px solid var(--border)"><strong>${esc(n.title)}</strong><div class="muted-xs">${esc(n.message)} · ${Store.formatDateTime(n.created_at)}</div></div>`).join("")}
        </div>
      </div>

      <div class="card">
        <div class="between" style="margin-bottom:8px"><h3>Recent Transactions</h3><button type="button" class="btn btn-sm btn-ghost" onclick="navigate('transactions')">Full Ledger →</button></div>
        <div class="table-wrap"><table><thead><tr><th>Txn #</th><th>Type</th><th>Lot</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>
          ${recentTxns.length === 0 ? `<tr><td colspan="6" class="muted-xs">No transactions recorded yet.</td></tr>` : recentTxns.map((t) => `<tr><td>#${t.transaction_id}</td><td>${esc(t.transaction_type)}</td><td>#${t.auction_id}</td><td class="num-cell"><strong>${Store.formatINR(t.amount)}</strong></td><td>${statusPill(t.status)}</td><td>${Store.formatDateTime(t.created_at)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>
    `;
  }

  // ==========================================================
  // 2. BUYING: MY BIDS, WATCHLIST, MY PURCHASES -> ORDER DETAILS
  // ==========================================================
  function renderMyBids() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const parts = st.auction_participants.filter((p) => p.user_id === u.user_id);
    const activeTab = getTab("myBids", "UPCOMING");

    const byTab = { UPCOMING: [], LIVE: [], WON: [], LOST: [] };
    parts.forEach((p) => {
      const a = getAuction(p.auction_id);
      if (!a) return;
      const res = getResultForAuction(a.auction_id);
      if (a.status === "UPCOMING") byTab.UPCOMING.push({ p, a, res });
      else if (a.status === "LIVE") byTab.LIVE.push({ p, a, res });
      else if (res && res.winner_user_id === u.user_id) byTab.WON.push({ p, a, res });
      else byTab.LOST.push({ p, a, res });
    });

    const filtered = (byTab[activeTab] || []).filter(({ a }) => {
      const prod = getProduct(a.product_id);
      return matchesQuery(uiFilters.s11Search, a.auction_id, prod && prod.title, a.auction_type, a.status);
    });
    const pageInfo = paginate(filtered, "myBids", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">My Bids &amp; Participations</h1><p class="page-sub">Open any lot directly into its live room, result breakdown, or winner checkout.</p></div></div>
      ${renderTabs("myBids", "myBids", [
        { id: "UPCOMING", label: "Upcoming", count: byTab.UPCOMING.length },
        { id: "LIVE", label: "Live", count: byTab.LIVE.length },
        { id: "WON", label: "Won", count: byTab.WON.length },
        { id: "LOST", label: "Lost", count: byTab.LOST.length }
      ])}
      ${renderSearchBar("s11Search", "myBids", "Search joined lots by title or lot #...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Lot</th><th>Status</th><th>My Bid / Deposit</th><th>Details</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="5" class="muted-xs">No participations in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map(({ p, a, res }) => {
            const prod = getProduct(a.product_id);
            const myBids = st.bids.filter((b) => b.auction_id === a.auction_id && b.user_id === u.user_id && b.bid_status === "VALID").sort((x, y) => y.bid_amount - x.bid_amount);
            const detailCol = activeTab === "WON" && res
              ? (res.payment_status === "PENDING" ? `Due ${Store.formatDateTime(res.payment_deadline)} · Rem ${Store.formatINR(res.remaining_payment)}` : `Paid in full ✓`)
              : activeTab === "LOST" ? `Deposit: ${esc(p.deposit_status)} (${Store.formatINR(p.deposit_amount)})`
              : activeTab === "LIVE" ? `Ends ${Store.formatCountdown(a.end_time)}` : `Starts ${Store.formatCountdown(a.start_time)}`;
            let actionBtn = `<button type="button" class="btn btn-sm btn-secondary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">View Room</button>`;
            if (activeTab === "LIVE") actionBtn = `<button type="button" class="btn btn-sm btn-green" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Enter Live Auction</button>`;
            if (activeTab === "WON" && res && res.payment_status === "PENDING") actionBtn = `<button type="button" class="btn btn-sm btn-primary" onclick="navigate('checkout', { auctionId: ${a.auction_id} })">Pay Remaining Amount</button>`;
            else if (activeTab === "WON") {
              const ord = st.orders.find((o) => o.auction_id === a.auction_id && o.buyer_id === u.user_id);
              actionBtn = ord ? `<button type="button" class="btn btn-sm btn-secondary" onclick="navigate('purchase-detail', { orderId: ${ord.order_id} })">View Order</button>` : actionBtn;
            }
            return `<tr><td><strong>#${a.auction_id} · ${esc(prod ? prod.title : "")}</strong><div class="muted-xs">${esc(a.auction_type)}</div></td><td>${statusPill(a.status)}</td><td class="num-cell">${myBids[0] ? `Top Bid ${Store.formatINR(myBids[0].bid_amount)}` : `Deposit ${Store.formatINR(p.deposit_amount)}`}</td><td class="muted-xs">${esc(detailCol)}</td><td class="col-actions">${actionBtn}</td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("myBids", pageInfo)}
      </div>
    `;
  }

  function renderWatchlist() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const rows = st.watchlists.filter((w) => w.user_id === u.user_id).map((w) => ({ w, a: getAuction(w.auction_id) })).filter((x) => {
      if (!x.a) return false;
      const p = getProduct(x.a.product_id);
      return matchesQuery(uiFilters.s12Search, x.a.auction_id, p && p.title, x.a.status);
    });
    return `
      <div class="page-head"><div><h1 class="page-title">Watchlist</h1><p class="page-sub">Track saved lots and manage start/closing notifications.</p></div></div>
      ${renderSearchBar("s12Search", "watchlist", "Search watchlisted lots...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Lot</th><th>Status</th><th>Current / Open Price</th><th>Reminder</th><th class="col-actions">Actions</th></tr></thead>
          <tbody>${rows.length === 0 ? `<tr><td colspan="5" class="muted-xs">No saved lots yet. Browse auctions to add items to your watchlist.</td></tr>` : rows.map(({ w, a }) => {
            const p = getProduct(a.product_id);
            const rowActions = renderActionMenu(
              `<button type="button" class="btn btn-sm btn-primary" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">Open Lot</button>`,
              [{ label: "Remove from Watchlist", icon: "trash", danger: true, onclick: `toggleWatchlist(${a.auction_id})` }]
            );
            return `<tr><td><strong>#${a.auction_id} · ${esc(p ? p.title : "")}</strong><div class="muted-xs">${esc(a.auction_type)}</div></td><td>${statusPill(a.status)}</td><td class="num-cell">${Store.formatINR(a.current_price)}</td><td><button type="button" class="btn btn-sm btn-secondary" onclick="toggleWatchReminder(${w.watchlist_id})">${w.reminder_enabled ? `${icon("bell", 13)} On` : `${icon("bell-off", 13)} Paused`}</button></td><td class="col-actions">${rowActions}</td></tr>`;
          }).join("")}</tbody>
        </table>
      </div>
    `;
  }

  function renderMyPurchases() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const uid = u.user_id;

    const awaitingPay = st.auction_results.filter((r) => r.winner_user_id === uid && r.result_status === "SOLD" && r.payment_status === "PENDING");
    const myOrders = st.orders.filter((o) => o.buyer_id === uid);
    const byTab = {
      AWAITING_PAYMENT: awaitingPay,
      PROCESSING: myOrders.filter((o) => o.order_status === "PENDING_DISPATCH"),
      SHIPPED: myOrders.filter((o) => o.order_status === "DISPATCHED"),
      DELIVERED: myOrders.filter((o) => o.order_status === "DELIVERED"),
      COMPLETED: myOrders.filter((o) => o.order_status === "CONFIRMED"),
      CANCELLED: myOrders.filter((o) => o.order_status === "CANCELLED" || o.settlement_status === "REFUNDED_TO_BUYER")
    };
    const activeTab = getTab("myPurchases", awaitingPay.length > 0 ? "AWAITING_PAYMENT" : "SHIPPED");
    const raw = (byTab[activeTab] || []).filter((item) => {
      const a = getAuction(item.auction_id); const p = a ? getProduct(a.product_id) : null;
      return matchesQuery(uiFilters.s14Search, item.order_id, item.auction_id, p && p.title, item.tracking_number);
    });
    const pageInfo = paginate(raw, "myPurchases", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">My Purchases</h1><p class="page-sub">Track won auction payments, dispatch transit, delivery confirmation, and invoices.</p></div></div>
      ${renderTabs("myPurchases", "myPurchases", [
        { id: "AWAITING_PAYMENT", label: "Awaiting Payment", count: byTab.AWAITING_PAYMENT.length },
        { id: "PROCESSING", label: "Processing", count: byTab.PROCESSING.length },
        { id: "SHIPPED", label: "Shipped", count: byTab.SHIPPED.length },
        { id: "DELIVERED", label: "Delivered", count: byTab.DELIVERED.length },
        { id: "COMPLETED", label: "Completed", count: byTab.COMPLETED.length },
        { id: "CANCELLED", label: "Cancelled", count: byTab.CANCELLED.length }
      ])}
      ${renderSearchBar("s14Search", "myPurchases", "Search order #, lot #, title, tracking...")}
      <div class="card table-wrap">
        ${activeTab === "AWAITING_PAYMENT" ? `
          <table><thead><tr><th>Lot</th><th>Hammer Price</th><th>Remaining Due</th><th>Deadline</th><th class="col-actions">Action</th></tr></thead><tbody>
            ${pageInfo.total === 0 ? `<tr><td colspan="5" class="muted-xs">No unpaid winning auctions.</td></tr>` : pageInfo.slice.map((r) => {
              const a = getAuction(r.auction_id); const p = a ? getProduct(a.product_id) : null;
              return `<tr><td><strong>#${r.auction_id} · ${esc(p ? p.title : "")}</strong></td><td class="num-cell">${Store.formatINR(r.final_payable_price)}</td><td class="num-cell"><strong>${Store.formatINR(r.remaining_payment)}</strong></td><td>${Store.formatDateTime(r.payment_deadline)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-primary" onclick="navigate('checkout', { auctionId: ${r.auction_id} })">Pay Remaining Amount →</button></td></tr>`;
            }).join("")}
          </tbody></table>
        ` : `
          <table><thead><tr><th>Order #</th><th>Product</th><th>Order Status</th><th>Courier / Tracking</th><th>Settlement</th><th class="col-actions">Action</th></tr></thead><tbody>
            ${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No orders in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map((o) => {
              const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
              return `<tr><td><strong>#${o.order_id}</strong></td><td>${esc(p ? p.title : `Lot #${o.auction_id}`)}<div class="muted-xs">${Store.formatINR(o.order_amount)}</div></td><td>${statusPill(o.order_status)}</td><td>${esc(o.courier_name || "Awaiting dispatch")}<div class="muted-xs">${esc(o.tracking_number || "")}</div></td><td>${statusPill(o.settlement_status)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('purchase-detail', { orderId: ${o.order_id} })">View Order Details →</button></td></tr>`;
            }).join("")}
          </tbody></table>
        `}
        ${renderPagination("myPurchases", pageInfo)}
      </div>
    `;
  }

  function renderPurchaseDetail() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const o = st.orders.find((x) => x.order_id === Number(st.selectedOrderId));
    if (!o) return `<div class="empty-state">Order not found.</div>`;
    const a = getAuction(o.auction_id);
    const p = a ? getProduct(a.product_id) : null;
    const seller = getUser(o.seller_id);
    const res = getResultForAuction(o.auction_id);
    const inv = st.invoices.find((i) => i.invoice_number.includes(`${o.order_id}B`) || st.transactions.some((t) => t.order_id === o.order_id && t.transaction_id === i.transaction_id && i.invoice_type === "BUYER_PURCHASE"));
    const disp = st.disputes.find((d) => d.order_id === o.order_id);

    const timeline = [
      { title: "Winner Checkout Paid", time: res ? Store.formatDateTime(res.declared_at) : "", desc: `Total ${Store.formatINR(o.order_amount)} confirmed.`, tone: "done" },
      o.dispatch_date ? { title: `Dispatched via ${o.courier_name}`, time: Store.formatDateTime(o.dispatch_date), desc: `Tracking #${o.tracking_number} · Buyer responsible for transit.`, tone: "done" } : { title: "Awaiting Seller Dispatch", desc: "Seller prepares insured parcel.", tone: "warn" },
      o.delivery_confirmed_at ? { title: "Delivery Confirmed by Buyer", time: Store.formatDateTime(o.delivery_confirmed_at), desc: `Proof: ${o.delivery_proof || "Digital POD"}`, tone: "done" } : { title: "Delivery Receipt Pending", tone: "warn" }
    ];

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "My Purchases", screen: "my-purchases" }, { label: `Order #${o.order_id}` }], "my-purchases")}
      <div class="page-head"><div><h1 class="page-title">Order #${o.order_id} · ${esc(p ? p.title : `Lot #${o.auction_id}`)}</h1><p class="page-sub">Seller: ${esc(seller ? `${seller.legal_first_name} ${seller.legal_last_name}` : "")} · Destination: ${esc(o.shipping_address)}</p></div><div class="btn-row">${statusPill(o.order_status)}${statusPill(o.settlement_status)}</div></div>
      ${renderOrderProgress(o)}

      <div class="grid-2">
        <div class="card">
          <h3>Payment, Shipping &amp; Invoice</h3>
          <div class="kv-list" style="margin:12px 0">
            <div class="kv-item"><span class="kv-label">Order Amount</span><span class="kv-val">${Store.formatINR(o.order_amount)}</span></div>
            <div class="kv-item"><span class="kv-label">Seller</span><span class="kv-val">${esc(seller ? `${seller.legal_first_name} ${seller.legal_last_name}` : "—")}</span></div>
            <div class="kv-item"><span class="kv-label">Courier &amp; Tracking</span><span class="kv-val">${esc(o.courier_name || "Pending")} ${o.tracking_number ? `(${esc(o.tracking_number)})` : ""}</span></div>
            <div class="kv-item"><span class="kv-label">Dispatch Proof</span><span class="kv-val">${esc(o.shipping_proof || "—")}</span></div>
          </div>
          <div class="btn-row">
            ${inv ? `<button type="button" class="btn btn-sm btn-secondary" onclick="viewInvoiceModal(${inv.invoice_id})">Download Invoice (${esc(inv.invoice_number)})</button>` : ""}
            ${disp ? `<button type="button" class="btn btn-sm btn-outline" onclick="navigate('dispute-detail', { disputeId: ${disp.dispute_id} })">View Dispute #${disp.dispute_id}</button>` : ""}
          </div>
        </div>

        <div class="card">
          <h3>Delivery Timeline &amp; Buyer Actions</h3>
          ${(() => { const insp = VB.getInspectionStatus(o); return insp.inWindow ? `<div class="notice notice-blue" style="margin-bottom:10px"><span><strong>Post-Delivery Inspection Window:</strong> ${insp.hoursRemaining}h remaining (${insp.hours}h configured policy).</span></div>` : ""; })()}
          ${renderTimeline(timeline)}
          ${["DISPATCHED", "DELIVERED"].includes(o.order_status) && !o.delivery_confirmed_at ? `
            <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
              <div class="field" style="margin-bottom:8px"><label>Delivery Proof Filename (Optional)</label><input id="buyerPodInput_${o.order_id}" placeholder="Signed_POD_Receipt.jpg" /></div>
              <div class="btn-row">
                <button type="button" class="btn btn-green" onclick="withSubmitLock(this, 'deliv_${o.order_id}', () => confirmBuyerDelivery(${o.order_id}))">Confirm Delivery</button>
                ${(() => { const dc = VB.validateDisputeEligibility("ORDER", o.order_id, u); return disp ? `<button type="button" class="btn btn-outline" onclick="navigate('dispute-detail', { disputeId: ${disp.dispute_id} })">View Dispute #${disp.dispute_id}</button>` : dc.eligible ? `<button type="button" class="btn btn-danger" onclick="openRaiseDisputeModal('ORDER', ${o.order_id})">Raise Dispute</button>` : ""; })()}
              </div>
            </div>
          ` : (() => { const dc = VB.validateDisputeEligibility("ORDER", o.order_id, u); return disp ? `<div style="margin-top:12px"><button type="button" class="btn btn-sm btn-outline" onclick="navigate('dispute-detail', { disputeId: ${disp.dispute_id} })">View Dispute #${disp.dispute_id}</button></div>` : dc.eligible ? `<div style="margin-top:12px"><button type="button" class="btn btn-sm btn-danger" onclick="openRaiseDisputeModal('ORDER', ${o.order_id})">Raise Dispute</button></div>` : ""; })()}
        </div>
      </div>
    `;
  }

  global.confirmBuyerDelivery = function (orderId) {
    const st = getState();
    const o = st.orders.find((x) => x.order_id === orderId);
    if (!o) return;
    const inp = document.getElementById(`buyerPodInput_${orderId}`);
    if (inp && inp.value.trim()) o.delivery_proof = inp.value.trim();
    o.order_status = "CONFIRMED";
    o.delivery_date = o.delivery_date || new Date().toISOString();
    o.delivery_confirmed_at = new Date().toISOString();
    const hasOpen = st.disputes.some((d) => d.order_id === o.order_id && !VB.isDisputeClosedStatus(d.status));
    if (!hasOpen && o.settlement_status !== "SETTLED") {
      releaseOrderSettlement(o, true);
    }
    addAudit("Buyer", "CONFIRM_DELIVERY", `Order #${o.order_id}`);
    persist();
    toast(`Delivery confirmed for Order #${o.order_id}!`, "success");
    VB.renderAll();
  };

  // ==========================================================
  // 3. SELLING: PRODUCT REQUESTS, 4-STEP WIZARD, REQUEST DETAIL
  // ==========================================================
  function renderProductRequests() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const mine = st.product_requests.filter((r) => r.seller_id === u.user_id);
    const grouped = { DRAFTS: [], UNDER_REVIEW: [], ACTION_REQUIRED: [], APPROVED: [], REJECTED: [], WITHDRAWN: [] };
    mine.forEach((r) => {
      const ds = getRequestDisplayStatus(r);
      if (grouped[ds.bucket]) grouped[ds.bucket].push(r);
    });
    const activeTab = getTab("productRequests", "ACTION_REQUIRED");
    const filtered = (grouped[activeTab] || []).filter((r) => {
      const p = getProduct(r.product_id);
      return matchesQuery(uiFilters.s18Search, r.request_id, p && p.title, p && p.brand, getRequestDisplayStatus(r).label);
    });
    const pageInfo = paginate(filtered, "productRequests", 6);

    return `
      <div class="page-head">
        <div><h1 class="page-title">Product Requests</h1><p class="page-sub">Manage consignments, track admin/third-party verification, respond to remarks &amp; accept valuations.</p></div>
        <button type="button" class="btn btn-primary" onclick="startFreshWizard()">+ Create New Request</button>
      </div>
      ${renderTabs("productRequests", "productRequests", [
        { id: "DRAFTS", label: "Drafts", count: grouped.DRAFTS.length },
        { id: "UNDER_REVIEW", label: "Under Review", count: grouped.UNDER_REVIEW.length },
        { id: "ACTION_REQUIRED", label: "Action Required", count: grouped.ACTION_REQUIRED.length },
        { id: "APPROVED", label: "Approved", count: grouped.APPROVED.length },
        { id: "REJECTED", label: "Rejected", count: grouped.REJECTED.length },
        { id: "WITHDRAWN", label: "Withdrawn", count: grouped.WITHDRAWN.length }
      ])}
      ${renderSearchBar("s18Search", "productRequests", "Search request #, title, brand, status...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Req #</th><th>Product</th><th>Status</th><th>Est. Valuation / Notes</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="5" class="muted-xs">No requests in this tab.</td></tr>` : pageInfo.slice.map((r) => {
            const p = getProduct(r.product_id);
            const ds = getRequestDisplayStatus(r);
            return `<tr><td><strong>#${r.request_id}</strong></td><td><strong>${esc(p ? p.title : "")}</strong><div class="muted-xs">${esc(r.auction_configuration ? r.auction_configuration.auction_type : "")}</div></td><td><span class="pill ${ds.pill}">${esc(ds.label)}</span></td><td class="muted-xs">${r.estimated_min_price ? `${Store.formatINR(r.estimated_min_price)}–${Store.formatINR(r.estimated_max_price)}` : esc(r.admin_remarks || "—")}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('request-detail', { requestId: ${r.request_id} })">View Request →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("productRequests", pageInfo)}
      </div>
    `;
  }

  global.startFreshWizard = function () {
    const st = getState();
    st.editingRequestId = null;
    st.wizardStep = 1;
    if (st.draftRequest) st.draftRequest.selected_expert_id = null;
    navigate("request-new");
  };

  global.editDraftInWizard = function (requestId) {
    const st = getState();
    const r = st.product_requests.find((x) => x.request_id === requestId);
    const p = r ? getProduct(r.product_id) : null;
    if (!r || !p) return;
    st.editingRequestId = r.request_id;
    st.draftRequest = {
      title: p.title, brand: p.brand, serial_number: p.serial_number, category_id: p.category_id,
      condition: p.condition, description: p.description, address_id: p.address_id,
      photos: [...(p.photos || [])], photo_previews: [], videos: [...(p.videos || [])],
      documents_list: [...(r.documents_list || [])],
      auction_type: r.auction_configuration.auction_type,
      expected_price: r.expected_price, base_price: r.auction_configuration.base_price,
      reserve_price: r.auction_configuration.reserve_price, entry_fee: r.auction_configuration.entry_fee,
      security_deposit_percentage: r.auction_configuration.security_deposit_percentage,
      buy_now_enabled: !!r.auction_configuration.buy_now_enabled, buy_now_price: r.auction_configuration.buy_now_price || 0,
      minimum_bid_increment: r.auction_configuration.minimum_bid_increment, maximum_bid_limit: r.auction_configuration.maximum_bid_limit,
      payment_deadline_hours: r.auction_configuration.payment_deadline_hours, dispute_period_hours: r.auction_configuration.dispute_period_hours,
      anti_sniping_seconds: r.auction_configuration.anti_sniping_seconds, extending_seconds: r.auction_configuration.extending_seconds,
      proxy_bidding_enabled: !!r.auction_configuration.proxy_bidding_enabled,
      anti_sniping_enabled: !!r.auction_configuration.anti_sniping_enabled,
      auto_price_reduction: !!r.auction_configuration.auto_price_reduction, price_reduction_percent: 5
    };
    st.wizardStep = 1;
    navigate("request-new");
  };

  function captureWizardInputs() {
    const st = getState();
    const d = st.draftRequest;
    const val = (id) => { const el = document.getElementById(id); return el ? el.value : undefined; };
    const chk = (id) => { const el = document.getElementById(id); return el ? el.checked : undefined; };
    if (val("wizTitle")) d.title = val("wizTitle");
    if (val("wizBrand")) d.brand = val("wizBrand");
    if (val("wizSerial")) d.serial_number = val("wizSerial");
    if (val("wizCat")) {
      const nextCat = Number(val("wizCat"));
      if (d.category_id !== nextCat) d.selected_expert_id = null;
      d.category_id = nextCat;
    }
    if (typeof document !== "undefined" && typeof document.querySelector === "function") {
      const expEl = document.querySelector('input[name="wizExpert"]:checked');
      if (expEl) d.selected_expert_id = expEl.value ? Number(expEl.value) : null;
    }
    if (val("wizCond")) d.condition = val("wizCond");
    if (val("wizDesc")) d.description = val("wizDesc");
    if (val("wizType")) d.auction_type = val("wizType");
    if (val("wizExpected")) d.expected_price = Number(val("wizExpected"));
    if (val("wizBase")) d.base_price = Number(val("wizBase"));
    if (val("wizReserve")) d.reserve_price = Number(val("wizReserve"));
    if (val("wizEntry") !== undefined && val("wizEntry") !== "") d.entry_fee = Number(val("wizEntry"));
    if (val("wizDepositPct")) d.security_deposit_percentage = Number(val("wizDepositPct"));
    if (val("wizMinInc")) d.minimum_bid_increment = Number(val("wizMinInc"));
    if (val("wizMaxBid")) d.maximum_bid_limit = Number(val("wizMaxBid"));
    if (val("wizPayHrs")) d.payment_deadline_hours = Number(val("wizPayHrs"));
    if (val("wizDispHrs")) d.dispute_period_hours = Number(val("wizDispHrs"));
    if (chk("wizBuyNowEn") !== undefined) d.buy_now_enabled = chk("wizBuyNowEn");
    if (val("wizBuyNowPrice") !== undefined) d.buy_now_price = Number(val("wizBuyNowPrice"));
    if (chk("wizProxyEn") !== undefined) d.proxy_bidding_enabled = chk("wizProxyEn");
    if (chk("wizAntiEn") !== undefined) d.anti_sniping_enabled = chk("wizAntiEn");
    if (val("wizAntiSec") !== undefined) d.anti_sniping_seconds = Number(val("wizAntiSec"));
    if (val("wizExtSec") !== undefined) d.extending_seconds = Number(val("wizExtSec"));
    if (chk("wizAutoRedEn") !== undefined) d.auto_price_reduction = chk("wizAutoRedEn");
    if (val("wizAutoRedPct") !== undefined) d.price_reduction_percent = Number(val("wizAutoRedPct"));
    persist();
  }

  global.setWizardStep = function (stepNum) {
    captureWizardInputs();
    getState().wizardStep = stepNum;
    persist();
    VB.renderScreenOnly();
  };

  global.addWizardDocument = function () {
    const d = getState().draftRequest;
    const t = (document.getElementById("newDocType") || {}).value || "Supporting Document";
    const f = (document.getElementById("newDocFile") || {}).value || `doc_${Date.now()}.pdf`;
    d.documents_list.push({ doc_id: Store.nextId(d.documents_list, "doc_id"), doc_type: t, file_name: f.trim(), size_label: "480 KB" });
    persist();
    VB.renderScreenOnly();
  };

  global.removeWizardDocument = function (docId) {
    const d = getState().draftRequest;
    d.documents_list = d.documents_list.filter((x) => x.doc_id !== docId);
    persist();
    VB.renderScreenOnly();
  };

  function renderRequestNew() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const d = st.draftRequest;
    const step = st.wizardStep || 1;
    const isBuyOnly = d.auction_type === "Buy Now";
    const isSealed = d.auction_type === "First-price sealed" || d.auction_type === "Second-price sealed";
    const availCats = st.categories.filter((c) => c.is_active || c.category_id === Number(d.category_id));
    const selectedCat = getCategory(d.category_id) || availCats[0] || null;
    const catComm = (selectedCat && selectedCat.commission_percentage !== null && selectedCat.commission_percentage !== undefined && selectedCat.commission_percentage !== "")
      ? Number(selectedCat.commission_percentage)
      : st.platform_settings.default_commission_percentage;

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "Product Requests", screen: "product-requests" }, { label: st.editingRequestId ? `Edit Draft #${st.editingRequestId}` : "Create New Request" }], "product-requests")}
      <div class="page-head"><div><h1 class="page-title">Consign an Item for Auction</h1><p class="page-sub">Start &amp; End Time are unlocked strictly after Admin verification &amp; valuation acceptance.</p></div></div>

      <div class="stepper">
        ${[
          { n: 1, label: "1. Basic Product Info" },
          { n: 2, label: "2. Photos, Video & Documents" },
          { n: 3, label: "3. Auction Type & Rules" },
          { n: 4, label: "4. Review & Submit" }
        ].map((s) => `<button type="button" class="step-tab ${step === s.n ? "active" : ""}" onclick="setWizardStep(${s.n})">${esc(s.label)}</button>`).join("")}
      </div>

      <div class="card form-shell">
        ${step === 1 ? `
          <h3>Step 1 — Basic Product Information</h3>
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>Item Title</label><input id="wizTitle" value="${esc(d.title)}" placeholder="e.g. 1969 Zenith El Primero A386" /></div>
            <div class="field"><label>Brand / Maker</label><input id="wizBrand" value="${esc(d.brand)}" placeholder="Zenith" /></div>
            <div class="field"><label>Serial / Archive Reference</label><input id="wizSerial" value="${esc(d.serial_number)}" placeholder="SN-386-001" /></div>
            <div class="field"><label>Category</label><select id="wizCat" onchange="captureWizardInputs(); VB.renderScreenOnly()">${availCats.map((c) => `<option value="${c.category_id}" ${d.category_id == c.category_id ? "selected" : ""}>${esc(c.category_name)}</option>`).join("")}</select>${selectedCat ? `<span class="muted-xs">Commission: <strong>${catComm}%</strong> · Third-Party Verification: <strong>${selectedCat.third_party_required ? "Required" : "Optional"}</strong></span>` : ""}</div>
            <div class="field"><label>Condition</label><select id="wizCond"><option value="MINT" ${d.condition === "MINT" ? "selected" : ""}>MINT</option><option value="USED" ${d.condition === "USED" ? "selected" : ""}>USED</option></select></div>
            <div class="field"><label>Item Description &amp; Provenance</label><textarea id="wizDesc">${esc(d.description)}</textarea></div>
          </div>
          <div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-primary" onclick="setWizardStep(2)">Next: Media &amp; Docs →</button></div>
        ` : step === 2 ? `
          <h3>Step 2 — Photos, Videos, Certificates &amp; Multiple Documents</h3>
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>Product Photos (comma-separated or upload)</label><input value="${esc(d.photos.join(", "))}" onchange="VB.getState().draftRequest.photos=this.value.split(',').map(x=>x.trim()).filter(Boolean); VB.persist()" /></div>
            <div class="field"><label>Condition / Running Video</label><input value="${esc(d.videos.join(", "))}" onchange="VB.getState().draftRequest.videos=this.value.split(',').map(x=>x.trim()).filter(Boolean); VB.persist()" /></div>
          </div>
          <div style="margin-top:14px">
            <strong>Uploaded Supporting Documents (${d.documents_list.length})</strong>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">
              ${d.documents_list.map((doc) => `<div class="doc-row"><div><strong>${esc(doc.doc_type)}</strong> · ${esc(doc.file_name)} <span class="muted-xs">(${esc(doc.size_label)})</span></div><button type="button" class="btn btn-sm btn-ghost" onclick="removeWizardDocument(${doc.doc_id})">Remove</button></div>`).join("")}
            </div>
            <div class="btn-row" style="margin-top:10px">
              <select id="newDocType" style="max-width:210px"><option>Ownership Invoice</option><option>Authenticity Certificate</option><option>Service Record</option><option>Customs / Import Form</option></select>
              <input id="newDocFile" placeholder="certificate_scan.pdf" style="max-width:240px" />
              <button type="button" class="btn btn-sm" onclick="addWizardDocument()">+ Attach Document</button>
            </div>
          </div>
          <div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-secondary" onclick="setWizardStep(1)">← Prev</button><button type="button" class="btn btn-primary" onclick="setWizardStep(3)">Next: Auction Config →</button></div>
        ` : step === 3 ? `
          <h3>Step 3 — Auction Type, Pricing &amp; Feature Toggles</h3>
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>Auction Format</label><select id="wizType" onchange="setWizardStep(3)"><option ${d.auction_type === "Open-bid" ? "selected" : ""}>Open-bid</option><option ${d.auction_type === "First-price sealed" ? "selected" : ""}>First-price sealed</option><option ${d.auction_type === "Second-price sealed" ? "selected" : ""}>Second-price sealed</option><option ${d.auction_type === "Buy Now" ? "selected" : ""}>Buy Now</option></select></div>
            <div class="field"><label>Expected Price (₹)</label><input type="number" id="wizExpected" value="${d.expected_price}" /></div>
            ${!isBuyOnly ? `<div class="field"><label>Starting / Base Price (₹)</label><input type="number" id="wizBase" value="${d.base_price}" /></div>
            <div class="field"><label>Reserve Minimum (₹)</label><input type="number" id="wizReserve" value="${d.reserve_price}" /></div>` : ""}
            <div class="field"><label>Security Deposit (%)</label><input type="number" id="wizDepositPct" value="${d.security_deposit_percentage}" /></div>
            <div class="field"><label>Entry Fee (₹)</label><input type="number" id="wizEntry" value="${d.entry_fee}" /></div>
            ${d.auction_type === "Open-bid" ? `<div class="field"><label>Minimum Bid Increment (₹)</label><input type="number" id="wizMinInc" value="${d.minimum_bid_increment}" /></div><div class="field"><label>Maximum Bid Cap (₹)</label><input type="number" id="wizMaxBid" value="${d.maximum_bid_limit}" /></div>` : ""}
            <div class="field"><label>Payment Deadline (Hours)</label><input type="number" id="wizPayHrs" value="${d.payment_deadline_hours}" /></div>
            <div class="field"><label>Dispute Window (Hours)</label><input type="number" id="wizDispHrs" value="${d.dispute_period_hours}" /></div>
          </div>

          <div class="notice notice-slate" style="margin-top:14px;flex-direction:column;align-items:flex-start;gap:10px">
            <strong>Conditional Auction Features (Only reveals enabled settings):</strong>
            <label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="checkbox" id="wizBuyNowEn" ${d.buy_now_enabled || isBuyOnly ? "checked" : ""} onchange="setWizardStep(3)" /> <strong>Enable Buy Now Option</strong> <span class="muted-xs">(Buyers can skip bidding and purchase immediately at a fixed price)</span></label>
            ${d.buy_now_enabled || isBuyOnly ? `<div class="field" style="max-width:260px"><label>Buy Now Fixed Price (₹)</label><input type="number" id="wizBuyNowPrice" value="${d.buy_now_price}" /></div>` : ""}

            ${!isSealed && !isBuyOnly ? `<label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="checkbox" id="wizProxyEn" ${d.proxy_bidding_enabled ? "checked" : ""} onchange="setWizardStep(3)" /> <strong>Enable Auto-Proxy Bidding</strong> <span class="muted-xs">(System automatically bids up to a participant's secret maximum ceiling)</span></label>` : ""}

            ${!isBuyOnly ? `<label style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="checkbox" id="wizAntiEn" ${d.anti_sniping_enabled ? "checked" : ""} onchange="setWizardStep(3)" /> <strong>Enable Anti-Sniping Extension</strong> <span class="muted-xs">(Automatically extends closing countdown when a bid is placed near expiry)</span></label>
            ${d.anti_sniping_enabled ? `<div class="form-grid" style="width:100%"><div class="field"><label>Trigger Threshold (Sec)</label><input type="number" id="wizAntiSec" value="${d.anti_sniping_seconds}" /></div><div class="field"><label>Extension Duration (Sec)</label><input type="number" id="wizExtSec" value="${d.extending_seconds}" /></div></div>` : ""}` : ""}

            ${d.auction_type === "Open-bid" ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="wizAutoRedEn" ${d.auto_price_reduction ? "checked" : ""} onchange="setWizardStep(3)" /> Enable Auto Price Reduction if Unsold</label>
            ${d.auto_price_reduction ? `<div class="field" style="max-width:260px"><label>Reduction Percentage (%)</label><input type="number" id="wizAutoRedPct" value="${d.price_reduction_percent}" /></div>` : ""}` : ""}
          </div>
          <div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-secondary" onclick="setWizardStep(2)">← Prev</button><button type="button" class="btn btn-primary" onclick="setWizardStep(4)">Review &amp; Submit →</button></div>
        ` : `
          <h3>Step 4 — Review, Select Expert &amp; Submit Consignment</h3>
          <div class="kv-list" style="margin:12px 0">
            <div class="kv-item"><span class="kv-label">Product</span><span class="kv-val">${esc(d.title || "Untitled Collectible")} (${esc(d.brand || "—")})</span></div>
            <div class="kv-item"><span class="kv-label">Category</span><span class="kv-val">${esc(selectedCat ? selectedCat.category_name : "—")}</span></div>
            <div class="kv-item"><span class="kv-label">Auction Type</span><span class="kv-val">${esc(d.auction_type)}</span></div>
            <div class="kv-item"><span class="kv-label">Reserve / Expected</span><span class="kv-val">${Store.formatINR(d.reserve_price)} / ${Store.formatINR(d.expected_price)}</span></div>
            <div class="kv-item"><span class="kv-label">Attachments</span><span class="kv-val">${d.photos.length} photos · ${d.documents_list.length} documents</span></div>
          </div>
          ${(() => {
            const step4Experts = VB.suggestExpertsForCriteria(d.category_id);
            return `
              <div style="margin:14px 0;padding:14px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface-alt)">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
                  <strong>Select Third-Party Expert (Immediate — No Admin Review Needed)</strong>
                  <span class="pill pill-blue">${step4Experts.length} Matching Available</span>
                </div>
                ${step4Experts.length === 0 ? `<div class="notice notice-amber"><span>No active available experts match this category right now. You can still submit and choose an expert once one becomes available.</span></div>` : `
                  <div style="display:flex;flex-direction:column;gap:8px">
                    ${step4Experts.map((e) => `
                      <label class="action-queue-item priority-info" style="cursor:pointer;margin:0">
                        <div style="display:flex;align-items:flex-start;gap:10px">
                          <input type="radio" name="wizExpert" value="${e.expert_id}" ${Number(d.selected_expert_id) === e.expert_id ? "checked" : ""} onchange="VB.getState().draftRequest.selected_expert_id=${e.expert_id}; VB.persist()" style="margin-top:3px" />
                          <div>
                            <strong>${esc(e.name)}</strong> <span class="pill pill-green">Available</span> <span class="pill pill-gray">${Number(e.experience_years || 0)} yrs exp</span>
                            <div class="muted-xs" style="margin-top:2px">${esc(e.qualifications)}</div>
                          </div>
                        </div>
                      </label>
                    `).join("")}
                    <label class="action-queue-item" style="cursor:pointer;margin:0">
                      <div style="display:flex;align-items:center;gap:10px">
                        <input type="radio" name="wizExpert" value="" ${!d.selected_expert_id ? "checked" : ""} onchange="VB.getState().draftRequest.selected_expert_id=null; VB.persist()" />
                        <span class="muted-xs">Pick expert right after submitting (on Request Details screen)</span>
                      </div>
                    </label>
                  </div>
                `}
              </div>
            `;
          })()}
          <div class="notice notice-blue" style="margin-bottom:14px"><span><strong>Workflow Order:</strong> Submit Product &amp; immediately select a category expert (no initial Admin review required) → Expert reviews via secure email link → Accept valuation to auto-approve &amp; configure auction.</span></div>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary" onclick="setWizardStep(3)">← Edit Config</button>
            <button type="button" class="btn btn-outline" onclick="withSubmitLock(this, 'wiz_draft', () => saveWizardRequest('DRAFT'))">Save as Draft</button>
            <button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'wiz_submit', () => saveWizardRequest('SUBMITTED'))">${d.selected_expert_id ? "Submit &amp; Send to Selected Expert →" : "Submit &amp; Select Expert →"}</button>
          </div>
        `}
      </div>
    `;
  }

  global.saveWizardRequest = function (targetStatus) {
    captureWizardInputs();
    const st = getState();
    const u = currentUser();
    const d = st.draftRequest;
    if (!u) return;
    if (!d.title.trim()) { toast("Enter an item title in Step 1.", "warn"); setWizardStep(1); return; }

    // Prevent bypassing product cooldown or duplicate active auction via serial number
    const cleanSerial = (d.serial_number || "").trim().toLowerCase();
    if (cleanSerial && !st.editingRequestId) {
      const dupProd = st.products.find((pr) => pr.seller_id === u.user_id && (pr.serial_number || "").trim().toLowerCase() === cleanSerial);
      if (dupProd) {
        const cd = VB.getProductCooldown(dupProd.product_id);
        if (cd.active) { toast(`Cooldown active for serial ${d.serial_number}: ${cd.remainingText} remaining.`, "error"); return; }
        if (VB.getActiveAuctionsForProduct(dupProd.product_id).length > 0) { toast(`An active auction already exists for serial ${d.serial_number}.`, "error"); return; }
      }
    }

    const isSubmit = targetStatus !== "DRAFT";
    let req = st.editingRequestId ? st.product_requests.find((x) => x.request_id === st.editingRequestId) : null;
    if (req) {
      const prod = getProduct(req.product_id);
      if (prod) {
        Object.assign(prod, { title: d.title, brand: d.brand, serial_number: d.serial_number, category_id: d.category_id, condition: d.condition, description: d.description, photos: [...d.photos], videos: [...d.videos], verification_status: isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT" });
      }
      req.documents_list = [...d.documents_list];
      req.auction_configuration = { auction_type: d.auction_type, base_price: d.base_price, reserve_price: d.reserve_price, entry_fee: d.entry_fee, security_deposit_percentage: d.security_deposit_percentage, buy_now_enabled: d.buy_now_enabled, buy_now_price: d.buy_now_price, minimum_bid_increment: d.minimum_bid_increment, maximum_bid_limit: d.maximum_bid_limit, payment_deadline_hours: d.payment_deadline_hours, dispute_period_hours: d.dispute_period_hours, anti_sniping_seconds: d.anti_sniping_seconds, extending_seconds: d.extending_seconds, proxy_bidding_enabled: d.proxy_bidding_enabled, anti_sniping_enabled: d.anti_sniping_enabled, auto_price_reduction: d.auto_price_reduction };
      req.expected_price = d.expected_price;
      req.status = isSubmit ? "PENDING" : "DRAFT";
      req.verification_type = isSubmit ? "THIRD_PARTY" : "ADMIN";
      req.verification_stage = isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT";
      if (isSubmit) req.submitted_at = new Date().toISOString();
      req.submission_history.push({ version: req.submission_history.length + 1, action: isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT", at: new Date().toISOString(), remarks: isSubmit ? "Submitted directly for Seller third-party expert selection (no Admin pre-review)" : "Updated draft" });
    } else {
      const prodId = Store.nextId(st.products, "product_id");
      const addr = st.addresses.find((a) => a.user_id === u.user_id);
      st.products.unshift({ product_id: prodId, seller_id: u.user_id, category_id: d.category_id, address_id: addr ? addr.address_id : 1, title: d.title, brand: d.brand || "Heritage", serial_number: d.serial_number || `SN-${prodId}`, description: d.description || "Curated collector consignment.", condition: d.condition, photos: [...d.photos], videos: [...d.videos], certificates: d.documents_list.map((x) => x.doc_type), condition_report: isSubmit ? "Ready for third-party expert verification." : "Draft saved.", verification_status: isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT", custody_status: "WITH_SELLER", listed: false, unlist_remarks: "", unlist_history: [] });
      req = {
        request_id: Store.nextId(st.product_requests, "request_id"),
        product_id: prodId,
        seller_id: u.user_id,
        documents_detail: { product_photos: d.photos.join(", "), video_proof: d.videos.join(", "), ownership_invoice: (d.documents_list[0] || {}).file_name || "", authenticity_certificate: (d.documents_list[1] || {}).file_name || "" },
        documents_list: [...d.documents_list],
        documents: d.documents_list.map((x) => x.file_name),
        auction_configuration: { auction_type: d.auction_type, base_price: d.base_price, reserve_price: d.reserve_price, entry_fee: d.entry_fee, security_deposit_percentage: d.security_deposit_percentage, buy_now_enabled: d.buy_now_enabled, buy_now_price: d.buy_now_price, minimum_bid_increment: d.minimum_bid_increment, maximum_bid_limit: d.maximum_bid_limit, payment_deadline_hours: d.payment_deadline_hours, dispute_period_hours: d.dispute_period_hours, anti_sniping_seconds: d.anti_sniping_seconds, extending_seconds: d.extending_seconds, proxy_bidding_enabled: d.proxy_bidding_enabled, anti_sniping_enabled: d.anti_sniping_enabled, auto_price_reduction: d.auto_price_reduction },
        expected_price: d.expected_price, estimated_min_price: null, estimated_max_price: null, valuation_source: null,
        status: isSubmit ? "PENDING" : "DRAFT",
        verification_stage: isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT",
        verification_type: isSubmit ? "THIRD_PARTY" : "ADMIN",
        expert_info: null, expert_report: null,
        third_party_status: "PENDING", third_party_details: null, third_party_certificates: [], third_party_photos: [],
        verification_remarks: "", admin_remarks: "", rejection_reason: "", unlist_remarks: "", correction_fields: [],
        submission_history: [{ version: 1, action: isSubmit ? "PENDING_THIRD_PARTY_VERIFICATION" : "DRAFT", at: new Date().toISOString(), remarks: isSubmit ? "Submitted directly for Seller third-party expert selection (no Admin pre-review)" : "Saved as draft" }],
        remaining_resubmissions: st.platform_settings.max_product_resubmissions, valuation_status: "PENDING", appeal_justification: "",
        submitted_at: isSubmit ? new Date().toISOString() : null, reviewed_at: null
      };
      st.product_requests.unshift(req);
    }

    let assignedExpertName = "";
    if (isSubmit && d.selected_expert_id) {
      const assignRes = VB.assignExpertAndSendLink(req.request_id, d.selected_expert_id);
      if (assignRes.ok) assignedExpertName = assignRes.expert.name;
    }

    d.selected_expert_id = null;
    st.editingRequestId = null;
    persist();
    if (!isSubmit) {
      toast(`Draft #${req.request_id} saved.`, "success");
    } else if (assignedExpertName) {
      toast(`Request #${req.request_id} submitted & verification link sent to ${assignedExpertName}!`, "success");
    } else {
      toast(`Request #${req.request_id} created! Select an available expert below.`, "success");
    }
    navigate("request-detail", { requestId: req.request_id });
  };

  function renderRequestDetail() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const r = st.product_requests.find((x) => x.request_id === Number(st.selectedRequestId));
    if (!r) return `<div class="empty-state">Request not found.</div>`;
    const p = getProduct(r.product_id);
    const ns = normalizeRequestStatus(r);
    const ds = getRequestDisplayStatus(r);
    const rule = getRequestStatusRule(r);

    const timeline = (r.submission_history || []).map((h) => ({ title: h.action, time: Store.formatDateTime(h.at), desc: h.remarks, tone: h.action.includes("REJECT") || h.action === "WITHDRAWN" ? "danger" : h.action.includes("APPROVED") ? "done" : "warn" }));

    let actionBlock = "";
    if (ns === "DRAFT") {
      actionBlock = `<div class="btn-row"><button type="button" class="btn btn-primary" onclick="editDraftInWizard(${r.request_id})">Edit Draft</button><button type="button" class="btn btn-green" onclick="submitDraftDirectly(${r.request_id})">Submit Request</button><button type="button" class="btn btn-danger" onclick="confirmAction('deleteDraftRequest', [${r.request_id}], { title: 'Delete Draft #${r.request_id}', message: 'Permanently delete this draft product request?', confirmLabel: 'Delete Draft' })">Delete Draft</button></div>`;
    } else if (ns === "ADDITIONAL_EVIDENCE_REQUIRED") {
      const reqFields = r.correction_fields || [];
      actionBlock = `
        <div class="card" style="border-left:4px solid var(--amber)">
          <h3>Additional Evidence / Correction Required</h3>
          <p class="muted-xs prose-readable">${esc(r.admin_remarks || "Update Admin-flagged fields below. Remaining verified details are locked.")}</p>
          <div class="form-grid" style="margin-top:10px">
            ${CORRECTION_FIELD_DEFS.map((f) => {
              const allowed = reqFields.includes(f.key);
              const val = f.key === "serial_number" ? (p ? p.serial_number : "") : f.key === "description" ? (p ? p.description : "") : (r.documents_detail && r.documents_detail[f.key]) || "";
              return `<div class="field"><label>${esc(f.label)} ${allowed ? `<span class="pill pill-amber">Editable</span>` : `<span class="pill pill-gray">Locked</span>`}</label><input id="corr_${f.key}" value="${esc(val)}" ${allowed ? "" : "disabled"} /></div>`;
            }).join("")}
          </div>
          <div class="btn-row" style="margin-top:12px">
            <button type="button" class="btn btn-primary" onclick="resubmitCorrectedRequest(${r.request_id})">Submit Updated Evidence (${r.remaining_resubmissions} left)</button>
            <button type="button" class="btn btn-danger" onclick="confirmAction('withdrawProductRequest', [${r.request_id}], { title: 'Withdraw Request #${r.request_id}', message: 'Withdraw this request from verification? This cannot be undone.', confirmLabel: 'Withdraw Request' })">Withdraw</button>
          </div>
        </div>`;
    } else if (ns === "PENDING_THIRD_PARTY_VERIFICATION") {
      const matches = VB.suggestExpertsForRequest(r);
      actionBlock = `
        <div class="card" style="border-left:4px solid var(--primary)">
          <h3>Select an Available Third-Party Expert</h3>
          <p class="muted-xs prose-readable">Select an active, available third-party expert matching your product's category below. Upon selection, a secure verification link is sent directly to the expert's registered email.</p>
          ${matches.length === 0 ? `<div class="notice notice-amber" style="margin-top:10px"><span>No active available experts match this product category right now. Please contact Admin.</span></div>` : `
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
              ${matches.map((e) => `
                <div class="action-queue-item priority-info">
                  <div>
                    <strong>${esc(e.name)}</strong> <span class="pill pill-green">Available</span> <span class="pill pill-gray">${Number(e.experience_years || 0)} yrs exp</span>
                    <div class="muted-xs" style="margin-top:3px">${esc(e.qualifications)}</div>
                  </div>
                  <div class="btn-row">
                    <button type="button" class="btn btn-sm btn-primary" onclick="withSubmitLock(this, 'sel_exp_${r.request_id}', () => sellerSelectExpert(${r.request_id}, ${e.expert_id}))">Select Expert →</button>
                  </div>
                </div>
              `).join("")}
            </div>
          `}
          <div style="margin-top:10px"><button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('withdrawProductRequest', [${r.request_id}], { title: 'Withdraw Request #${r.request_id}', message: 'Withdraw this request from verification?', confirmLabel: 'Withdraw Request' })">Withdraw Request</button></div>
        </div>`;
    } else if (ns === "AWAITING_EXPERT_VERIFICATION") {
      const exp = r.expert_info;
      actionBlock = `
        <div class="card" style="border-left:4px solid var(--primary)">
          <h3>Awaiting Third-Party Expert Review</h3>
          <div class="notice notice-blue" style="margin:10px 0"><span><strong>Assigned Expert:</strong> ${esc(exp ? exp.name : "Verified Specialist")} (${exp ? `${exp.experience_years} yrs exp` : ""}). A private, time-limited verification link was dispatched directly to the expert's email address. For verification security, that link is not accessible to the seller.</span></div>
          <button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('withdrawProductRequest', [${r.request_id}], { title: 'Withdraw Request #${r.request_id}', message: 'Withdraw this request from verification?', confirmLabel: 'Withdraw Request' })">Withdraw Request</button>
        </div>`;
    } else if (ns === "AWAITING_SELLER_ACCEPTANCE") {
      const hasExp = r.estimated_min_price && r.estimated_max_price;
      actionBlock = `
        <div class="card" style="border-left:4px solid var(--green)">
          <h3>Expert Approved — Accept Valuation or Withdraw</h3>
          ${hasExp ? `<p style="margin:6px 0">Expert Estimated Market Price Range: <strong>${Store.formatINR(r.estimated_min_price)} – ${Store.formatINR(r.estimated_max_price)}</strong> <span class="muted-xs">(Provided by ${esc((r.expert_info && r.expert_info.name) || "Assigned Expert")})</span></p>` : `<p class="muted-xs">Expert valuation report pending.</p>`}
          ${r.expert_report ? `<div class="notice notice-slate" style="margin:8px 0"><span><strong>Expert Verification Remarks (${esc(r.expert_report.condition_grade)}):</strong> ${esc(r.expert_report.remarks || r.expert_report.authenticity_summary)}</span></div>` : ""}
          <div class="btn-row">
            ${hasExp ? `<button type="button" class="btn btn-green" onclick="withSubmitLock(this, 'acc_val_${r.request_id}', () => acceptRequestValuation(${r.request_id}))">Accept Expert Valuation &amp; Approve Product →</button>` : ""}
            <button type="button" class="btn btn-danger" onclick="confirmAction('withdrawProductRequest', [${r.request_id}], { title: 'Withdraw Request #${r.request_id}', message: 'Decline valuation and permanently withdraw this request?', confirmLabel: 'Withdraw Request' })">Withdraw Request</button>
          </div>
        </div>`;
    } else if (ns === "UNLISTED") {
      actionBlock = `<div class="notice notice-red" style="margin-bottom:12px"><span><strong>Unlisted by Admin:</strong> ${esc(r.unlist_remarks || (p && p.unlist_remarks) || r.admin_remarks || "Product unlisted due to policy or verification issue.")}</span></div>`;
    } else if (ns === "APPROVED") {
      actionBlock = `<div class="btn-row"><button type="button" class="btn btn-primary" onclick="openConfigureAuctionModal(${r.request_id})">Configure &amp; Schedule Auction →</button></div>`;
    } else if (ns === "REJECTED") {
      actionBlock = `
        ${r.rejection_reason ? `<div class="notice notice-red" style="margin-bottom:10px"><span><strong>Rejection Reason:</strong> ${esc(r.rejection_reason)}</span></div>` : ""}
        ${r.remaining_resubmissions > 0
          ? `<button type="button" class="btn btn-primary" onclick="editDraftInWizard(${r.request_id})">Revise &amp; Resubmit (${r.remaining_resubmissions} left)</button>`
          : `<div class="card"><div class="field"><label>Appeal Justification</label><textarea id="appealInput_${r.request_id}" placeholder="Provide supporting provenance justification..."></textarea></div><button type="button" class="btn btn-primary" style="margin-top:10px" onclick="submitAppealRequest(${r.request_id})">Submit Appeal</button></div>`}
      `;
    } else if (["SUBMITTED", "UNDER_ADMIN_REVIEW", "EXPERT_REPORT_SUBMITTED"].includes(ns)) {
      actionBlock = `<div class="btn-row"><button type="button" class="btn btn-danger" onclick="confirmAction('withdrawProductRequest', [${r.request_id}], { title: 'Withdraw Request #${r.request_id}', message: 'Withdraw this request from verification?', confirmLabel: 'Withdraw Request' })">Withdraw Request</button></div>`;
    }

    const expDone = !!r.expert_report;
    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "Product Requests", screen: "product-requests" }, { label: `Request #${r.request_id}` }], "product-requests")}
      <div class="page-head"><div><h1 class="page-title">Request #${r.request_id} · ${esc(p ? p.title : "")}</h1><p class="page-sub">Serial: ${esc(p ? p.serial_number : "—")} · Remaining Resubmissions: ${r.remaining_resubmissions}</p></div><span class="pill ${ds.pill}">${esc(ds.label)}</span></div>
      ${renderRuleBanner(rule)}
      <div class="pipeline-strip">
        <div class="pipeline-step done">1. Request Submitted</div>
        <div class="pipeline-step ${r.expert_info ? "done" : ns === "PENDING_THIRD_PARTY_VERIFICATION" ? "active" : ""}">2. Select Expert &amp; Email Link</div>
        <div class="pipeline-step ${expDone ? "done" : r.expert_info ? "active" : ""}">3. Expert Decision &amp; Valuation</div>
        <div class="pipeline-step ${ns === "APPROVED" ? "done" : ns === "AWAITING_SELLER_ACCEPTANCE" ? "active" : ""}">4. Seller Accept → Auto-Approved</div>
      </div>
      ${actionBlock}

      <div class="grid-2" style="align-items:start">
        <div class="source-panel source-panel-seller">
          <div class="source-panel-head">
            <div><span class="source-badge-seller">Added by Seller</span><h3 style="margin-top:6px">Your Product &amp; Pricing Setup</h3></div>
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-label">Preferred Starting / Reserve</span><span class="kv-val">${Store.formatINR(r.auction_configuration.base_price)} / ${Store.formatINR(r.auction_configuration.reserve_price)}</span></div>
            <div class="kv-item"><span class="kv-label">Admin Remarks</span><span class="kv-val">${esc(r.admin_remarks || "None")}</span></div>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Seller Submitted Documents (${(r.documents_list || []).length})</div>
            <div style="display:flex;flex-direction:column;gap:5px">${(r.documents_list || []).map((doc) => `<div class="doc-row"><span>${esc(doc.doc_type)}</span><span class="pill pill-blue">${esc(doc.file_name)}</span></div>`).join("") || `<div class="muted-xs">No documents added yet.</div>`}</div>
          </div>
        </div>

        <div class="source-panel source-panel-expert">
          <div class="source-panel-head">
            <div><span class="source-badge-expert">Third-Party Expert Verification</span><h3 style="margin-top:6px">Expert Decision &amp; Valuation</h3></div>
            ${expDone ? statusPill(r.expert_report.decision || "APPROVED") : `<span class="pill pill-amber">Pending</span>`}
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-label">Assigned Expert</span><span class="kv-val">${r.expert_info ? `${esc(r.expert_info.name)} (${r.expert_info.experience_years || 0} yrs exp)` : "Not assigned yet"}</span></div>
            <div class="kv-item"><span class="kv-label">Expert Estimated Value</span><span class="kv-val">${r.estimated_min_price && r.estimated_max_price ? `${Store.formatINR(r.estimated_min_price)}–${Store.formatINR(r.estimated_max_price)}` : "Unavailable until expert approves"}</span></div>
          </div>
          ${r.expert_report ? `<div class="notice notice-slate" style="margin-top:10px"><span><strong>Expert Remarks:</strong> ${esc(r.expert_report.remarks || r.expert_report.authenticity_summary)}</span></div>` : ""}
          <details style="margin-top:12px" open>
            <summary>Verification History</summary>
            <div style="margin-top:8px">${renderTimeline(timeline)}</div>
          </details>
        </div>
      </div>
    `;
  }

  global.sellerSelectExpert = function (reqId, expertId) {
    const out = VB.assignExpertAndSendLink(reqId, expertId);
    if (!out.ok) { toast(out.reason, "error"); return; }
    toast(`Expert ${out.expert.name} selected! Verification link sent directly to the expert's registered email.`, "success");
    VB.renderAll();
  };

  global.submitDraftDirectly = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r) return;
    const p = getProduct(r.product_id);
    r.status = "PENDING";
    r.verification_type = "THIRD_PARTY";
    r.verification_stage = "PENDING_THIRD_PARTY_VERIFICATION";
    r.submitted_at = new Date().toISOString();
    if (p) p.verification_status = "PENDING_THIRD_PARTY_VERIFICATION";
    r.submission_history.push({ version: r.submission_history.length + 1, action: "PENDING_THIRD_PARTY_VERIFICATION", at: new Date().toISOString(), remarks: "Submitted directly for Seller third-party expert selection (no Admin pre-review)" });
    persist(); toast(`Request #${reqId} submitted! Select an available expert below.`, "success"); VB.renderAll();
  };

  global.deleteDraftRequest = function (reqId) {
    const st = getState();
    st.product_requests = st.product_requests.filter((x) => x.request_id !== reqId);
    persist(); toast(`Draft #${reqId} deleted.`); navigate("product-requests");
  };

  global.resubmitCorrectedRequest = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r) return;
    const p = getProduct(r.product_id);
    (r.correction_fields || []).forEach((key) => {
      const v = (document.getElementById(`corr_${key}`) || {}).value;
      if (v !== undefined) {
        if (key === "serial_number" && p) p.serial_number = v;
        else if (key === "description" && p) p.description = v;
        else r.documents_detail[key] = v;
      }
    });
    r.status = "SUBMITTED"; r.verification_stage = "DOCUMENT_REVIEW"; r.remaining_resubmissions = Math.max(0, r.remaining_resubmissions - 1);
    r.submission_history.push({ version: r.submission_history.length + 1, action: "RESUBMITTED", at: new Date().toISOString(), remarks: "Corrected requested fields submitted" });
    persist(); toast("Corrections submitted to Admin!", "success"); VB.renderAll();
  };

  global.acceptRequestValuation = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    if (!r.estimated_min_price || !r.estimated_max_price) { toast("Expert valuation unavailable.", "error"); return; }
    const p = getProduct(r.product_id);
    r.valuation_status = "ACCEPTED";
    r.status = "APPROVED";
    r.verification_stage = "APPROVED";
    if (p) p.verification_status = "APPROVED";
    r.submission_history.push({ version: r.submission_history.length + 1, action: "APPROVED", at: new Date().toISOString(), remarks: "Seller accepted expert valuation — product automatically marked APPROVED" });
    addNotification(99, `Product Auto-Approved — Req #${r.request_id}`, `Seller accepted expert valuation (${Store.formatINR(r.estimated_min_price)}–${Store.formatINR(r.estimated_max_price)}). Product #${r.product_id} is now APPROVED.`, "PRODUCT_APPROVED", "admin-verify-detail", reqId);
    addAudit("Seller", "ACCEPT_VALUATION_AUTO_APPROVE", `Req #${r.request_id} -> APPROVED`);
    persist();
    toast("Valuation accepted! Product automatically approved and ready to configure & publish.", "success");
    navigate("my-auctions", { tabs: { myAuctions: "READY_TO_PUBLISH" } });
  };

  global.submitAppealRequest = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r) return;
    const text = (document.getElementById(`appealInput_${reqId}`) || {}).value || "Compliance appeal submitted.";
    r.appeal_justification = text; r.status = "APPEALED";
    r.submission_history.push({ version: r.submission_history.length + 1, action: "APPEALED", at: new Date().toISOString(), remarks: text });
    persist(); toast("Appeal sent to Admin Verification Queue.", "info"); VB.renderAll();
  };

  global.withdrawProductRequest = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r) return;
    r.status = "WITHDRAWN"; r.verification_stage = "WITHDRAWN";
    r.admin_remarks = "Withdrawn by seller — visible in verification queue as read-only; Admin cannot edit or approve.";
    const p = getProduct(r.product_id); if (p) { p.verification_status = "WITHDRAWN"; p.listed = false; }
    r.submission_history.push({ version: r.submission_history.length + 1, action: "WITHDRAWN", at: new Date().toISOString(), remarks: "Withdrawn by seller" });
    persist(); toast(`Request #${reqId} withdrawn (read-only).`, "warn"); VB.renderAll();
  };

  // ==========================================================
  // 4. SELLING: MY AUCTIONS -> SELLER AUCTION DETAIL
  // ==========================================================
  function renderMyAuctions() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const readyRequests = st.product_requests.filter((r) => {
      const p = getProduct(r.product_id);
      return r.seller_id === u.user_id && r.status === "APPROVED" && (!p || p.verification_status === "APPROVED") && !st.auctions.some((a) => a.approved_request_id === r.request_id);
    });
    const myAuctions = st.auctions.filter((a) => a.seller_id === u.user_id);
    const byTab = {
      READY_TO_PUBLISH: readyRequests,
      SCHEDULED: myAuctions.filter((a) => a.status === "UPCOMING" || a.status === "DRAFT"),
      LIVE: myAuctions.filter((a) => a.status === "LIVE"),
      COMPLETED: myAuctions.filter((a) => a.status === "COMPLETED" && (!getResultForAuction(a.auction_id) || getResultForAuction(a.auction_id).result_status === "SOLD")),
      UNSOLD: myAuctions.filter((a) => a.status === "COMPLETED" && getResultForAuction(a.auction_id) && getResultForAuction(a.auction_id).result_status === "UNSOLD"),
      CANCELLED: myAuctions.filter((a) => a.status === "CANCELLED")
    };
    const activeTab = getTab("myAuctions", readyRequests.length > 0 ? "READY_TO_PUBLISH" : "LIVE");
    const list = (byTab[activeTab] || []).filter((item) => {
      const p = getProduct(item.product_id);
      return matchesQuery(uiFilters.s19Search, item.auction_id, item.request_id, p && p.title, item.status);
    });
    const pageInfo = paginate(list, "myAuctions", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">My Auctions</h1><p class="page-sub">Publish approved items with custom start/end schedules, monitor bids &amp; relaunch unsold rounds.</p></div></div>
      ${renderTabs("myAuctions", "myAuctions", [
        { id: "READY_TO_PUBLISH", label: "Ready to Publish", count: byTab.READY_TO_PUBLISH.length },
        { id: "SCHEDULED", label: "Scheduled", count: byTab.SCHEDULED.length },
        { id: "LIVE", label: "Live", count: byTab.LIVE.length },
        { id: "COMPLETED", label: "Completed", count: byTab.COMPLETED.length },
        { id: "UNSOLD", label: "Unsold", count: byTab.UNSOLD.length },
        { id: "CANCELLED", label: "Cancelled", count: byTab.CANCELLED.length }
      ])}
      ${renderSearchBar("s19Search", "myAuctions", "Search auction #, request #, title...")}

      <div class="card">
        ${(() => {
          const cds = st.products.filter((p) => p.seller_id === u.user_id).map((p) => ({ p, cd: VB.getProductCooldown(p.product_id) })).filter((x) => x.cd.active);
          return cds.length ? `<div class="notice notice-amber" style="margin-bottom:12px"><span><strong>Cooldowns Active:</strong> ${cds.map((x) => `${esc(x.p.title)} (${x.cd.remainingText} remaining — ${esc(x.cd.reason)})`).join(" · ")}</span></div>` : "";
        })()}
        ${activeTab === "READY_TO_PUBLISH" ? (
          pageInfo.total === 0 ? `<div class="muted-xs">No approved products awaiting auction configuration.</div>` : pageInfo.slice.map((r) => {
            const p = getProduct(r.product_id);
            const cd = VB.getProductCooldown(r.product_id);
            const activeCount = VB.getActiveAuctionsForProduct(r.product_id).length;
            const attempts = VB.getProductReauctionCount(r.product_id);
            const maxAttempts = Number(VB.getPlatformRule("max_reauction_attempts", 3));
            const minReg = Number(VB.getPlatformRule("min_registration_hours", 24));
            return `<div class="between" style="padding:12px 0;border-bottom:1px solid var(--border);gap:12px;flex-wrap:wrap">
              <div><strong>Req #${r.request_id} · ${esc(p ? p.title : "")}</strong>
                <div class="muted-xs">Expert Est: ${r.estimated_min_price ? `${Store.formatINR(r.estimated_min_price)}–${Store.formatINR(r.estimated_max_price)}` : "Approved"} · Min registration: ${minReg}h · Reauctions: ${attempts}/${maxAttempts}</div>
                ${cd.active ? `<div class="muted-xs" style="color:var(--red)">Cooldown active: ${cd.remainingText} remaining before scheduling</div>` : ""}
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-primary" ${cd.active || activeCount >= 1 ? "disabled" : ""} onclick="openConfigureAuctionModal(${r.request_id})">Configure &amp; Publish Auction →</button>
              </div>
            </div>`;
          }).join("")
        ) : `<div class="table-wrap"><table><thead><tr><th>Lot #</th><th>Title</th><th>Status</th><th>Price</th><th>Bids / Participants</th><th class="col-actions">Action</th></tr></thead><tbody>
          ${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No auctions in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map((a) => {
            const p = getProduct(a.product_id);
            const bids = getAuctionBids(a.auction_id).length;
            const parts = st.auction_participants.filter((x) => x.auction_id === a.auction_id).length;
            return `<tr><td><strong>#${a.auction_id}</strong></td><td>${esc(p ? p.title : "")}<div class="muted-xs">${esc(a.auction_type)}</div></td><td>${statusPill(a.status)}</td><td class="num-cell">${Store.formatINR(a.current_price)}</td><td>${bids} bids · ${parts} joined</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('seller-auction-detail', { auctionId: ${a.auction_id} })">Open Details →</button></td></tr>`;
          }).join("")}
        </tbody></table></div>`}
        ${renderPagination("myAuctions", pageInfo)}
      </div>
    `;
  }

  global.openConfigureAuctionModal = function (reqId) {
    const st = getState();
    const r = st.product_requests.find((x) => x.request_id === reqId);
    const p = r ? getProduct(r.product_id) : null;
    if (!r || !p) return;
    if (r.status !== "APPROVED" || p.verification_status !== "APPROVED") {
      toast("Product must be approved before configuring auction.", "error");
      return;
    }
    const cfg = r.auction_configuration || {};
    const minRegHrs = Number(VB.getPlatformRule("min_registration_hours", 24));
    const minDurMin = Number(VB.getPlatformRule("min_auction_duration_minutes", 30));
    const maxDurDays = Number(VB.getPlatformRule("max_auction_duration_days", 7));
    openModal(`Configure Auction · Req #${r.request_id}`, `
      <div class="notice notice-blue" style="margin-bottom:12px"><span><strong>Platform Rules Enforced:</strong> Min registration ${minRegHrs}h before start (no immediate start) · Duration ${minDurMin}m–${maxDurDays}d · Min ${VB.getPlatformRule("min_eligible_participants", 2)} participants · Item remains in Seller Custody.</span></div>
      <div class="form-grid">
        <div class="field"><label>Auction Type</label><select id="cfgType_${reqId}"><option ${cfg.auction_type === "Open-bid" ? "selected" : ""}>Open-bid</option><option ${cfg.auction_type === "First-price sealed" ? "selected" : ""}>First-price sealed</option><option ${cfg.auction_type === "Second-price sealed" ? "selected" : ""}>Second-price sealed</option><option ${cfg.auction_type === "Buy Now" ? "selected" : ""}>Buy Now</option></select></div>
        <div class="field"><label>Starting Price (₹)</label><input type="number" id="cfgBase_${reqId}" value="${cfg.base_price || 10000}" /></div>
        <div class="field"><label>Reserve Price (₹)</label><input type="number" id="cfgReserve_${reqId}" value="${cfg.reserve_price || 12000}" /></div>
        <div class="field"><label>Start Delay (Hours Ahead ≥ ${minRegHrs}h)</label><input type="number" id="cfgStartHrs_${reqId}" value="${minRegHrs + 1}" /></div>
        <div class="field"><label>Duration (Minutes: ${minDurMin}–${maxDurDays * 1440})</label><input type="number" id="cfgDurMin_${reqId}" value="2880" /></div>
        <div class="field"><label>Buy Now Price (Optional ₹)</label><input type="number" id="cfgBuyNowPrice_${reqId}" value="${cfg.buy_now_price || 0}" /></div>
      </div>
      <div class="btn-row" style="margin-top:10px">
        <label><input type="checkbox" id="cfgBuyNow_${reqId}" ${cfg.buy_now_enabled ? "checked" : ""} /> Buy Now</label>
        <label><input type="checkbox" id="cfgProxy_${reqId}" ${cfg.proxy_bidding_enabled ? "checked" : ""} /> Proxy Bidding</label>
        <label><input type="checkbox" id="cfgAnti_${reqId}" ${cfg.anti_sniping_enabled ? "checked" : ""} /> Anti-Sniping</label>
      </div>
    `, `<button type="button" class="btn btn-primary btn-sm" onclick="withSubmitLock(this, 'pub_${reqId}', () => publishApprovedRequest(${reqId}))">Validate &amp; Publish Auction</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Cancel</button>`);
  };

  global.publishApprovedRequest = function (reqId) {
    const st = getState();
    const r = st.product_requests.find((x) => x.request_id === reqId);
    const p = r ? getProduct(r.product_id) : null;
    if (!r || !p || r.status !== "APPROVED" || p.verification_status !== "APPROVED") { toast("Product must be approved before scheduling or publishing.", "error"); return; }

    const minRegHrs = Number(VB.getPlatformRule("min_registration_hours", 24));
    const hrsEl = document.getElementById(`cfgStartHrs_${reqId}`);
    const durEl = document.getElementById(`cfgDurMin_${reqId}`);
    const startHrs = hrsEl && hrsEl.value !== "" ? Number(hrsEl.value) : (minRegHrs + 1);
    const durMin = durEl && durEl.value !== "" ? Number(durEl.value) : 4320;
    const sTime = new Date(Date.now() + startHrs * 3600000).toISOString();
    const eTime = new Date(Date.now() + startHrs * 3600000 + durMin * 60000).toISOString();

    const cfg = { ...r.auction_configuration };
    const getVal = (id) => { const el = document.getElementById(id); return el && el.value !== "" ? el.value : null; };
    if (getVal(`cfgType_${reqId}`)) cfg.auction_type = getVal(`cfgType_${reqId}`);
    if (getVal(`cfgBase_${reqId}`)) cfg.base_price = Number(getVal(`cfgBase_${reqId}`));
    if (getVal(`cfgReserve_${reqId}`)) cfg.reserve_price = Number(getVal(`cfgReserve_${reqId}`));
    if (getVal(`cfgBuyNowPrice_${reqId}`)) cfg.buy_now_price = Number(getVal(`cfgBuyNowPrice_${reqId}`));
    const bnEl = document.getElementById(`cfgBuyNow_${reqId}`); if (bnEl && bnEl.tagName === "INPUT") cfg.buy_now_enabled = bnEl.checked;
    const pxEl = document.getElementById(`cfgProxy_${reqId}`); if (pxEl && pxEl.tagName === "INPUT") cfg.proxy_bidding_enabled = pxEl.checked;
    const anEl = document.getElementById(`cfgAnti_${reqId}`); if (anEl && anEl.tagName === "INPUT") cfg.anti_sniping_enabled = anEl.checked;

    const schedCheck = VB.validateAuctionSchedule(p, sTime, eTime, cfg);
    if (!schedCheck.valid) { toast(schedCheck.reason, "error"); return; }

    const cat = getCategory(p.category_id);
    const auc = {
      auction_id: Store.nextId(st.auctions, "auction_id"),
      product_id: p.product_id, seller_id: r.seller_id, approved_request_id: r.request_id, previous_auction_id: null, rescheduled_to_id: null,
      round_number: VB.getProductReauctionCount(p.product_id) + 1,
      auction_type: cfg.auction_type, base_price: cfg.base_price, reserve_price: cfg.reserve_price, current_price: cfg.base_price,
      estimated_min: r.estimated_min_price || null, estimated_max: r.estimated_max_price || null,
      minimum_bid_increment: cfg.minimum_bid_increment, maximum_bid_limit: cfg.maximum_bid_limit,
      start_time: sTime, end_time: eTime, original_end_time: eTime,
      proxy_bidding_enabled: !!cfg.proxy_bidding_enabled, buy_now_enabled: !!cfg.buy_now_enabled, buy_now_price: cfg.buy_now_price || 0,
      anti_sniping_enabled: !!cfg.anti_sniping_enabled, anti_sniping_seconds: cfg.anti_sniping_seconds, extending_seconds: cfg.extending_seconds,
      security_deposit_percentage: cfg.security_deposit_percentage, entry_fee: cfg.entry_fee,
      commission_percentage: (cat && cat.commission_percentage !== null && cat.commission_percentage !== undefined && cat.commission_percentage !== "") ? Number(cat.commission_percentage) : st.platform_settings.default_commission_percentage,
      price_reduction_settings: { enabled: !!cfg.auto_price_reduction, percent: 5 },
      payment_deadline_hours: cfg.payment_deadline_hours, dispute_period_hours: cfg.dispute_period_hours,
      terms: `Custody with seller. Pre-start registration opens now and closes ${VB.getPlatformRule("registration_close_minutes_before_start", 5)}m before start.`,
      status: "UPCOMING", suspicious_flag: false, cancellation_reason: "", cancellation_history: [],
      change_history: [{ at: new Date().toISOString(), text: `Configured & published at ${Store.formatDateTime(new Date().toISOString())}` }],
      published_at: new Date().toISOString()
    };
    p.listed = true;
    st.auctions.unshift(auc);
    addAudit("Seller", "PUBLISH_AUCTION", `Lot #${auc.auction_id} (Starts ${Store.formatDateTime(sTime)})`);
    persist();
    closeModal();
    toast(`Auction Lot #${auc.auction_id} published! Participant registration is open.`, "success");
    navigate("seller-auction-detail", { auctionId: auc.auction_id });
  };

  function renderSellerAuctionDetail() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const a = getAuction(st.selectedAuctionId);
    if (!a) return `<div class="empty-state">Auction not found.</div>`;
    const p = getProduct(a.product_id);
    const rule = getAuctionStatusRule(a);
    const parts = st.auction_participants.filter((x) => x.auction_id === a.auction_id);
    const bids = st.bids.filter((b) => b.auction_id === a.auction_id);
    const res = getResultForAuction(a.auction_id);
    const ord = st.orders.find((o) => o.auction_id === a.auction_id);

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "My Auctions", screen: "my-auctions" }, { label: `Lot #${a.auction_id}` }], "my-auctions")}
      <div class="page-head"><div><h1 class="page-title">Lot #${a.auction_id} · ${esc(p ? p.title : "")}</h1><p class="page-sub">Round ${a.round_number} · ${esc(a.auction_type)} · ${parts.length} participants</p></div>${statusPill(a.status)}</div>
      ${renderRuleBanner(rule)}

      <div class="grid-2">
        <div class="card">
          <h3>Configuration &amp; Contextual Management</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Base / Reserve</span><span class="kv-val">${Store.formatINR(a.base_price)} / ${Store.formatINR(a.reserve_price)}</span></div>
            <div class="kv-item"><span class="kv-label">Current Bid</span><span class="kv-val">${Store.formatINR(a.current_price)}</span></div>
            <div class="kv-item"><span class="kv-label">Starts</span><span class="kv-val">${Store.formatDateTime(a.start_time)}</span></div>
            <div class="kv-item"><span class="kv-label">Ends</span><span class="kv-val">${Store.formatDateTime(a.end_time)}</span></div>
          </div>
          <div class="btn-row">
            ${a.status === "LIVE" ? `<button type="button" class="btn btn-green" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">View Live Room (Locked)</button>` : ""}
            ${a.status === "UPCOMING" ? `<button type="button" class="btn btn-danger" onclick="openCancelAuctionModal(${a.auction_id})">Cancel Auction (24h Cooldown)</button>` : ""}
            ${res && res.result_status === "UNSOLD" ? `<button type="button" class="btn btn-primary" onclick="launchNewAuctionRound(${a.auction_id})">Create New Round</button>` : ""}
            ${ord ? `<button type="button" class="btn btn-primary" onclick="navigate('sale-detail', { orderId: ${ord.order_id} })">Open Linked Sale #${ord.order_id} →</button>` : ""}
            ${(() => { const dc = VB.validateDisputeEligibility("AUCTION", a.auction_id, u); return dc.eligible ? `<button type="button" class="btn btn-sm btn-danger" onclick="openRaiseDisputeModal('AUCTION', ${a.auction_id})">Raise Dispute</button>` : (dc.existingDisputeId ? `<button type="button" class="btn btn-sm btn-danger" onclick="navigate('dispute-detail', { disputeId: ${dc.existingDisputeId} })">Dispute #${dc.existingDisputeId}</button>` : ""); })()}
          </div>
          ${a.status === "LIVE" ? `<div class="muted-xs" style="margin-top:8px">Sellers cannot cancel, reschedule, or modify price/duration once an auction is LIVE.</div>` : ""}
          ${(() => { const cd = VB.getProductCooldown(a.product_id); return cd.active ? `<div class="notice notice-amber" style="margin-top:10px"><span><strong>Cooldown Active (${cd.remainingText} left):</strong> ${esc(cd.reason)}</span></div>` : ""; })()}
        </div>

        <div class="card">
          <h3>Participants &amp; Bid Activity (${bids.length})</h3>
          ${bids.length === 0 ? `<div class="muted-xs">No bids placed yet.</div>` : `<table><thead><tr><th>Bidder</th><th>Amount</th><th>Status</th></tr></thead><tbody>${bids.slice(0, 6).map((b) => `<tr><td>Participant #${b.participant_id}</td><td>${Store.formatINR(b.bid_amount)}</td><td>${statusPill(b.bid_status)}</td></tr>`).join("")}</tbody></table>`}
        </div>
      </div>
    `;
  }

  global.openCancelAuctionModal = function (auctionId) {
    const a = getAuction(auctionId);
    if (!a) return;
    if (a.status !== "UPCOMING") { toast("Sellers cannot cancel live or completed auctions.", "error"); return; }
    const cdHrs = VB.getPlatformRule("cancellation_cooldown_hours", 24);
    openModal(`Cancel Scheduled Lot #${auctionId}`, `
      <div class="notice notice-amber" style="margin-bottom:12px"><span>Cancelling refunds all registered participants' security deposits &amp; entry fees and places this item in a <strong>${cdHrs}-hour cooldown</strong>.</span></div>
      <div class="field"><label>Cancellation Reason (Required)</label><textarea id="sellerCancelReason_${auctionId}" placeholder="Provide reason for cancelling prior to start..."></textarea></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:12.5px"><input type="checkbox" id="sellerCancelConfirm_${auctionId}" /> Confirm cancellation &amp; accept ${cdHrs}h relisting cooldown</label>
    `, `<button type="button" class="btn btn-danger btn-sm" onclick="cancelSellerAuction(${auctionId})">Confirm Cancel &amp; Refund Participants</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Back</button>`);
  };

  global.cancelSellerAuction = function (auctionId) {
    const a = getAuction(auctionId);
    const u = currentUser();
    if (!a || !u) return;
    if (a.status !== "UPCOMING") { toast("Seller cancellation during live auction is not allowed.", "error"); return; }
    const reasonEl = document.getElementById(`sellerCancelReason_${auctionId}`);
    const confirmEl = document.getElementById(`sellerCancelConfirm_${auctionId}`);
    const reason = (reasonEl ? reasonEl.value : "Seller pre-start cancellation").trim();
    if (reasonEl && !reason) { toast("Cancellation reason is required.", "warn"); return; }
    if (confirmEl && !confirmEl.checked) { toast("Please confirm the cancellation & cooldown checkbox.", "warn"); return; }
    VB.cancelAuctionWithRefunds({
      auction: a,
      actorRole: "SELLER",
      actorName: `${u.legal_first_name} ${u.legal_last_name}`,
      reason
    });
    closeModal();
    persist();
    toast(`Lot #${auctionId} cancelled & refunds issued. ${VB.getPlatformRule("cancellation_cooldown_hours", 24)}h cooldown started.`, "warn");
    VB.renderAll();
  };

  global.launchNewAuctionRound = function (prevId) {
    const st = getState(); const old = getAuction(prevId); if (!old) return;
    const prod = getProduct(old.product_id);
    const minRegHrs = Number(VB.getPlatformRule("min_registration_hours", 24));
    const sTime = new Date(Date.now() + (minRegHrs + 1) * 3600000).toISOString();
    const eTime = new Date(Date.now() + (minRegHrs + 73) * 3600000).toISOString();
    const check = VB.validateAuctionSchedule(prod, sTime, eTime, { base_price: old.base_price, reserve_price: old.reserve_price });
    if (!check.valid) { toast(check.reason, "error"); return; }
    const red = old.price_reduction_settings && old.price_reduction_settings.enabled ? old.price_reduction_settings.percent : 0;
    const newBase = Math.round(old.base_price * (1 - red / 100));
    const auc = { ...old, auction_id: Store.nextId(st.auctions, "auction_id"), previous_auction_id: old.auction_id, round_number: old.round_number + 1, base_price: newBase, current_price: newBase, start_time: sTime, end_time: eTime, status: "UPCOMING", cancellation_reason: "", cancellation_history: [], published_at: new Date().toISOString() };
    old.rescheduled_to_id = auc.auction_id;
    st.auctions.unshift(auc);
    persist(); toast(`Round ${auc.round_number} (Lot #${auc.auction_id}) scheduled!`, "success"); navigate("seller-auction-detail", { auctionId: auc.auction_id });
  };

  // ==========================================================
  // 5. SELLING: SALES & DELIVERY -> SALE DETAIL + SETTLEMENT
  // ==========================================================
  function renderSalesDelivery() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const uid = u.user_id;
    const myAuctions = st.auctions.filter((a) => a.seller_id === uid);
    const awaitingBuyerPay = st.auction_results.filter((r) => r.result_status === "SOLD" && r.payment_status === "PENDING" && myAuctions.some((a) => a.auction_id === r.auction_id));
    const myOrders = st.orders.filter((o) => o.seller_id === uid);
    const openDispOrderIds = new Set(st.disputes.filter((d) => !VB.isDisputeClosedStatus(d.status)).map((d) => d.order_id));

    const byTab = {
      AWAITING_BUYER: awaitingBuyerPay,
      READY_TO_DISPATCH: myOrders.filter((o) => o.order_status === "PENDING_DISPATCH"),
      SHIPPED: myOrders.filter((o) => o.order_status === "DISPATCHED"),
      DELIVERED: myOrders.filter((o) => o.order_status === "DELIVERED"),
      COMPLETED: myOrders.filter((o) => o.order_status === "CONFIRMED"),
      DISPUTED: myOrders.filter((o) => openDispOrderIds.has(o.order_id) || o.settlement_status.includes("ON_HOLD"))
    };
    const activeTab = getTab("salesDelivery", "READY_TO_DISPATCH");
    const list = (byTab[activeTab] || []).filter((it) => {
      const a = getAuction(it.auction_id); const p = a ? getProduct(a.product_id) : null;
      return matchesQuery(uiFilters.s20Search, it.order_id, it.auction_id, p && p.title, it.tracking_number);
    });
    const pageInfo = paginate(list, "salesDelivery", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">Sales &amp; Delivery</h1><p class="page-sub">Dispatch sold items once buyer payment confirms — dispatch triggers immediate seller settlement.</p></div></div>
      ${renderTabs("salesDelivery", "salesDelivery", [
        { id: "AWAITING_BUYER", label: "Awaiting Buyer Payment", count: byTab.AWAITING_BUYER.length },
        { id: "READY_TO_DISPATCH", label: "Ready to Dispatch", count: byTab.READY_TO_DISPATCH.length },
        { id: "SHIPPED", label: "Shipped", count: byTab.SHIPPED.length },
        { id: "DELIVERED", label: "Delivered", count: byTab.DELIVERED.length },
        { id: "COMPLETED", label: "Completed", count: byTab.COMPLETED.length },
        { id: "DISPUTED", label: "Disputed", count: byTab.DISPUTED.length }
      ])}
      ${renderSearchBar("s20Search", "salesDelivery", "Search order #, lot #, title...")}
      <div class="card table-wrap">
        ${activeTab === "AWAITING_BUYER" ? `
          <table><thead><tr><th>Lot</th><th>Hammer Price</th><th>Payment Status</th><th>Deadline</th><th>Note</th></tr></thead><tbody>
            ${pageInfo.total === 0 ? `<tr><td colspan="5" class="muted-xs">No sales awaiting buyer payment.</td></tr>` : pageInfo.slice.map((r) => {
              const a = getAuction(r.auction_id); const p = a ? getProduct(a.product_id) : null;
              return `<tr><td><strong>#${r.auction_id} · ${esc(p ? p.title : "")}</strong></td><td>${Store.formatINR(r.final_payable_price)}</td><td>${statusPill(r.payment_status)}</td><td>${Store.formatDateTime(r.payment_deadline)}</td><td class="muted-xs">Dispatch unlocks after payment.</td></tr>`;
            }).join("")}
          </tbody></table>
        ` : `
          <table><thead><tr><th>Order #</th><th>Sold Item</th><th>Status</th><th>Settlement</th><th>Payout</th><th class="col-actions">Action</th></tr></thead><tbody>
            ${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No orders in this status.</td></tr>` : pageInfo.slice.map((o) => {
              const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
              return `<tr><td><strong>#${o.order_id}</strong></td><td>${esc(p ? p.title : "")}</td><td>${statusPill(o.order_status)}</td><td>${statusPill(o.settlement_status)}</td><td class="num-cell"><strong>${Store.formatINR(o.net_seller_payout)}</strong></td><td class="col-actions"><button type="button" class="btn btn-sm ${o.order_status === "PENDING_DISPATCH" ? "btn-primary" : "btn-secondary"}" onclick="navigate('sale-detail', { orderId: ${o.order_id} })">${o.order_status === "PENDING_DISPATCH" ? "Dispatch & Settle →" : "Open Details →"}</button></td></tr>`;
            }).join("")}
          </tbody></table>
        `}
        ${renderPagination("salesDelivery", pageInfo)}
      </div>
    `;
  }

  function renderSaleDetail() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const o = st.orders.find((x) => x.order_id === Number(st.selectedOrderId));
    if (!o) return `<div class="empty-state">Sale order not found.</div>`;
    const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
    const buyer = getUser(o.buyer_id);
    const res = getResultForAuction(o.auction_id);
    const paidOk = !res || res.payment_status === "PAID";

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "Sales & Delivery", screen: "sales-delivery" }, { label: `Order #${o.order_id}` }], "sales-delivery")}
      <div class="page-head"><div><h1 class="page-title">Sale #${o.order_id} · ${esc(p ? p.title : "")}</h1><p class="page-sub">Buyer: ${esc(buyer ? `${buyer.legal_first_name} ${buyer.legal_last_name}` : "")} · Net Payout: ${Store.formatINR(o.net_seller_payout)}</p></div><div class="btn-row">${statusPill(o.order_status)}${statusPill(o.settlement_status)}</div></div>
      ${renderOrderProgress(o)}

      <div class="grid-2">
        <div class="card">
          <h3>Buyer Delivery &amp; Payment Confirmation</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Buyer Address</span><span class="kv-val">${esc(o.shipping_address)}</span></div>
            <div class="kv-item"><span class="kv-label">Buyer Payment</span><span class="kv-val">${paidOk ? `<span class="pill pill-green">CONFIRMED</span>` : `<span class="pill pill-amber">PENDING</span>`}</span></div>
            <div class="kv-item"><span class="kv-label">Verified Serial Match</span><span class="kv-val"><code>${esc(p ? p.serial_number : "—")}</code></span></div>
            <div class="kv-item"><span class="kv-label">Seller Net Payout</span><span class="kv-val" style="color:var(--green)">${Store.formatINR(o.net_seller_payout)}</span></div>
          </div>
          <div class="notice notice-slate"><span><strong>Direct Custody &amp; Handover:</strong> Dispatch verified serial &amp; attach sealed condition photo proof to prevent replacement disputes.</span></div>
        </div>

        <div class="card">
          ${o.order_status === "PENDING_DISPATCH" ? (
            !paidOk ? `<div class="notice notice-red"><span>Dispatch blocked until buyer confirms payment.</span></div>` : `
              <h3>Dispatch Order &amp; Trigger Settlement</h3>
              <p class="muted-xs">Per Voltage Bids auction policy, transit risk shifts to the buyer upon insured dispatch, releasing your payout immediately.</p>
              <div class="form-grid" style="margin-top:10px">
                <div class="field"><label>Courier Partner</label><input id="shipCourier_${o.order_id}" value="BlueDart Insured Vault" /></div>
                <div class="field"><label>Tracking Number</label><input id="shipTrack_${o.order_id}" value="BD${o.order_id}9921IN" /></div>
                <div class="field"><label>Dispatch Proof File</label><input id="shipProof_${o.order_id}" value="Dispatch_AWB_${o.order_id}.pdf" /></div>
              </div>
              <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="withSubmitLock(this, 'disp_${o.order_id}', () => dispatchSellerOrder(${o.order_id}))">Confirm Dispatch &amp; Settle Payout →</button>
            `
          ) : `
            <h3>Shipping &amp; Settlement Complete</h3>
            <div class="kv-list" style="margin-top:10px">
              <div class="kv-item"><span class="kv-label">Courier</span><span class="kv-val">${esc(o.courier_name)}</span></div>
              <div class="kv-item"><span class="kv-label">Tracking #</span><span class="kv-val">${esc(o.tracking_number)}</span></div>
              <div class="kv-item"><span class="kv-label">Dispatch Proof</span><span class="kv-val">${esc(o.shipping_proof)}</span></div>
              <div class="kv-item"><span class="kv-label">Settlement Status</span><span class="kv-val">${statusPill(o.settlement_status)}</span></div>
            </div>
          `}
          ${(() => { const disp = st.disputes.find((d) => d.order_id === o.order_id && !VB.isDisputeClosedStatus(d.status)); const dc = VB.validateDisputeEligibility("ORDER", o.order_id, u); return `<div class="btn-row" style="margin-top:12px">${disp ? `<button type="button" class="btn btn-sm btn-danger" onclick="navigate('dispute-detail', { disputeId: ${disp.dispute_id} })">Inspect Active Dispute #${disp.dispute_id}</button>` : dc.eligible ? `<button type="button" class="btn btn-sm btn-danger" onclick="openRaiseDisputeModal('ORDER', ${o.order_id})">Raise Dispute</button>` : ""}</div>`; })()}
        </div>
      </div>
    `;
  }

  global.dispatchSellerOrder = function (orderId) {
    const st = getState();
    const o = st.orders.find((x) => x.order_id === orderId);
    if (!o) return;
    o.courier_name = ((document.getElementById(`shipCourier_${orderId}`) || {}).value || "").trim() || "BlueDart Insured";
    o.tracking_number = ((document.getElementById(`shipTrack_${orderId}`) || {}).value || "").trim() || `TRK-${orderId}`;
    o.shipping_proof = ((document.getElementById(`shipProof_${orderId}`) || {}).value || "").trim() || "AWB_Slip.pdf";
    o.dispatch_date = new Date().toISOString();
    o.order_status = "DISPATCHED";
    const hasOpenDispute = st.disputes.some((d) => d.order_id === o.order_id && !VB.isDisputeClosedStatus(d.status));
    const holdInsp = !!(st.platform_settings && st.platform_settings.hold_settlement_during_inspection);
    let settled = false;
    if (hasOpenDispute) {
      o.settlement_status = "ON_HOLD_DISPUTE";
    } else if (holdInsp) {
      o.settlement_status = "INSPECTION_HOLD";
    } else {
      settled = releaseOrderSettlement(o, true);
    }
    addNotification(o.buyer_id, `Order #${o.order_id} Dispatched`, `Shipped via ${o.courier_name} (${o.tracking_number}).`, "ORDER_DISPATCHED", "purchase-detail", o.order_id);
    addAudit("Seller", "DISPATCH_ORDER", `Order #${o.order_id} (${o.settlement_status})`);
    persist();
    toast(settled ? `Dispatched Order #${o.order_id} & settled ${Store.formatINR(o.net_seller_payout)}!` : `Dispatched Order #${o.order_id} (Settlement: ${o.settlement_status}).`, "success");
    VB.renderAll();
  };

  // ==========================================================
  // 6. EARNINGS & REPORTS (UNIFIED SETTLEMENTS + REPORTS)
  // ==========================================================
  function renderEarningsReports() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const myOrders = st.orders.filter((o) => o.seller_id === u.user_id);
    const gross = myOrders.reduce((s, o) => s + o.order_amount, 0);
    const comm = myOrders.reduce((s, o) => s + o.commission_amount, 0);
    const netSettled = myOrders.filter((o) => o.settlement_status === "SETTLED").reduce((s, o) => s + o.net_seller_payout, 0);
    const netPending = myOrders.filter((o) => !["SETTLED", "REFUNDED_TO_BUYER"].includes(o.settlement_status)).reduce((s, o) => s + o.net_seller_payout, 0);

    const activeTab = getTab("earnings", "OVERVIEW");
    const pendingList = myOrders.filter((o) => !["SETTLED", "REFUNDED_TO_BUYER"].includes(o.settlement_status));
    const completedList = myOrders.filter((o) => o.settlement_status === "SETTLED");
    const rows = activeTab === "PENDING_SETTLEMENTS" ? pendingList : activeTab === "COMPLETED_SETTLEMENTS" ? completedList : myOrders;

    return `
      <div class="page-head"><div><h1 class="page-title">Earnings &amp; Reports</h1><p class="page-sub">Unified view of gross sales, commissions, settlement payouts, and downloadable statements.</p></div></div>
      ${renderTabs("earnings", "earnings", [
        { id: "OVERVIEW", label: "Earnings Overview" },
        { id: "PENDING_SETTLEMENTS", label: "Pending Settlements", count: pendingList.length },
        { id: "COMPLETED_SETTLEMENTS", label: "Completed Settlements", count: completedList.length },
        { id: "REPORTS", label: "Reports" }
      ])}

      <div class="kpi-grid">
        <div class="card kpi-card"><div class="kpi-label">Gross Sold Value</div><div class="kpi-val">${Store.formatINR(gross)}</div></div>
        <div class="card kpi-card"><div class="kpi-label">Platform Commissions</div><div class="kpi-val">${Store.formatINR(comm)}</div></div>
        <div class="card kpi-card"><div class="kpi-label">Pending Payouts</div><div class="kpi-val" style="color:var(--amber)">${Store.formatINR(netPending)}</div></div>
        <div class="card kpi-card"><div class="kpi-label">Settled Net Payout</div><div class="kpi-val" style="color:var(--green)">${Store.formatINR(netSettled)}</div></div>
      </div>

      ${activeTab === "REPORTS" ? `
        <div class="card">
          <div class="between" style="margin-bottom:10px"><h3>Seller Sales &amp; Settlement Statement</h3><button type="button" class="btn btn-sm btn-primary" onclick="toast('Exported seller_settlement_report.csv (Sandbox)','success')">Download CSV Report</button></div>
          <div class="muted-xs">Includes all completed auctions, tax invoices, commission rates, and dispatch release timestamps.</div>
        </div>
      ` : `
        <div class="card table-wrap">
          <table><thead><tr><th>Order #</th><th>Gross Sale</th><th>Commission</th><th>Net Payout</th><th>Status</th><th class="col-actions">Linked Sale</th></tr></thead><tbody>
            ${rows.length === 0 ? `<tr><td colspan="6" class="muted-xs">No settlement records in this tab.</td></tr>` : rows.map((o) => `<tr><td><strong>#${o.order_id}</strong></td><td class="num-cell">${Store.formatINR(o.order_amount)}</td><td class="num-cell">-${Store.formatINR(o.commission_amount)}</td><td class="num-cell"><strong>${Store.formatINR(o.net_seller_payout)}</strong></td><td>${statusPill(o.settlement_status)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('sale-detail', { orderId: ${o.order_id} })">View Sale #${o.order_id} →</button></td></tr>`).join("")}
          </tbody></table>
        </div>
      `}
    `;
  }

  // ==========================================================
  // 7. ACCOUNT: TRANSACTIONS, DISPUTES, PROFILE & KYC
  // ==========================================================
  function renderTransactions() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const txns = st.transactions.filter((t) => u.role === "ADMIN" ? true : t.user_id === u.user_id);
    const filtered = txns.filter((t) => (!uiFilters.s15Type || t.transaction_type === uiFilters.s15Type) && matchesQuery(uiFilters.s15Search, t.transaction_id, t.auction_id, t.transaction_type, t.payment_method, t.remarks));
    const pageInfo = paginate(filtered, "transactions", 8);
    const types = [...new Set(txns.map((t) => t.transaction_type))];

    return `
      <div class="page-head"><div><h1 class="page-title">Transactions &amp; Invoices</h1><p class="page-sub">Complete personal ledger across security deposits, winning payments, refunds, and seller settlements.</p></div></div>
      ${renderSearchBar("s15Search", "transactions", "Search txn #, lot #, remarks...", `<div class="field filter-field-md"><label>Type</label><select onchange="uiFilters.s15Type=this.value; uiPages.transactions=1; VB.renderScreenOnly()"><option value="">All Types</option>${types.map((t) => `<option value="${esc(t)}" ${uiFilters.s15Type === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`)}
      <div class="card table-wrap">
        <table><thead><tr><th>Txn #</th><th>Type</th><th>Lot #</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th class="col-actions">Actions</th></tr></thead>
          <tbody>${pageInfo.slice.map((t) => {
            const inv = st.invoices.find((i) => i.transaction_id === t.transaction_id);
            const dc = VB.validateDisputeEligibility("TRANSACTION", t.transaction_id, u);
            const primaryTxnBtn = inv ? `<button type="button" class="btn btn-sm btn-secondary" onclick="viewInvoiceModal(${inv.invoice_id})">Invoice</button>` : `<span class="muted-xs">—</span>`;
            const extraTxnItems = [
              dc.eligible ? { label: "Raise Dispute", icon: "alert", danger: true, onclick: `openRaiseDisputeModal('TRANSACTION', ${t.transaction_id})` }
              : dc.existingDisputeId ? { label: `Open Dispute #${dc.existingDisputeId}`, icon: "eye", onclick: `navigate('dispute-detail', { disputeId: ${dc.existingDisputeId} })` } : null
            ];
            return `<tr><td>#${t.transaction_id}</td><td><strong>${esc(t.transaction_type)}</strong><div class="muted-xs">${esc(t.remarks)}</div></td><td>#${t.auction_id}</td><td class="num-cell">${Store.formatINR(t.amount)}</td><td>${esc(t.payment_method)}</td><td>${statusPill(t.status)}</td><td>${Store.formatDateTime(t.created_at)}</td><td class="col-actions">${renderActionMenu(primaryTxnBtn, extraTxnItems)}</td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("transactions", pageInfo)}
      </div>
    `;
  }

  global.viewInvoiceModal = function (invId) {
    const inv = getState().invoices.find((i) => i.invoice_id === invId);
    if (!inv) return;
    openModal(`Invoice ${inv.invoice_number}`, `<div class="kv-list"><div class="kv-item"><span class="kv-label">Invoice #</span><span class="kv-val">${esc(inv.invoice_number)}</span></div><div class="kv-item"><span class="kv-label">Type</span><span class="kv-val">${esc(inv.invoice_type)}</span></div><div class="kv-item"><span class="kv-label">Net Amount</span><span class="kv-val">${Store.formatINR(inv.amount)}</span></div><div class="kv-item"><span class="kv-label">Tax / Commission</span><span class="kv-val">${Store.formatINR(inv.tax_amount)}</span></div><div class="kv-item"><span class="kv-label">Total</span><span class="kv-val">${Store.formatINR(inv.total_amount)}</span></div><div class="kv-item"><span class="kv-label">Issued</span><span class="kv-val">${Store.formatDateTime(inv.issued_at)}</span></div></div>`, `<button type="button" class="btn btn-primary btn-sm" onclick="toast('Downloaded ${esc(inv.invoice_number)}.pdf (Sandbox)','success'); closeModal()">Download PDF</button><button type="button" class="btn btn-sm" onclick="closeModal()">Close</button>`);
  };

  function renderDisputes() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const mineAll = st.disputes.filter((d) => {
      const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
      return d.raised_by === u.user_id || d.respondent_id === u.user_id || (o && (o.buyer_id === u.user_id || o.seller_id === u.user_id));
    });
    const byTab = {
      ALL: mineAll,
      ACTIVE: mineAll.filter((d) => !VB.isDisputeClosedStatus(d.status)),
      ACTION: mineAll.filter((d) => ["EVIDENCE_REQUIRED", "RETURN_REQUIRED", "AWAITING_RESPONSE", "RESOLUTION_PROCESSING"].includes(d.status)),
      CLOSED: mineAll.filter((d) => VB.isDisputeClosedStatus(d.status))
    };
    const activeTab = getTab("userDisputes", "ALL");
    const mine = (byTab[activeTab] || mineAll).filter((d) => matchesQuery(uiFilters.s16Search, d.dispute_id, d.order_id, d.auction_id, d.transaction_id, d.dispute_type, d.description, d.status));
    const pageInfo = paginate(mine, "disputes", 6);
    return `
      <div class="page-head"><div><h1 class="page-title">Disputes</h1><p class="page-sub">Track filed &amp; received disputes, respond with evidence, withdraw resolved issues, or acknowledge/appeal decisions.</p></div></div>
      ${renderTabs("userDisputes", "disputes", [
        { id: "ALL", label: "All Disputes", count: byTab.ALL.length },
        { id: "ACTIVE", label: "Active / Under Review", count: byTab.ACTIVE.length },
        { id: "ACTION", label: "Action / Decision Needed", count: byTab.ACTION.length },
        { id: "CLOSED", label: "Closed (Resolved / Withdrawn)", count: byTab.CLOSED.length }
      ])}
      ${renderSearchBar("s16Search", "disputes", "Search dispute #, order #, lot #, reason, status...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Dispute #</th><th>Target Record</th><th>Reason &amp; Requested Outcome</th><th>Role</th><th>Status</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No disputes in this filter. Raise one from any Order, Auction, or Transaction detail page.</td></tr>` : pageInfo.slice.map((d) => {
            const refLabel = d.order_id ? `Order #${d.order_id}` : d.transaction_id ? `Txn #${d.transaction_id}` : `Auction #${d.auction_id}`;
            const roleLabel = d.raised_by === u.user_id ? "Claimant" : "Respondent";
            return `<tr><td><strong>#${d.dispute_id}</strong></td><td><strong>${refLabel}</strong><div class="muted-xs">${esc(d.entity_type || "ORDER")}</div></td><td><strong>${esc(d.dispute_type)}</strong><div class="muted-xs">Requested: ${esc(d.requested_resolution || "—")}</div></td><td>${roleLabel}</td><td>${statusPill(d.status)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('dispute-detail', { disputeId: ${d.dispute_id} })">Open Workspace →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("disputes", pageInfo)}
      </div>
    `;
  }

  function renderDisputeDetail() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const d = st.disputes.find((x) => x.dispute_id === Number(st.selectedDisputeId));
    if (!d) return `<div class="empty-state">Dispute not found.</div>`;
    const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    const isInvolved = u.role === "ADMIN" || d.raised_by === u.user_id || d.respondent_id === u.user_id || (o && (o.buyer_id === u.user_id || o.seller_id === u.user_id));
    if (!isInvolved) return `<div class="notice notice-red"><span>Access denied: You are not a party to Dispute #${d.dispute_id}.</span></div>`;

    const claimant = getUser(d.raised_by);
    const respondent = d.respondent_id ? getUser(d.respondent_id) : null;
    const isBuyerParty = o ? o.buyer_id === u.user_id : d.raised_by === u.user_id;
    const isSellerParty = o ? o.seller_id === u.user_id : d.respondent_id === u.user_id;
    const isRaiser = d.raised_by === u.user_id;
    const msgs = d.conversation_history || [];
    const rl = d.return_logistics || {};
    const tp = d.third_party_verification || {};
    const isClosed = VB.isDisputeClosedStatus(d.status);
    const hasCounter = (d.counter_evidence && d.counter_evidence.length > 0) || msgs.some((m) => m.role === "Respondent");
    const appealWindowOpen = d.appeal_deadline ? Date.now() <= new Date(d.appeal_deadline).getTime() : true;

    let decisionPanel = "";
    if (d.status === "RESOLUTION_PROCESSING" || d.status === "APPEALED") {
      decisionPanel = `
        <div class="card" style="border-left:4px solid ${d.status === "APPEALED" ? "var(--amber)" : "var(--primary)"};margin-bottom:14px">
          <div class="between" style="flex-wrap:wrap;gap:8px">
            <h3>${d.status === "APPEALED" ? "Appeal Submitted — Under Admin Re-Review" : "Admin Decision Issued — Action Required"}</h3>
            ${statusPill(d.status)}
          </div>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Approved Resolution</span><span class="kv-val"><strong>${esc((d.approved_resolution || "PENDING").replace(/_/g, " "))}</strong></span></div>
            <div class="kv-item"><span class="kv-label">Refund / Penalty Breakdown</span><span class="kv-val">Refund: ${Store.formatINR(d.refund_amount || 0)} · Penalty: ${Store.formatINR(d.penalty_amount || 0)}</span></div>
            <div class="kv-item"><span class="kv-label">Admin Remarks</span><span class="kv-val">${esc(d.resolution_remarks || "—")}</span></div>
            <div class="kv-item"><span class="kv-label">Appeal / Ack Deadline</span><span class="kv-val">${d.appeal_deadline ? `${Store.formatDateTime(d.appeal_deadline)} (${appealWindowOpen ? "Open" : "Expired"})` : "Active"}</span></div>
          </div>
          ${d.status === "APPEALED" ? `
            <div class="notice notice-amber"><span><strong>Appeal Reason (${Store.formatDateTime(d.appeal_submitted_at)}):</strong> ${esc(d.appeal_reason)}${d.appeal_evidence && d.appeal_evidence.length ? ` · Files: ${d.appeal_evidence.map((x) => esc(x)).join(", ")}` : ""}</span></div>
          ` : isRaiser ? `
            <div class="btn-row" style="margin-bottom:10px">
              <button type="button" class="btn btn-green" onclick="acknowledgeDisputeResolution(${d.dispute_id})">Acknowledge Decision &amp; Execute Resolution ✓</button>
            </div>
            ${!d.appeal_submitted_at && appealWindowOpen ? `
              <details>
                <summary>Disagree with decision? Appeal within permitted deadline</summary>
                <div style="margin-top:10px">
                  <div class="field"><label>Appeal Justification (Required)</label><textarea id="dispAppealReason_${d.dispute_id}" placeholder="Explain why you are appealing the Admin decision..."></textarea></div>
                  <div class="field" style="margin-top:8px"><label>Supporting Appeal Evidence (Optional, comma-separated)</label><input id="dispAppealEv_${d.dispute_id}" placeholder="appeal_proof_1.pdf, macro_2.jpg" /></div>
                  <button type="button" class="btn btn-sm btn-danger" style="margin-top:8px" onclick="appealDisputeDecision(${d.dispute_id})">Submit Formal Appeal →</button>
                </div>
              </details>
            ` : `<div class="muted-xs">Appeal window closed or appeal already submitted.</div>`}
          ` : `<div class="muted-xs">Awaiting Dispute Raiser acknowledgement or Admin execution. Settlement remains held until finalized.</div>`}
        </div>
      `;
    }

    let linkedBtns = "";
    if (o) linkedBtns += `<button type="button" class="btn btn-sm" onclick="navigate('${o.seller_id === u.user_id ? "sale-detail" : "purchase-detail"}', { orderId: ${o.order_id} })">Open Order #${o.order_id}</button>`;
    if (d.auction_id) linkedBtns += ` <button type="button" class="btn btn-sm" onclick="navigate('auction-detail', { auctionId: ${d.auction_id} })">Open Lot #${d.auction_id}</button>`;
    if (d.transaction_id) linkedBtns += ` <button type="button" class="btn btn-sm" onclick="navigate('transactions')">Transactions</button>`;

    let returnPanel = "";
    if (d.status === "RETURN_REQUIRED" || rl.required) {
      returnPanel = `
        <div class="card" style="border-left:4px solid var(--amber)">
          <h3>Product Return &amp; Verification Tracker</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Return Courier / Tracking</span><span class="kv-val">${rl.tracking_number ? `${esc(rl.courier)} · ${esc(rl.tracking_number)}` : "Awaiting Buyer Return Shipment"}</span></div>
            <div class="kv-item"><span class="kv-label">Return Receipt</span><span class="kv-val">${rl.received_at ? `Received ${Store.formatDateTime(rl.received_at)}` : "Pending Seller Receipt"}</span></div>
            <div class="kv-item"><span class="kv-label">Condition Verification</span><span class="kv-val">${statusPill(rl.condition_status || "PENDING")}</span></div>
          </div>
          ${!rl.dispatched_at && isBuyerParty ? `
            <div class="form-grid" style="margin-top:8px">
              <div class="field"><label>Return Courier</label><input id="retCourier_${d.dispute_id}" value="BlueDart Return Vault" /></div>
              <div class="field"><label>Return Tracking #</label><input id="retTrack_${d.dispute_id}" value="RET-${d.dispute_id}-IN" /></div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" style="margin-top:8px" onclick="submitDisputeReturnShipment(${d.dispute_id})">Submit Return Shipment Tracking</button>
          ` : ""}
          ${rl.dispatched_at && !rl.received_at && isSellerParty ? `<button type="button" class="btn btn-green btn-sm" style="margin-top:8px" onclick="confirmDisputeReturnReceipt(${d.dispute_id})">Confirm Return Parcel Received ✓</button>` : ""}
        </div>
      `;
    }

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "Disputes", screen: "disputes" }, { label: `Dispute #${d.dispute_id}` }], "disputes")}
      <div class="page-head">
        <div><h1 class="page-title">Dispute #${d.dispute_id} · ${esc(d.dispute_type.replace(/_/g, " "))}</h1><p class="page-sub">Raiser: ${esc(claimant ? `${claimant.legal_first_name} ${claimant.legal_last_name}` : "")} · Opposite Party: ${esc(respondent ? `${respondent.legal_first_name} ${respondent.legal_last_name}` : "Platform Compliance")} · Settlement: ${o ? esc(o.settlement_status) : "N/A"}</p></div>
        ${statusPill(d.status)}
      </div>

      <div class="pipeline-strip">
        <div class="pipeline-step done">1. Dispute Raised ✓</div>
        <div class="pipeline-step ${hasCounter || isClosed ? "done" : "active"}">2. Opposite Party Response ${hasCounter ? "✓" : "(Pending)"}</div>
        <div class="pipeline-step ${d.decision_issued_at || isClosed ? "done" : hasCounter ? "active" : ""}">3. Admin Decision ${d.decision_issued_at ? "✓" : "(Pending)"}</div>
        <div class="pipeline-step ${isClosed ? "done" : d.status === "RESOLUTION_PROCESSING" || d.status === "APPEALED" ? "active" : ""}">4. Ack / Appeal &amp; Execution ${d.status === "WITHDRAWN" ? "(Withdrawn)" : isClosed ? "✓" : ""}</div>
      </div>

      ${d.status === "EVIDENCE_REQUIRED" ? `<div class="notice notice-amber" style="margin-bottom:10px"><span><strong>Admin Requested Additional Evidence${d.requested_from ? ` (${esc(d.requested_from)})` : ""}:</strong> ${esc(d.requested_evidence_note || "Attach requested documentation below.")}</span></div>` : ""}
      ${tp.requested ? `<div class="notice notice-blue" style="margin-bottom:10px"><span><strong>Third-Party Verification (${esc(tp.agency || "Specialist Lab")}):</strong> ${esc(tp.status)}${tp.findings ? ` — ${esc(tp.findings)}` : ""}</span></div>` : ""}
      ${decisionPanel}
      ${returnPanel}

      <div class="grid-2" style="align-items:start">
        <div class="source-panel source-panel-seller">
          <div class="source-panel-head">
            <div><span class="source-badge-seller">Dispute Raiser Claim</span><h3 style="margin-top:6px">Complaint, Requested Outcome &amp; Evidence</h3></div>
          </div>
          <div class="kv-list" style="margin-bottom:10px">
            <div class="kv-item"><span class="kv-label">Requested Resolution</span><span class="kv-val">${esc(d.requested_resolution || "Review")}</span></div>
            <div class="kv-item"><span class="kv-label">Dispute Deadline</span><span class="kv-val">${d.dispute_deadline ? Store.formatDateTime(d.dispute_deadline) : "Active"}</span></div>
          </div>
          <p style="margin:8px 0">${esc(d.description)}</p>
          <div class="source-subsection">
            <div class="source-subsection-title">Raiser Evidence (${(d.evidence || []).length})</div>
            <div class="btn-row">${(d.evidence || []).map((e) => `<span class="pill pill-gray">${icon("paperclip", 12)} ${esc(e)}</span>`).join("") || `<span class="muted-xs">None</span>`}</div>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Opposite Party Evidence (${(d.counter_evidence || []).length})</div>
            <div class="btn-row">${(d.counter_evidence || []).map((e) => `<span class="pill pill-blue">${icon("paperclip", 12)} ${esc(e)}</span>`).join("") || `<span class="muted-xs">None attached yet</span>`}</div>
          </div>
          <div class="btn-row" style="margin-top:12px">${linkedBtns}</div>
          ${isRaiser && !isClosed && !d.resolution_executed && d.status !== "RESOLUTION_PROCESSING" ? `
            <div class="source-subsection">
              <div class="source-subsection-title">Issue Resolved Directly?</div>
              <div class="btn-row">
                <input id="dispWithdrawReason_${d.dispute_id}" placeholder="Withdrawal note (e.g. Resolved directly with seller)" style="flex:1;min-width:180px" />
                <button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('withdrawDispute', [${d.dispute_id}], { title: 'Withdraw Dispute #${d.dispute_id}', message: 'Withdraw this dispute as resolved directly with the counterparty?', confirmLabel: 'Withdraw Dispute' })">Withdraw Dispute</button>
              </div>
            </div>
          ` : ""}
          <details style="margin-top:14px" open>
            <summary>Status Audit Timeline</summary>
            <div style="margin-top:8px">${renderTimeline((d.status_history || []).map((h) => ({ title: `${h.status.replace(/_/g, " ")} (${h.by})`, time: Store.formatDateTime(h.at), desc: h.note, tone: h.status === "RESOLVED" ? "done" : ["REJECTED", "WITHDRAWN"].includes(h.status) ? "danger" : "warn" })))}</div>
          </details>
        </div>

        <div class="source-panel source-panel-expert">
          <div class="source-panel-head">
            <div><span class="source-badge-expert">Parties &amp; Communication</span><h3 style="margin-top:6px">Responses &amp; Evidence Thread (${msgs.length})</h3></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin:10px 0">${msgs.map((m) => `<div class="notice notice-slate"><div><strong>${esc(m.by)}</strong>${m.role ? ` <span class="pill pill-gray">${esc(m.role)}</span>` : ""} <span class="muted-xs">· ${Store.formatDateTime(m.at)}</span><div style="margin-top:3px">${esc(m.text)}</div>${m.evidence && m.evidence.length ? `<div class="muted-xs" style="margin-top:4px">Attached: ${m.evidence.map((x) => esc(x)).join(", ")}</div>` : ""}</div></div>`).join("")}</div>
          ${!isClosed ? `
            <div class="field"><label>Response / Additional Evidence Statement</label><textarea id="dispReply_${d.dispute_id}" placeholder="Respond with clarification or counter-arguments..."></textarea></div>
            <div class="field" style="margin-top:8px"><label>Attach Supporting Evidence (Comma-separated filenames)</label><input id="dispReplyEv_${d.dispute_id}" placeholder="counter_proof_scan.jpg, packing_video.mp4" /></div>
            <button type="button" class="btn btn-primary btn-sm" style="margin-top:8px" onclick="postDisputeReply(${d.dispute_id})">Submit Response &amp; Evidence</button>
          ` : d.status === "WITHDRAWN" ? `
            <div class="notice notice-slate"><span><strong>WITHDRAWN BY RAISER (${Store.formatDateTime(d.withdrawn_at)}):</strong> ${esc(d.withdrawal_reason || "Issue resolved directly.")}</span></div>
          ` : `<div class="notice ${d.status === "RESOLVED" ? "notice-green" : "notice-red"}"><span><strong>${esc(d.status)} (${esc(d.resolution_type)}):</strong> ${esc(d.resolution_remarks)}${d.refund_amount ? ` · Refund: ${Store.formatINR(d.refund_amount)}` : ""}${d.penalty_amount ? ` · Penalty: ${Store.formatINR(d.penalty_amount)}` : ""}${d.acknowledged_at ? ` · Acknowledged ${Store.formatDateTime(d.acknowledged_at)}` : ""}</span></div>`}
        </div>
      </div>
    `;
  }

  global.postDisputeReply = function (disputeId) {
    const st = getState(); const u = currentUser(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!u || !d || VB.isDisputeClosedStatus(d.status)) return;
    const text = ((document.getElementById(`dispReply_${disputeId}`) || {}).value || "").trim();
    const evRaw = ((document.getElementById(`dispReplyEv_${disputeId}`) || {}).value || "").trim();
    const evArr = evRaw ? evRaw.split(",").map((x) => x.trim()).filter(Boolean) : [];
    if (!text) { toast("Enter a response.", "warn"); return; }
    const roleLabel = d.raised_by === u.user_id ? "Claimant" : u.role === "ADMIN" ? "Admin" : "Respondent";
    evArr.forEach((ev) => {
      if (roleLabel === "Respondent") { d.counter_evidence = d.counter_evidence || []; d.counter_evidence.push(ev); }
      else { d.evidence = d.evidence || []; d.evidence.push(ev); }
    });
    const nowIso = new Date().toISOString();
    d.conversation_history = d.conversation_history || [];
    d.conversation_history.push({ by: `${u.legal_first_name} ${u.legal_last_name}`, role: roleLabel, text, evidence: evArr, at: nowIso });
    if (["AWAITING_RESPONSE", "EVIDENCE_REQUIRED", "OPEN"].includes(d.status) && u.role !== "ADMIN") {
      d.status = "UNDER_REVIEW";
      d.status_history = d.status_history || [];
      d.status_history.push({ status: "UNDER_REVIEW", by: `${u.legal_first_name} ${u.legal_last_name}`, note: `${roleLabel} submitted response/evidence.`, at: nowIso });
    }
    const otherUserId = d.raised_by === u.user_id ? d.respondent_id : d.raised_by;
    if (otherUserId) addNotification(otherUserId, `New Response on Dispute #${d.dispute_id}`, text, "DISPUTE_REPLY", "dispute-detail", d.dispute_id);
    addNotification(99, `Dispute #${d.dispute_id} Updated`, `${roleLabel} ${u.legal_first_name} responded.`, "DISPUTE_REPLY", "admin-dispute-detail", d.dispute_id);
    persist(); toast("Response & evidence submitted.", "success"); VB.renderAll();
  };

  global.withdrawDispute = function (disputeId, reasonArg) {
    const st = getState(); const u = currentUser(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!u || !d || d.raised_by !== u.user_id) { toast("Only the dispute raiser can withdraw this dispute.", "error"); return; }
    if (VB.isDisputeClosedStatus(d.status) || d.resolution_executed) { toast("Closed or executed disputes cannot be withdrawn.", "warn"); return; }
    const reason = (reasonArg || (document.getElementById(`dispWithdrawReason_${disputeId}`) || {}).value || "").trim() || "Withdrawn by dispute raiser — issue resolved directly.";
    const nowIso = new Date().toISOString();
    d.status = "WITHDRAWN";
    d.withdrawn_at = nowIso;
    d.withdrawal_reason = reason;
    d.resolved_at = nowIso;
    d.conversation_history = d.conversation_history || [];
    d.conversation_history.push({ by: `${u.legal_first_name} ${u.legal_last_name}`, role: "Claimant", text: `Withdrew dispute: ${reason}`, evidence: [], at: nowIso });
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "WITHDRAWN", by: `${u.legal_first_name} ${u.legal_last_name}`, note: reason, at: nowIso });
    const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    if (o) VB.restoreHeldOrderSettlement(o);
    if (d.respondent_id) addNotification(d.respondent_id, `Dispute #${d.dispute_id} Withdrawn`, `${u.legal_first_name} withdrew the dispute: ${reason}`, "DISPUTE_WITHDRAWN", "dispute-detail", d.dispute_id);
    addNotification(99, `Dispute #${d.dispute_id} Withdrawn`, `${u.legal_first_name} withdrew Dispute #${d.dispute_id}.`, "DISPUTE_WITHDRAWN", "admin-dispute-detail", d.dispute_id);
    addAudit(u.legal_first_name, "WITHDRAW_DISPUTE", `Dispute #${d.dispute_id}`);
    persist(); toast(`Dispute #${d.dispute_id} withdrawn cleanly.`, "info"); VB.renderAll();
  };

  global.acknowledgeDisputeResolution = function (disputeId) {
    const st = getState(); const u = currentUser(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!u || !d || d.raised_by !== u.user_id) { toast("Only the dispute raiser can acknowledge the decision.", "error"); return; }
    if (d.status !== "RESOLUTION_PROCESSING") { toast("No pending decision to acknowledge.", "warn"); return; }
    const nowIso = new Date().toISOString();
    d.acknowledged_at = nowIso;
    d.status_history = d.status_history || [];
    d.status_history.push({ status: d.status, by: `${u.legal_first_name} ${u.legal_last_name}`, note: "Dispute raiser acknowledged Admin decision; executing approved resolution.", at: nowIso });
    addAudit(u.legal_first_name, "ACKNOWLEDGE_DISPUTE", `Dispute #${d.dispute_id}`);
    VB.executeApprovedDisputeResolution(disputeId);
  };

  global.appealDisputeDecision = function (disputeId) {
    const st = getState(); const u = currentUser(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!u || !d || d.raised_by !== u.user_id) { toast("Only the dispute raiser can appeal.", "error"); return; }
    if (d.status !== "RESOLUTION_PROCESSING") { toast("Appeals apply while the decision is awaiting acknowledgement.", "warn"); return; }
    if (d.appeal_deadline && Date.now() > new Date(d.appeal_deadline).getTime()) { toast("The permitted appeal deadline has expired.", "error"); return; }
    if (d.appeal_submitted_at) { toast("An appeal has already been submitted on this dispute.", "warn"); return; }
    const reason = ((document.getElementById(`dispAppealReason_${disputeId}`) || {}).value || "").trim();
    if (!reason) { toast("Enter an appeal justification.", "warn"); return; }
    const evRaw = ((document.getElementById(`dispAppealEv_${disputeId}`) || {}).value || "").trim();
    const evArr = evRaw ? evRaw.split(",").map((x) => x.trim()).filter(Boolean) : [];
    const nowIso = new Date().toISOString();
    d.status = "APPEALED";
    d.appeal_submitted_at = nowIso;
    d.appeal_reason = reason;
    d.appeal_evidence = evArr;
    if (evArr.length) { d.evidence = (d.evidence || []).concat(evArr); }
    d.conversation_history = d.conversation_history || [];
    d.conversation_history.push({ by: `${u.legal_first_name} ${u.legal_last_name}`, role: "Claimant (Appeal)", text: reason, evidence: evArr, at: nowIso });
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "APPEALED", by: `${u.legal_first_name} ${u.legal_last_name}`, note: `Appealed Admin ruling: ${reason}`, at: nowIso });
    if (d.respondent_id) addNotification(d.respondent_id, `Dispute #${d.dispute_id} Appealed`, `${u.legal_first_name} appealed Admin's decision: ${reason}`, "DISPUTE_APPEALED", "dispute-detail", d.dispute_id);
    addNotification(99, `Dispute #${d.dispute_id} Appealed by Raiser`, `${reason}`, "DISPUTE_APPEALED", "admin-dispute-detail", d.dispute_id);
    addAudit(u.legal_first_name, "APPEAL_DISPUTE", `Dispute #${d.dispute_id}`);
    persist(); toast(`Appeal submitted on Dispute #${d.dispute_id}; settlement remains held pending Admin final ruling.`, "warn"); VB.renderAll();
  };

  global.submitDisputeReturnShipment = function (disputeId) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!d) return;
    d.return_logistics = d.return_logistics || {};
    d.return_logistics.required = true;
    d.return_logistics.courier = ((document.getElementById(`retCourier_${disputeId}`) || {}).value || "").trim() || "BlueDart Return";
    d.return_logistics.tracking_number = ((document.getElementById(`retTrack_${disputeId}`) || {}).value || "").trim() || `RET-${disputeId}`;
    d.return_logistics.dispatched_at = new Date().toISOString();
    d.status_history = d.status_history || [];
    d.status_history.push({ status: d.status, by: "Buyer", note: `Return shipped via ${d.return_logistics.courier} (${d.return_logistics.tracking_number})`, at: d.return_logistics.dispatched_at });
    if (d.respondent_id) addNotification(d.respondent_id, `Return Shipped for Dispute #${d.dispute_id}`, `Tracking: ${d.return_logistics.tracking_number}`, "RETURN_SHIPPED", "dispute-detail", d.dispute_id);
    addNotification(99, `Return Shipped on Dispute #${d.dispute_id}`, `Tracking ${d.return_logistics.tracking_number} submitted by buyer.`, "RETURN_SHIPPED", "admin-dispute-detail", d.dispute_id);
    persist(); toast("Return shipment tracking recorded.", "success"); VB.renderAll();
  };

  global.confirmDisputeReturnReceipt = function (disputeId) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === disputeId);
    if (!d || !d.return_logistics) return;
    d.return_logistics.received_at = new Date().toISOString();
    d.status_history = d.status_history || [];
    d.status_history.push({ status: d.status, by: "Seller", note: "Confirmed return parcel arrived; awaiting Admin condition check.", at: d.return_logistics.received_at });
    addNotification(99, `Return Received — Verify Condition on Dispute #${d.dispute_id}`, "Seller marked returned item received. Verify condition before executing refund.", "RETURN_RECEIVED", "admin-dispute-detail", d.dispute_id);
    persist(); toast("Return parcel receipt confirmed! Admin will inspect condition before refund.", "success"); VB.renderAll();
  };

  function renderProfileKyc() {
    const st = getState();
    const u = currentUser();
    if (!u) return renderNeedLogin();
    const activeTab = getTab("profileKyc", "KYC");
    const addr = st.addresses.find((a) => a.user_id === u.user_id) || {};
    const kyc = st.kyc_requests.find((k) => k.user_id === u.user_id);
    const rejFields = (kyc && kyc.rejected_fields) || [];
    const rejReasons = (kyc && kyc.rejected_field_reasons) || {};
    const isRejected = u.kyc_status === "REJECTED";

    return `
      <div class="page-head"><div><h1 class="page-title">Profile &amp; KYC Verification</h1><p class="page-sub">Manage personal information, delivery addresses, bank payout details, and compliance verification.</p></div>${statusPill(u.kyc_status)}</div>
      ${st.pendingIntent ? `<div class="notice notice-blue" style="margin-bottom:12px"><span><strong>Pending Destination:</strong> Once KYC is approved, you will automatically return to <strong>${esc(st.pendingIntent.actionName)}</strong>.</span></div>` : ""}
      ${renderTabs("profileKyc", "profileKyc", [
        { id: "PERSONAL", label: "Personal Information" },
        { id: "ADDRESS", label: "Address" },
        { id: "BANK", label: "Bank Details" },
        { id: "KYC", label: "KYC Verification" },
        { id: "SECURITY", label: "Security" }
      ])}

      ${activeTab === "PERSONAL" ? `
        <div class="card form-shell"><h3>Personal Information</h3>
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>First Name</label><input id="profFirst" value="${esc(u.legal_first_name)}" /></div>
            <div class="field"><label>Last Name</label><input id="profLast" value="${esc(u.legal_last_name)}" /></div>
            <div class="field"><label>Email</label><input id="profEmail" value="${esc(u.email)}" /></div>
            <div class="field"><label>Mobile</label><input id="profMobile" value="${esc(u.mobile_no)}" /></div>
            <div class="field"><label>Occupation</label><input id="profOcc" value="${esc(u.occupation)}" /></div>
          </div>
          <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="withSubmitLock(this, 'save_prof', () => saveProfilePersonal())">Save Personal Details</button>
        </div>
      ` : activeTab === "ADDRESS" ? `
        <div class="card form-shell"><h3>Saved Delivery &amp; Pickup Addresses</h3>
          <div class="kv-list" style="margin:12px 0">
            ${st.addresses.filter((a) => a.user_id === u.user_id).map((a) => `<div class="kv-item"><span class="kv-label">${esc(a.address_type)}</span><span class="kv-val">${esc(a.address_line)}, ${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}</span></div>`).join("")}
          </div>
          <div class="form-grid">
            <div class="field"><label>Street</label><input id="newAddrStreet" value="${esc(addr.address_line || "")}" /></div>
            <div class="field"><label>City</label><input id="newAddrCity" value="${esc(addr.city || "")}" /></div>
            <div class="field"><label>State</label><input id="newAddrState" value="${esc(addr.state || "")}" /></div>
            <div class="field"><label>Pincode</label><input id="newAddrPin" value="${esc(addr.pincode || "")}" /></div>
          </div>
          <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="withSubmitLock(this, 'add_addr', () => addUserAddress())">Save New Address</button>
        </div>
      ` : activeTab === "BANK" ? `
        <div class="card form-shell"><h3>Bank Account for Seller Payouts &amp; Refunds</h3>
          <div class="form-grid" style="margin-top:12px">
            <div class="field"><label>Account Holder</label><input id="bankHolder" value="${esc(u.account_holder_name)}" /></div>
            <div class="field"><label>Account Reference</label><input id="bankRef" value="${esc(u.bank_account_reference)}" /></div>
            <div class="field"><label>IFSC Code ${rejFields.includes("ifsc_code") ? `<span class="pill pill-red">Correction Required</span>` : ""}</label><input id="bankIfsc" value="${esc(u.ifsc_code)}" /></div>
          </div>
          ${rejReasons.ifsc_code ? `<div class="notice notice-red" style="margin-top:10px"><span><strong>Admin Remark:</strong> ${esc(rejReasons.ifsc_code)}</span></div>` : ""}
          <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="withSubmitLock(this, 'save_bank', () => saveBankDetails())">Save Bank Details</button>
        </div>
      ` : activeTab === "SECURITY" ? `
        <div class="card form-narrow"><h3>Account Security</h3>
          <div class="kv-list" style="margin:12px 0">
            <div class="kv-item"><span class="kv-label">Email Verified</span><span class="kv-val">${u.email_verified ? "Verified ✓" : "Pending"}</span></div>
            <div class="kv-item"><span class="kv-label">Mobile Verified</span><span class="kv-val">${u.mobile_verified ? "Verified ✓" : "Pending"}</span></div>
          </div>
          <div class="field" style="max-width:300px"><label>Update Password</label><input type="password" value="••••••••" /></div>
          <button type="button" class="btn btn-primary" style="margin-top:10px" onclick="toast('Security settings updated (Sandbox).','success')">Update Password</button>
        </div>
      ` : `
        <div class="grid-2">
          <div class="card">
            <h3>KYC Documents &amp; Submission</h3>
            ${isRejected && kyc ? `<div class="notice notice-red" style="margin:10px 0"><div><strong>Correction Required (${kyc.remaining_resubmissions} left):</strong> ${esc(kyc.admin_remarks)}</div></div>` : ""}
            <div class="form-grid" style="margin-top:10px">
              <div class="field"><label>PAN Number</label><input id="kycPan" value="${esc(kyc ? kyc.personal_details.pan : "")}" ${u.kyc_status === "APPROVED" ? "disabled" : ""} /></div>
              <div class="field"><label>ID Proof (PAN) ${rejFields.includes("id_proof") ? `<span class="pill pill-red">Rejected</span>` : ""}</label><input id="kycIdFile" value="${esc(kyc ? kyc.kyc_documents.id_proof : "PAN_Card_Scan.pdf")}" ${u.kyc_status === "APPROVED" || (isRejected && rejFields.length && !rejFields.includes("id_proof")) ? "disabled" : ""} />${rejReasons.id_proof ? `<span class="muted-xs" style="color:var(--red)">${esc(rejReasons.id_proof)}</span>` : ""}</div>
              <div class="field"><label>Address Proof ${rejFields.includes("address_proof") ? `<span class="pill pill-red">Rejected</span>` : ""}</label><input id="kycAddrFile" value="${esc(kyc ? kyc.kyc_documents.address_proof : "Passport_Copy.pdf")}" ${u.kyc_status === "APPROVED" || (isRejected && rejFields.length && !rejFields.includes("address_proof")) ? "disabled" : ""} /></div>
              <div class="field"><label>IFSC Code ${rejFields.includes("ifsc_code") ? `<span class="pill pill-red">Rejected</span>` : ""}</label><input id="kycIfscFile" value="${esc(u.ifsc_code)}" ${u.kyc_status === "APPROVED" || (isRejected && rejFields.length && !rejFields.includes("ifsc_code")) ? "disabled" : ""} />${rejReasons.ifsc_code ? `<span class="muted-xs" style="color:var(--red)">${esc(rejReasons.ifsc_code)}</span>` : ""}</div>
            </div>
            <div class="btn-row" style="margin-top:12px">
              ${u.kyc_status !== "APPROVED" ? `<button type="button" class="btn btn-primary" onclick="submitUserKyc()">${isRejected ? "Resubmit Corrected KYC" : "Submit KYC for Verification"}</button>` : `<span class="pill pill-green">✓ KYC Verified</span>`}
            </div>
          </div>

          <div class="card">
            <h3>Verification Timeline</h3>
            ${renderTimeline(kyc ? kyc.submission_history.map((h) => ({ title: `KYC ${h.status}`, time: Store.formatDateTime(h.submitted_at), desc: h.reason || "Submitted", tone: h.status === "APPROVED" ? "done" : h.status === "REJECTED" ? "danger" : "warn" })) : [{ title: "Not Yet Submitted", desc: "Upload PAN, Address Proof & IFSC above.", tone: "warn" }])}
          </div>
        </div>
      `}
    `;
  }

  global.saveProfilePersonal = function () {
    const u = currentUser(); if (!u) return;
    u.legal_first_name = (document.getElementById("profFirst") || {}).value || u.legal_first_name;
    u.legal_last_name = (document.getElementById("profLast") || {}).value || u.legal_last_name;
    u.email = (document.getElementById("profEmail") || {}).value || u.email;
    u.mobile_no = (document.getElementById("profMobile") || {}).value || u.mobile_no;
    u.occupation = (document.getElementById("profOcc") || {}).value || u.occupation;
    persist(); toast("Personal info saved.", "success"); VB.renderAll();
  };

  global.addUserAddress = function () {
    const st = getState(); const u = currentUser(); if (!u) return;
    st.addresses.push({ address_id: Store.nextId(st.addresses, "address_id"), user_id: u.user_id, address_line: (document.getElementById("newAddrStreet") || {}).value || "New Street", city: (document.getElementById("newAddrCity") || {}).value || "Mumbai", state: (document.getElementById("newAddrState") || {}).value || "Maharashtra", country: "India", pincode: (document.getElementById("newAddrPin") || {}).value || "400001", address_type: "OFFICE", is_default: false });
    persist(); toast("Address added.", "success"); VB.renderScreenOnly();
  };

  global.saveBankDetails = function () {
    const u = currentUser(); if (!u) return;
    u.account_holder_name = (document.getElementById("bankHolder") || {}).value || u.account_holder_name;
    u.bank_account_reference = (document.getElementById("bankRef") || {}).value || u.bank_account_reference;
    u.ifsc_code = (document.getElementById("bankIfsc") || {}).value || u.ifsc_code;
    persist(); toast("Bank details saved.", "success"); VB.renderScreenOnly();
  };

  global.submitUserKyc = function () {
    const st = getState(); const u = currentUser(); if (!u) return;
    const pan = (document.getElementById("kycPan") || {}).value || "ABCDE0000F";
    const idFile = (document.getElementById("kycIdFile") || {}).value || "PAN_Clear.pdf";
    const addrFile = (document.getElementById("kycAddrFile") || {}).value || "Passport.pdf";
    const ifsc = (document.getElementById("kycIfscFile") || {}).value || u.ifsc_code;
    u.ifsc_code = ifsc;
    let kyc = st.kyc_requests.find((k) => k.user_id === u.user_id);
    if (kyc) {
      kyc.kyc_documents.id_proof = idFile;
      kyc.kyc_documents.address_proof = addrFile;
      kyc.personal_details.pan = pan;
      kyc.status = "PENDING";
      kyc.remaining_resubmissions = Math.max(0, kyc.remaining_resubmissions - 1);
      kyc.submission_history.push({ version: kyc.submission_history.length + 1, submitted_at: new Date().toISOString(), status: "PENDING" });
    } else {
      kyc = { kyc_id: Store.nextId(st.kyc_requests, "kyc_id"), user_id: u.user_id, kyc_documents: { id_proof: idFile, address_proof: addrFile, selfie: "Selfie.jpg" }, personal_details: { full_name: `${u.legal_first_name} ${u.legal_last_name}`, dob: u.dob, pan }, remaining_resubmissions: st.platform_settings.max_kyc_resubmissions, submission_history: [{ version: 1, submitted_at: new Date().toISOString(), status: "PENDING" }], rejected_fields: [], rejected_field_reasons: {}, status: "PENDING", admin_remarks: "", reviewed_by: null, submitted_at: new Date().toISOString(), reviewed_at: null };
      st.kyc_requests.unshift(kyc);
    }
    u.kyc_status = "PENDING";
    addAudit(u.legal_first_name, "SUBMIT_KYC", `KYC #${kyc.kyc_id}`);
    persist();
    toast("KYC submitted for Admin review!", "success");
    VB.renderAll();
  };

  registerScreens({
    dashboard: renderDashboard,
    "my-bids": renderMyBids,
    watchlist: renderWatchlist,
    "my-purchases": renderMyPurchases,
    "purchase-detail": renderPurchaseDetail,
    "product-requests": renderProductRequests,
    "request-new": renderRequestNew,
    "request-detail": renderRequestDetail,
    "my-auctions": renderMyAuctions,
    "seller-auction-detail": renderSellerAuctionDetail,
    "sales-delivery": renderSalesDelivery,
    "sale-detail": renderSaleDetail,
    "earnings-reports": renderEarningsReports,
    transactions: renderTransactions,
    disputes: renderDisputes,
    "dispute-detail": renderDisputeDetail,
    "profile-kyc": renderProfileKyc
  });
})(window);
