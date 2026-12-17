// Voltage Bids Public Storefront, Participation, Live Bidding, Checkout, Auth & Notifications Views
(function (global) {
  const VB = global.VB;
  const {
    Store, getState, persist, uiFilters, uiPages, matchesQuery, renderSearchBar, renderBreadcrumbs,
    paginate, renderPagination, renderLotArtwork, getFormatExplainer, currentUser, getUser,
    getProduct, getCategory, getAuction, getAddress, getResultForAuction, getParticipant, esc, icon, toast,
    statusPill, addNotification, addAudit, openModal, closeModal, navigate, guardProtectedAction,
    resumePendingIntent, renderActionMenu, getAuctionBids, recalculateAuctionPrice, isSealedAuction,
    isProxyEnabledEffective, isBuyNowEnabledEffective, isAntiSnipingEnabledEffective,
    processProxyAutoBids, applyAntiSnipingIfNeeded, refundOtherParticipants, finalizeAuction, registerScreens
  } = VB;

  global.handleSellEntry = function () {
    const st = getState();
    st.wizardStep = 1;
    if (guardProtectedAction("request-new", "consign an item for auction")) {
      navigate("request-new");
    }
  };
  global.handleSellFromS1 = global.handleSellEntry;

  global.setS1QuickTab = function (tab) {
    uiFilters.s1QuickTab = tab;
    uiPages.browse = 1;
    VB.renderScreenOnly();
  };

  global.setMediaIdx = function (idx) {
    uiFilters.s2MediaIdx = idx;
    VB.renderScreenOnly();
  };

  let _galleryTouchX = null;
  global.handleGalleryTouchStart = function (e) {
    if (e && e.touches && e.touches[0]) _galleryTouchX = e.touches[0].clientX;
  };
  global.handleGalleryTouchEnd = function (e, total) {
    if (_galleryTouchX === null || !e || !e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - _galleryTouchX;
    _galleryTouchX = null;
    if (Math.abs(dx) < 36) return;
    global.stepAuctionMedia(dx < 0 ? 1 : -1, total);
  };
  global.stepAuctionMedia = function (dir, total) {
    const count = Math.max(1, Number(total) || 1);
    const curr = Number(uiFilters.s2MediaIdx) || 0;
    uiFilters.s2MediaIdx = (curr + dir + count) % count;
    VB.renderScreenOnly();
  };

  global.selectHomeCategory = function (catId) {
    uiFilters.s1Category = catId ? String(catId) : "";
    uiPages.browse = 1;
    navigate("browse");
  };

  function getActiveBrowseFilterCount() {
    let n = 0;
    if (uiFilters.s1Category) n++;
    if (uiFilters.s1Condition) n++;
    if (uiFilters.s1Location) n++;
    if (uiFilters.s1MinPrice) n++;
    if (uiFilters.s1MaxPrice) n++;
    if (uiFilters.s1Format) n++;
    if (uiFilters.s1DateRange) n++;
    return n;
  }

  global.removeBrowseFilter = function (key) {
    if (key === "s1Price") {
      uiFilters.s1MinPrice = "";
      uiFilters.s1MaxPrice = "";
    } else if (key in uiFilters) {
      uiFilters[key] = key === "s1QuickTab" ? "ALL" : "";
    }
    uiPages.browse = 1;
    VB.renderScreenOnly();
  };

  global.resetAllBrowseFilters = function () {
    Object.assign(uiFilters, {
      s1Search: "", s1Category: "", s1Condition: "", s1Location: "",
      s1MinPrice: "", s1MaxPrice: "", s1QuickTab: "ALL",
      s1Format: "", s1DateRange: "", s1Sort: "FEATURED"
    });
    uiPages.browse = 1;
    VB.renderScreenOnly();
  };

  global.openBrowseFilterSheet = function () {
    const st = getState();
    const backdrop = document.getElementById("filterSheetBackdrop");
    const box = document.getElementById("filterSheetBox");
    if (!backdrop || !box) return;
    const cats = (st.categories || []).filter((c) => c.is_active);
    box.innerHTML = `
      <div class="modal-header">
        <h3>Filter &amp; Refine Lots</h3>
        <button type="button" class="btn btn-sm btn-ghost" onclick="closeBrowseFilterSheet()" aria-label="Close filters">${icon("x", 16)}</button>
      </div>
      <div class="modal-body filter-sheet-body">
        <details class="filter-accordion" open>
          <summary>Category</summary>
          <div class="filter-accordion-body">
            <select id="sheetCat">
              <option value="">All Categories</option>
              ${cats.map((c) => `<option value="${c.category_id}" ${uiFilters.s1Category == c.category_id ? "selected" : ""}>${esc(c.category_name)}</option>`).join("")}
            </select>
          </div>
        </details>
        <details class="filter-accordion" open>
          <summary>Price Range (₹)</summary>
          <div class="filter-accordion-body form-grid">
            <div class="field"><label>Min ₹</label><input type="number" id="sheetMinPrice" placeholder="0" value="${esc(uiFilters.s1MinPrice)}" /></div>
            <div class="field"><label>Max ₹</label><input type="number" id="sheetMaxPrice" placeholder="Any" value="${esc(uiFilters.s1MaxPrice)}" /></div>
          </div>
        </details>
        <details class="filter-accordion" ${uiFilters.s1Format ? "open" : ""}>
          <summary>Auction Type</summary>
          <div class="filter-accordion-body">
            <select id="sheetFormat">
              <option value="">All Formats</option>
              <option value="Open-bid" ${uiFilters.s1Format === "Open-bid" ? "selected" : ""}>Open-bid</option>
              <option value="First-price sealed" ${uiFilters.s1Format === "First-price sealed" ? "selected" : ""}>First-price sealed</option>
              <option value="Second-price sealed" ${uiFilters.s1Format === "Second-price sealed" ? "selected" : ""}>Second-price sealed</option>
              <option value="Buy Now" ${uiFilters.s1Format === "Buy Now" ? "selected" : ""}>Buy Now</option>
            </select>
          </div>
        </details>
        <details class="filter-accordion" ${uiFilters.s1Condition ? "open" : ""}>
          <summary>Condition</summary>
          <div class="filter-accordion-body">
            <select id="sheetCondition">
              <option value="">Any Condition</option>
              <option value="MINT" ${uiFilters.s1Condition === "MINT" ? "selected" : ""}>MINT</option>
              <option value="USED" ${uiFilters.s1Condition === "USED" ? "selected" : ""}>USED</option>
            </select>
          </div>
        </details>
        <details class="filter-accordion" ${uiFilters.s1Location ? "open" : ""}>
          <summary>Location (City)</summary>
          <div class="filter-accordion-body">
            <input type="text" id="sheetLocation" placeholder="e.g. Mumbai, Bengaluru..." value="${esc(uiFilters.s1Location)}" />
          </div>
        </details>
        <details class="filter-accordion" ${uiFilters.s1DateRange ? "open" : ""}>
          <summary>Auction Schedule &amp; Status</summary>
          <div class="filter-accordion-body">
            <select id="sheetDateRange">
              <option value="">Any Timeframe</option>
              <option value="LIVE_NOW" ${uiFilters.s1DateRange === "LIVE_NOW" ? "selected" : ""}>Live Right Now</option>
              <option value="ENDING_24H" ${uiFilters.s1DateRange === "ENDING_24H" ? "selected" : ""}>Ending Within 24h</option>
              <option value="STARTING_24H" ${uiFilters.s1DateRange === "STARTING_24H" ? "selected" : ""}>Starting Within 24h</option>
            </select>
          </div>
        </details>
      </div>
      <div class="modal-footer filter-sheet-footer">
        <button type="button" class="btn btn-secondary" onclick="clearBrowseFilterSheet()">Clear All</button>
        <button type="button" class="btn btn-primary" onclick="applyBrowseFilterSheet()">Apply Filters</button>
      </div>
    `;
    backdrop.classList.remove("hidden");
  };

  global.closeBrowseFilterSheet = function () {
    const backdrop = document.getElementById("filterSheetBackdrop");
    if (backdrop) backdrop.classList.add("hidden");
  };

  global.applyBrowseFilterSheet = function () {
    uiFilters.s1Category = (document.getElementById("sheetCat") || {}).value || "";
    uiFilters.s1MinPrice = (document.getElementById("sheetMinPrice") || {}).value || "";
    uiFilters.s1MaxPrice = (document.getElementById("sheetMaxPrice") || {}).value || "";
    uiFilters.s1Format = (document.getElementById("sheetFormat") || {}).value || "";
    uiFilters.s1Condition = (document.getElementById("sheetCondition") || {}).value || "";
    uiFilters.s1Location = ((document.getElementById("sheetLocation") || {}).value || "").trim();
    uiFilters.s1DateRange = (document.getElementById("sheetDateRange") || {}).value || "";
    uiPages.browse = 1;
    global.closeBrowseFilterSheet();
    VB.renderScreenOnly();
  };

  global.clearBrowseFilterSheet = function () {
    global.resetAllBrowseFilters();
    global.closeBrowseFilterSheet();
  };

  function toggleWatchlist(auctionId) {
    const u = currentUser();
    const st = getState();
    if (!u) {
      guardProtectedAction("auction-detail", "save lots to your watchlist", { auctionId });
      return;
    }
    const idx = st.watchlists.findIndex((w) => w.user_id === u.user_id && w.auction_id === auctionId);
    if (idx >= 0) {
      st.watchlists.splice(idx, 1);
      toast("Removed from Watchlist.");
    } else {
      st.watchlists.push({ watchlist_id: Store.nextId(st.watchlists, "watchlist_id"), user_id: u.user_id, auction_id: auctionId, reminder_enabled: true });
      toast("Added to Watchlist with start reminders enabled.", "success");
    }
    persist();
    VB.renderAll();
  }
  global.toggleWatchlist = toggleWatchlist;

  global.toggleReminderFromDetail = function (auctionId, isWatched) {
    if (!currentUser()) {
      guardProtectedAction("auction-detail", "set an auction reminder", { auctionId });
      return;
    }
    if (!isWatched) {
      toggleWatchlist(auctionId);
    } else {
      toast(`Start reminder is active for Lot #${auctionId}.`, "success");
    }
  };

  global.toggleWatchReminder = function (watchlistId) {
    const st = getState();
    const w = st.watchlists.find((x) => x.watchlist_id === Number(watchlistId));
    if (!w) return;
    w.reminder_enabled = !w.reminder_enabled;
    toast(w.reminder_enabled ? "Closing/start reminder enabled." : "Reminder paused.", "info");
    persist();
    VB.renderScreenOnly();
  };

  global.joinAuctionGuard = function (auctionId) {
    const a = getAuction(auctionId);
    if (!a) return;
    const u = currentUser();
    if (!u) {
      if (a.status !== "UPCOMING") { toast("Participation closes once an auction starts.", "warn"); return; }
      guardProtectedAction("participation", `register & pay deposit for Lot #${auctionId}`, { auctionId });
      return;
    }
    const regCheck = VB.validateParticipantRegistration(a, u);
    if (!regCheck.eligible) {
      toast(regCheck.reason, regCheck.reason.includes("Approved KYC") ? "warn" : "error");
      if (regCheck.reason.includes("Approved KYC")) {
        getState().pendingIntent = { screen: "participation", actionName: `register for Lot #${auctionId}`, opts: { auctionId } };
        getState().uiTabs.profileKyc = "KYC";
        persist();
        navigate("profile-kyc");
      }
      return;
    }
    navigate("participation", { auctionId });
  };

  global.triggerBuyNow = function (auctionId) {
    const st = getState();
    const a = getAuction(auctionId);
    if (!a) return;
    const u = currentUser();
    if (u && u.user_id === a.seller_id) {
      toast("Sellers cannot buy their own lot.", "error");
      return;
    }
    if (!guardProtectedAction("checkout", `purchase Lot #${auctionId} via Buy Now`, { auctionId })) return;
    if (a.status === "COMPLETED") { toast("Auction already completed.", "error"); return; }
    if (!isBuyNowEnabledEffective(a) || !a.buy_now_price) { toast("Buy Now unavailable for this lot.", "error"); return; }
    const buyer = currentUser();
    let part = getParticipant(a.auction_id, buyer.user_id);
    if (!part) {
      part = {
        participant_id: Store.nextId(st.auction_participants, "participant_id"),
        user_id: buyer.user_id,
        auction_id: a.auction_id,
        deposit_amount: 0,
        deposit_status: "N/A",
        entry_fee_amount: 0,
        entry_fee_status: "N/A",
        max_proxy_bid_price: 0,
        proxy_bidding_enabled: false,
        terms_accepted_at: new Date().toISOString(),
        status: "WINNER",
        joined_at: new Date().toISOString()
      };
      st.auction_participants.push(part);
    } else {
      part.status = "WINNER";
    }
    a.status = "COMPLETED";
    a.current_price = a.buy_now_price;
    a.end_time = new Date().toISOString();
    refundOtherParticipants(a, part.participant_id, "Closed via Buy Now — deposit refunded");
    const depositAdj = part.deposit_status === "HELD" ? part.deposit_amount : 0;
    const remaining = Math.max(0, a.buy_now_price - depositAdj);
    const deadline = new Date(Date.now() + a.payment_deadline_hours * 3600000).toISOString();
    st.auction_results.push({
      result_id: Store.nextId(st.auction_results, "result_id"),
      auction_id: a.auction_id,
      winner_user_id: buyer.user_id,
      winner_participant_id: part.participant_id,
      winning_bid_amount: a.buy_now_price,
      final_payable_price: a.buy_now_price,
      deposit_adjusted: depositAdj,
      remaining_payment: remaining,
      payment_deadline: deadline,
      payment_status: "PENDING",
      sale_method: "BUY_NOW",
      result_status: "SOLD",
      review_status: "NORMAL",
      admin_remarks: "",
      declared_at: new Date().toISOString()
    });
    addAudit(buyer.legal_first_name, "BUY_NOW", `Auction #${a.auction_id} at ${Store.formatINR(a.buy_now_price)}`);
    toast("Buy Now locked! Complete delivery address & payment.", "success");
    navigate("checkout", { auctionId: a.auction_id });
  };

  function renderAuctionCard(a) {
    const p = getProduct(a.product_id);
    const cat = p ? getCategory(p.category_id) : null;
    const addr = p ? getAddress(p.address_id) : null;
    const u = currentUser();
    const bids = getAuctionBids(a.auction_id);
    const part = u ? getParticipant(a.auction_id, u.user_id) : null;
    const isBuyNow = isBuyNowEnabledEffective(a);
    const displayPrice = a.status === "COMPLETED" && !u ? "Closed" : isSealedAuction(a) ? `Min ${Store.formatINR(a.base_price)}` : Store.formatINR(a.current_price);
    return `
      <div class="card card-lot">
        <div class="lot-thumb" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">
          ${renderLotArtwork(p, 118)}
          <div class="lot-badge-tl">${statusPill(a.status)}</div>
          <div class="lot-badge-tr"><span class="pill pill-navy">${esc(a.auction_type)}</span></div>
        </div>
        <div class="lot-body">
          <div class="lot-cat">${esc(cat ? cat.category_name : "Collectible")} · ${addr ? esc(addr.city) : "India"}</div>
          <h3 class="lot-title" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">${esc(p ? p.title : `Lot #${a.auction_id}`)}</h3>
          <div class="muted-xs">${esc(p ? `${p.brand} · ${p.condition}` : "")}${part ? ` · <strong style="color:var(--green)">Registered ✓</strong>` : ""}</div>
          <div class="lot-price-row">
            <div>
              <div class="price-caption">${a.status === "UPCOMING" ? "Opening Price" : isSealedAuction(a) ? "Sealed Format" : a.status === "COMPLETED" ? (u ? "Final Price" : "Auction Closed") : "Current Bid"}</div>
              <div class="price-main">${displayPrice}</div>
            </div>
            <div style="text-align:right">
              <div class="price-caption">${a.status === "UPCOMING" ? "Starts In" : a.status === "LIVE" ? "Time Left" : "Bids"}</div>
              <div class="countdown-chip ${a.status === "LIVE" ? "live" : ""}">${a.status === "UPCOMING" ? Store.formatCountdown(a.start_time) : a.status === "LIVE" ? Store.formatCountdown(a.end_time) : (u ? `${bids.length} bids` : "Ended")}</div>
            </div>
          </div>
          <div class="between" style="margin-top:4px;gap:6px">
            <button type="button" class="btn btn-sm btn-primary" style="flex:1" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">${a.status === "LIVE" ? "View Live Lot" : a.status === "UPCOMING" ? "Inspect & Join" : "Inspect Lot"}</button>
            ${isBuyNow && a.status !== "COMPLETED" ? `<span class="pill pill-blue">Buy Now ${Store.formatINR(a.buy_now_price)}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  // ----------------------------------------------------------
  // HOME LANDING PAGE
  // ----------------------------------------------------------
  function renderHome() {
    const st = getState();
    const u = currentUser();
    const prodMap = Object.fromEntries(st.products.map((p) => [p.product_id, p]));
    const liveLots = st.auctions.filter((a) => a.status === "LIVE" && prodMap[a.product_id] && prodMap[a.product_id].listed);
    const upcomingLots = st.auctions.filter((a) => a.status === "UPCOMING" && prodMap[a.product_id] && prodMap[a.product_id].listed);
    const spotlight = liveLots[0] || upcomingLots[0] || st.auctions[0];
    const spotProd = spotlight ? getProduct(spotlight.product_id) : null;

    return `
      <section class="editorial-hero">
        <div>
          <span class="hero-eyebrow">Voltage Bids · Verified Collectibles &amp; Heritage Marketplace</span>
          <h1>Curated auctions backed by escrow protection &amp; provenance vetting.</h1>
          <p>Browse live and upcoming sales across vintage horology, rare numismatics, fine art, and classic optical instruments. Complete KYC once to unlock both bidding and consigning.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-gold" onclick="navigate('browse')">Explore All Auctions →</button>
            <button type="button" class="btn hero-btn-ghost" onclick="handleSellEntry()">Sell an Item</button>
            ${!u ? `<button type="button" class="btn hero-btn-ghost" onclick="navigate('auth')">Login / Signup</button>` : `<button type="button" class="btn hero-btn-ghost" onclick="navigate('${u.role === "ADMIN" ? "admin-dashboard" : "dashboard"}')">Open Workspace</button>`}
          </div>
        </div>
        ${spotlight && spotProd ? `
          <div class="spotlight-card" onclick="navigate('auction-detail', { auctionId: ${spotlight.auction_id} })" style="cursor:pointer">
            <div class="spotlight-thumb">${renderLotArtwork(spotProd, 124)}</div>
            <div style="min-width:0">
              <div class="btn-row" style="margin-bottom:6px">${statusPill(spotlight.status)}<span class="pill pill-navy">${esc(spotlight.auction_type)}</span></div>
              <div style="font-size:15px;font-weight:700;margin-bottom:4px">${esc(spotProd.title)}</div>
              <div class="hero-meta" style="margin:6px 0 8px">
                <div><div style="font-size:11px;opacity:0.7">Current Price</div><strong>${Store.formatINR(spotlight.current_price)}</strong></div>
                <div><div style="font-size:11px;opacity:0.7">Closes In</div><strong>${Store.formatCountdown(spotlight.end_time)}</strong></div>
              </div>
              <span class="btn btn-sm btn-gold">Inspect Spotlight Lot →</span>
            </div>
          </div>
        ` : ""}
      </section>

      <div class="trust-strip h-scroll-cards">
        <div class="trust-pill"><div><strong>1. Single Verified Account</strong><span>One KYC unlocks both Buying &amp; Selling workflows</span></div><span class="pill pill-blue">KYC Gated</span></div>
        <div class="trust-pill"><div><strong>2. Pre-Start Participation</strong><span>Register on Upcoming lots before live countdown begins</span></div><span class="pill pill-green">Escrow Held</span></div>
        <div class="trust-pill"><div><strong>3. Dispatch-Triggered Payout</strong><span>Buyer assumes transit after dispatch; seller settled instantly</span></div><span class="pill pill-amber">Verified Proof</span></div>
      </div>

      <div class="h-scroll-chips" aria-label="Browse by category">
        <button type="button" class="tab-btn ${!uiFilters.s1Category ? "active" : ""}" onclick="selectHomeCategory('')">All Categories</button>
        ${st.categories.filter((c) => c.is_active).map((c) => `<button type="button" class="tab-btn" onclick="selectHomeCategory(${c.category_id})">${esc(c.category_name)}</button>`).join("")}
      </div>

      <div class="page-head">
        <div><h2 class="section-title">Featured Live &amp; Upcoming Lots</h2><p class="page-sub">Publicly inspectable catalog items. Sign in and verify KYC to register, bid, or sell.</p></div>
        <button type="button" class="btn btn-sm btn-primary" onclick="navigate('browse')">Browse Full Catalog (${st.auctions.filter((a) => prodMap[a.product_id] && prodMap[a.product_id].listed).length}) →</button>
      </div>
      <div class="lot-grid home-featured-scroll">${liveLots.concat(upcomingLots).slice(0, 8).map(renderAuctionCard).join("")}</div>
    `;
  }

  // ----------------------------------------------------------
  // BROWSE AUCTIONS CATALOG (S1)
  // ----------------------------------------------------------
  function renderBrowse() {
    const st = getState();
    const prodMap = Object.fromEntries(st.products.map((p) => [p.product_id, p]));
    const nowMs = Date.now();
    const filtered = st.auctions.filter((a) => {
      if (a.status === "DRAFT" || a.status === "CANCELLED") return false;
      const p = prodMap[a.product_id];
      if (!p || p.listed === false) return false;
      const addr = getAddress(p.address_id);
      const cat = getCategory(p.category_id);
      if (!matchesQuery(uiFilters.s1Search, a.auction_id, p.title, p.brand, cat && cat.category_name, a.auction_type, a.status, addr && addr.city)) return false;
      if (uiFilters.s1QuickTab === "LIVE" && a.status !== "LIVE") return false;
      if (uiFilters.s1QuickTab === "UPCOMING" && a.status !== "UPCOMING") return false;
      if (uiFilters.s1QuickTab === "COMPLETED" && a.status !== "COMPLETED") return false;
      if (uiFilters.s1QuickTab === "BUY_NOW" && !isBuyNowEnabledEffective(a)) return false;
      if (uiFilters.s1Category && String(p.category_id) !== uiFilters.s1Category) return false;
      if (uiFilters.s1Condition && p.condition !== uiFilters.s1Condition) return false;
      if (uiFilters.s1Format && a.auction_type !== uiFilters.s1Format) return false;
      if (uiFilters.s1Location && (!addr || !addr.city.toLowerCase().includes(uiFilters.s1Location.toLowerCase()))) return false;
      if (uiFilters.s1DateRange === "LIVE_NOW" && a.status !== "LIVE") return false;
      if (uiFilters.s1DateRange === "ENDING_24H") {
        const eMs = new Date(a.end_time).getTime();
        if (a.status !== "LIVE" || isNaN(eMs) || eMs - nowMs > 86400000) return false;
      }
      if (uiFilters.s1DateRange === "STARTING_24H") {
        const sMs = new Date(a.start_time).getTime();
        if (a.status !== "UPCOMING" || isNaN(sMs) || sMs - nowMs > 86400000) return false;
      }
      const priceToCheck = a.current_price || a.base_price;
      if (uiFilters.s1MinPrice && priceToCheck < Number(uiFilters.s1MinPrice)) return false;
      if (uiFilters.s1MaxPrice && priceToCheck > Number(uiFilters.s1MaxPrice)) return false;
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const pa = a.current_price || a.base_price;
      const pb = b.current_price || b.base_price;
      if (uiFilters.s1Sort === "PRICE_ASC") return pa - pb;
      if (uiFilters.s1Sort === "PRICE_DESC") return pb - pa;
      if (uiFilters.s1Sort === "ENDING_SOON") return new Date(a.end_time).getTime() - new Date(b.end_time).getTime();
      if (uiFilters.s1Sort === "BIDS_DESC") return getAuctionBids(b.auction_id).length - getAuctionBids(a.auction_id).length;
      return 0;
    });

    const pageInfo = paginate(sorted, "browse", 6);
    const tabs = [
      { id: "ALL", label: "All Listed" },
      { id: "LIVE", label: "Live Now" },
      { id: "UPCOMING", label: "Upcoming (Open to Join)" },
      { id: "COMPLETED", label: "Closed Lots" },
      { id: "BUY_NOW", label: "Buy Now Enabled" }
    ];
    const activeFilterCount = getActiveBrowseFilterCount();
    const appliedChips = [];
    if (uiFilters.s1Category) {
      const c = getCategory(uiFilters.s1Category);
      appliedChips.push({ key: "s1Category", label: `Category: ${c ? c.category_name : uiFilters.s1Category}` });
    }
    if (uiFilters.s1Format) appliedChips.push({ key: "s1Format", label: `Format: ${uiFilters.s1Format}` });
    if (uiFilters.s1Condition) appliedChips.push({ key: "s1Condition", label: `Condition: ${uiFilters.s1Condition}` });
    if (uiFilters.s1Location) appliedChips.push({ key: "s1Location", label: `City: ${uiFilters.s1Location}` });
    if (uiFilters.s1MinPrice || uiFilters.s1MaxPrice) {
      appliedChips.push({ key: "s1Price", label: `Price: ${uiFilters.s1MinPrice ? Store.formatINR(uiFilters.s1MinPrice) : "₹0"} – ${uiFilters.s1MaxPrice ? Store.formatINR(uiFilters.s1MaxPrice) : "Any"}` });
    }
    if (uiFilters.s1DateRange) appliedChips.push({ key: "s1DateRange", label: `Schedule: ${uiFilters.s1DateRange.replace(/_/g, " ")}` });

    return `
      <div class="page-head">
        <div><h1 class="page-title">Browse Auctions</h1><p class="page-sub">Search live, upcoming, and closed curated lots across all heritage categories.</p></div>
        <div class="tabs" role="tablist">
          ${tabs.map((t) => `<button type="button" class="tab-btn ${uiFilters.s1QuickTab === t.id ? "active" : ""}" onclick="setS1QuickTab('${t.id}')">${esc(t.label)}</button>`).join("")}
        </div>
      </div>

      <div class="browse-mobile-toolbar">
        <div class="search-input-wrap" style="flex:1 1 100%">${icon("search", 15)}<input id="searchInput_s1SearchMobile" type="text" placeholder="Search watch, Leica, coin, city..." value="${esc(uiFilters.s1Search)}" oninput="setSearchFilter('s1Search', 'browse', this.value)" /></div>
        <div class="browse-mobile-actions">
          <button type="button" class="btn btn-secondary filter-trigger-btn" onclick="openBrowseFilterSheet()">
            ${icon("sliders", 15)}
            <span>Filters</span>
            ${activeFilterCount ? `<span class="pill pill-blue">${activeFilterCount}</span>` : ""}
          </button>
          <select class="sort-select-mobile" aria-label="Sort auctions" onchange="uiFilters.s1Sort=this.value; uiPages.browse=1; VB.renderScreenOnly()">
            <option value="FEATURED" ${uiFilters.s1Sort === "FEATURED" ? "selected" : ""}>Sort: Featured</option>
            <option value="ENDING_SOON" ${uiFilters.s1Sort === "ENDING_SOON" ? "selected" : ""}>Sort: Ending Soon</option>
            <option value="PRICE_ASC" ${uiFilters.s1Sort === "PRICE_ASC" ? "selected" : ""}>Sort: Price Low → High</option>
            <option value="PRICE_DESC" ${uiFilters.s1Sort === "PRICE_DESC" ? "selected" : ""}>Sort: Price High → Low</option>
            <option value="BIDS_DESC" ${uiFilters.s1Sort === "BIDS_DESC" ? "selected" : ""}>Sort: Most Bids</option>
          </select>
        </div>
      </div>

      <div class="filter-bar browse-desktop-filters">
        <div class="field"><label>Keyword Search</label><div class="search-input-wrap">${icon("search", 15)}<input id="searchInput_s1Search" type="text" placeholder="Watch, Leica, coin, city, lot #..." value="${esc(uiFilters.s1Search)}" oninput="setSearchFilter('s1Search', 'browse', this.value)" /></div></div>
        <div class="field"><label>Category</label><select onchange="uiFilters.s1Category=this.value; uiPages.browse=1; VB.renderScreenOnly()"><option value="">All Categories</option>${st.categories.filter((c) => c.is_active).map((c) => `<option value="${c.category_id}" ${uiFilters.s1Category == c.category_id ? "selected" : ""}>${esc(c.category_name)}</option>`).join("")}</select></div>
        <div class="field filter-field-sm"><label>Condition</label><select onchange="uiFilters.s1Condition=this.value; uiPages.browse=1; VB.renderScreenOnly()"><option value="">Any</option><option value="MINT" ${uiFilters.s1Condition === "MINT" ? "selected" : ""}>MINT</option><option value="USED" ${uiFilters.s1Condition === "USED" ? "selected" : ""}>USED</option></select></div>
        <div class="field filter-field-sm"><label>City</label><input type="text" placeholder="Mumbai..." value="${esc(uiFilters.s1Location)}" oninput="uiFilters.s1Location=this.value; uiPages.browse=1; VB.renderScreenOnly()" /></div>
        <div class="field filter-field-sm"><label>Min ₹</label><input type="number" value="${esc(uiFilters.s1MinPrice)}" oninput="uiFilters.s1MinPrice=this.value; uiPages.browse=1; VB.renderScreenOnly()" /></div>
        <div class="field filter-field-sm"><label>Max ₹</label><input type="number" value="${esc(uiFilters.s1MaxPrice)}" oninput="uiFilters.s1MaxPrice=this.value; uiPages.browse=1; VB.renderScreenOnly()" /></div>
        <div class="field filter-field-md"><label>Sort By</label><select onchange="uiFilters.s1Sort=this.value; uiPages.browse=1; VB.renderScreenOnly()"><option value="FEATURED" ${uiFilters.s1Sort === "FEATURED" ? "selected" : ""}>Featured</option><option value="ENDING_SOON" ${uiFilters.s1Sort === "ENDING_SOON" ? "selected" : ""}>Ending Soon</option><option value="PRICE_ASC" ${uiFilters.s1Sort === "PRICE_ASC" ? "selected" : ""}>Price: Low to High</option><option value="PRICE_DESC" ${uiFilters.s1Sort === "PRICE_DESC" ? "selected" : ""}>Price: High to Low</option><option value="BIDS_DESC" ${uiFilters.s1Sort === "BIDS_DESC" ? "selected" : ""}>Most Bids</option></select></div>
        <button type="button" class="btn btn-sm btn-secondary" onclick="openBrowseFilterSheet()">More Filters${activeFilterCount ? ` (${activeFilterCount})` : ""}</button>
        <button type="button" class="btn btn-sm btn-ghost" onclick="resetAllBrowseFilters()">Reset</button>
      </div>

      ${appliedChips.length ? `
        <div class="applied-chips-row" aria-label="Applied filters">
          ${appliedChips.map((ch) => `<button type="button" class="filter-chip" onclick="removeBrowseFilter('${ch.key}')"><span>${esc(ch.label)}</span><span aria-hidden="true">×</span></button>`).join("")}
          <button type="button" class="filter-chip filter-chip-clear" onclick="resetAllBrowseFilters()">Clear All</button>
        </div>
      ` : ""}

      ${pageInfo.total === 0 ? `<div class="empty-state">No listed auctions match your criteria.</div>` : `<div class="lot-grid">${pageInfo.slice.map(renderAuctionCard).join("")}</div>`}
      ${renderPagination("browse", pageInfo)}
    `;
  }

  // ----------------------------------------------------------
  // AUCTION DETAILS (S2)
  // ----------------------------------------------------------
  function renderAuctionDetail() {
    const st = getState();
    const a = getAuction(st.selectedAuctionId) || st.auctions[0];
    if (!a) return `<div class="empty-state">Lot not found.</div>`;
    const p = getProduct(a.product_id);
    const cat = p ? getCategory(p.category_id) : null;
    const addr = p ? getAddress(p.address_id) : null;
    const seller = getUser(a.seller_id);
    const u = currentUser();
    const isAdmin = u && u.role === "ADMIN";
    const isSeller = u && u.user_id === a.seller_id;
    const isWatched = u && st.watchlists.some((w) => w.user_id === u.user_id && w.auction_id === a.auction_id);
    const part = u ? getParticipant(a.auction_id, u.user_id) : null;
    const depositAmt = Math.round(a.base_price * (a.security_deposit_percentage / 100));
    const res = getResultForAuction(a.auction_id);
    const mediaList = (p && p.photos ? p.photos : ["front_view.jpg"]).map((name, i) => ({ type: "photo", label: name, idx: i })).concat((p && p.videos ? p.videos : []).map((v, i) => ({ type: "video", label: v, idx: i + 10 })));
    const activeMedia = mediaList[uiFilters.s2MediaIdx] || mediaList[0];

    let primaryCta = "";
    if (isAdmin) {
      primaryCta = `<button type="button" class="btn btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Inspect Auction Room (Admin)</button>`;
    } else if (isSeller) {
      primaryCta = `<button type="button" class="btn btn-primary" onclick="navigate('seller-auction-detail', { auctionId: ${a.auction_id} })">Manage My Auction →</button>`;
    } else if (a.status === "UPCOMING") {
      if (part) {
        primaryCta = `<span class="pill pill-green">Registered ✓</span><button type="button" class="btn btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Preview Waiting Room</button>`;
      } else {
        primaryCta = `<button type="button" class="btn btn-primary" onclick="joinAuctionGuard(${a.auction_id})">Join Auction (Deposit ${Store.formatINR(depositAmt)})</button>`;
      }
    } else if (a.status === "LIVE") {
      if (part) {
        primaryCta = `<button type="button" class="btn btn-green" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Enter Live Auction →</button>`;
      } else {
        primaryCta = `<span class="pill pill-red">Participation Closed (Auction Live)</span><button type="button" class="btn btn-secondary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">View Live Room (Read-Only)</button>`;
      }
      if (isBuyNowEnabledEffective(a) && a.buy_now_price > 0) {
        primaryCta += ` <button type="button" class="btn btn-navy" onclick="triggerBuyNow(${a.auction_id})">Buy Now · ${Store.formatINR(a.buy_now_price)}</button>`;
      }
    } else if (a.status === "COMPLETED") {
      if (!u) {
        primaryCta = `<button type="button" class="btn btn-primary" onclick="navigate('auth')">Sign In to View Auction Outcome</button>`;
      } else {
        primaryCta = `<button type="button" class="btn btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">View Auction Outcome &amp; Bids</button>`;
        if (res && res.winner_user_id === u.user_id && res.payment_status === "PENDING") {
          primaryCta += ` <button type="button" class="btn btn-gold" onclick="navigate('checkout', { auctionId: ${a.auction_id} })">Pay Remaining ${Store.formatINR(res.remaining_payment)} →</button>`;
        }
      }
    }

    return `
      ${renderBreadcrumbs([{ label: "Home", screen: "home" }, { label: "Browse Auctions", screen: "browse" }, { label: `Lot #${a.auction_id}` }], "browse")}

      <div class="grid-split">
        <div class="card">
          <div class="gallery-stage" ontouchstart="handleGalleryTouchStart(event)" ontouchend="handleGalleryTouchEnd(event, ${mediaList.length})" onclick="openImagePopup('${esc(p ? p.title : "")}', '', ${p ? p.category_id : 1})" style="cursor:pointer" title="Swipe or click to enlarge">
            ${mediaList.length > 1 ? `<button type="button" class="gallery-nav-btn gallery-prev" onclick="event.stopPropagation(); stepAuctionMedia(-1, ${mediaList.length})" aria-label="Previous media">${icon("chevron-left", 16)}</button>` : ""}
            ${activeMedia && activeMedia.type === "video" ? `<div style="padding:32px;text-align:center"><div style="margin-bottom:8px;color:var(--navy)">${icon("video", 42)}</div><strong>Condition Video: ${esc(activeMedia.label)}</strong><div class="muted-xs">Interactive playback preview</div></div>` : renderLotArtwork(p, 195)}
            ${mediaList.length > 1 ? `<button type="button" class="gallery-nav-btn gallery-next" onclick="event.stopPropagation(); stepAuctionMedia(1, ${mediaList.length})" aria-label="Next media">${icon("chevron-right", 16)}</button><span class="gallery-counter-pill">${(Number(uiFilters.s2MediaIdx) % mediaList.length) + 1} / ${mediaList.length}</span>` : ""}
          </div>
          <div class="gallery-thumbs" style="margin-top:10px">${mediaList.map((m, idx) => `<button type="button" class="thumb-chip ${idx === uiFilters.s2MediaIdx ? "active" : ""}" onclick="setMediaIdx(${idx})">${m.type === "video" ? icon("video", 13) : icon("camera", 13)} ${esc(m.label)}</button>`).join("")}</div>
          <div style="margin-top:16px">
            <h3>Condition Report &amp; Description</h3>
            <p class="prose-readable" style="font-size:13.5px;margin-top:6px">${esc(p ? p.description : "")}</p>
            <div class="notice notice-slate" style="margin-top:10px"><span><strong>Inspector Notes:</strong> ${esc(p ? p.condition_report : "Standard inspection passed.")}</span></div>
          </div>
          <div style="margin-top:14px">
            <strong>Authenticity &amp; Provenance Certificates</strong>
            <div class="btn-row" style="margin-top:6px">${(p && p.certificates && p.certificates.length ? p.certificates : ["Verified Escrow Provenance"]).map((c) => `<span class="pill pill-green">✓ ${esc(c)}</span>`).join("")}</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:14px">
          <div class="card">
            <div class="between" style="flex-wrap:wrap;gap:8px">
              <div class="btn-row">${statusPill(a.status)}<span class="pill pill-navy">${esc(a.auction_type)}</span><span class="pill pill-gray">${esc(cat ? cat.category_name : "Collectible")}</span></div>
              <span class="muted-xs">Lot #${a.auction_id} · ${addr ? esc(`${addr.city}, ${addr.state}`) : "India"}</span>
            </div>
            <h1 class="page-title" style="margin-top:10px">${esc(p ? p.title : `Lot #${a.auction_id}`)}</h1>
            <p class="page-sub">${esc(getFormatExplainer(a.auction_type))}</p>

            <div class="kv-list" style="margin:14px 0">
              <div class="kv-item"><span class="kv-label">${a.status === "UPCOMING" ? "Starting Price" : "Current Bid / Price"}</span><span class="kv-val">${a.status === "COMPLETED" && !u ? "Sign in to view" : Store.formatINR(a.current_price)}</span></div>
              ${a.estimated_min && a.estimated_max ? `<div class="kv-item"><span class="kv-label">Expert Estimated Market Value</span><span class="kv-val">${Store.formatINR(a.estimated_min)} – ${Store.formatINR(a.estimated_max)}</span></div>` : ""}
              <div class="kv-item"><span class="kv-label">Security Deposit (${a.security_deposit_percentage}%)</span><span class="kv-val">${Store.formatINR(depositAmt)}</span></div>
              <div class="kv-item"><span class="kv-label">Entry Fee</span><span class="kv-val">${a.entry_fee ? Store.formatINR(a.entry_fee) : "Free"}</span></div>
              <div class="kv-item"><span class="kv-label">Start Time</span><span class="kv-val">${Store.formatDateTime(a.start_time)}</span></div>
              <div class="kv-item"><span class="kv-label">End Time</span><span class="kv-val">${Store.formatDateTime(a.end_time)}</span></div>
            </div>

            <div class="notice notice-blue" style="margin-bottom:14px">
              <div><strong>Auction &amp; Registration Rules:</strong> ${esc(a.terms)} <span class="muted-xs">(Reg closes ${VB.getPlatformRule("registration_close_minutes_before_start", 5)}m before start · Min ${VB.getPlatformRule("min_eligible_participants", 2)} participants · Item remains in seller custody until post-payment delivery)</span></div>
            </div>

            <div class="btn-row">
              ${primaryCta}
              ${!isAdmin ? `<button type="button" class="btn btn-outline" onclick="toggleWatchlist(${a.auction_id})">${isWatched ? `${icon("star-filled", 14)} Saved in Watchlist` : `${icon("star", 14)} Add to Watchlist`}</button>` : ""}
              ${a.status === "UPCOMING" && !isAdmin ? `<button type="button" class="btn btn-sm btn-secondary" onclick="toggleReminderFromDetail(${a.auction_id}, ${!!isWatched})">${icon("bell", 14)} Set Reminder</button>` : ""}
              ${(() => { const dc = u ? VB.validateDisputeEligibility("AUCTION", a.auction_id, u) : null; return dc && dc.eligible ? `<button type="button" class="btn btn-sm btn-danger" onclick="openRaiseDisputeModal('AUCTION', ${a.auction_id})">Raise Dispute</button>` : (dc && dc.existingDisputeId ? `<button type="button" class="btn btn-sm btn-outline" onclick="navigate('dispute-detail', { disputeId: ${dc.existingDisputeId} })">View Dispute #${dc.existingDisputeId}</button>` : ""); })()}
            </div>
          </div>

          <div class="card">
            <div class="between"><strong>Consignor, Custody &amp; Provenance Assurance</strong><span class="pill pill-green">Verified Listing</span></div>
            <div class="muted-xs" style="margin-top:6px">Consigned by <strong>${esc(seller ? `${seller.legal_first_name} ${seller.legal_last_name}` : "Verified Consignor")}</strong> · Serial Ref: <code>${esc(p ? p.serial_number : "—")}</code> · <strong>Custody: With Seller (Direct insured delivery post-payment)</strong></div>
          </div>
        </div>
      </div>
      ${!isAdmin && !isSeller && (a.status === "LIVE" || a.status === "UPCOMING") ? `
        <div class="mobile-sticky-bid-bar">
          <div>
            <div class="muted-xs">${a.status === "UPCOMING" ? "Opening Price" : "Current Price"}</div>
            <strong>${Store.formatINR(a.current_price)}</strong>
          </div>
          <div class="btn-row">
            ${a.status === "UPCOMING"
              ? (part ? `<button type="button" class="btn btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Waiting Room</button>` : `<button type="button" class="btn btn-primary" onclick="joinAuctionGuard(${a.auction_id})">Join Auction</button>`)
              : (part ? `<button type="button" class="btn btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Enter Live →</button>` : `<button type="button" class="btn btn-secondary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">View Live</button>`)
            }
          </div>
        </div>
      ` : ""}
    `;
  }

  // ----------------------------------------------------------
  // AUCTION PARTICIPATION & DEPOSIT (S9)
  // ----------------------------------------------------------
  function renderParticipation() {
    const st = getState();
    const u = currentUser();
    const a = getAuction(st.selectedAuctionId);
    if (!a) return `<div class="empty-state">Auction not found.</div>`;
    if (!u || u.kyc_status !== "APPROVED") {
      return `<div class="card">${renderBreadcrumbs([{ label: "Browse", screen: "browse" }, { label: `Lot #${a.auction_id}`, screen: "auction-detail", opts: { auctionId: a.auction_id } }, { label: "Participation" }], "auction-detail")}<div class="notice notice-amber" style="margin-top:12px"><span>Sign in and complete KYC verification to participate.</span><button type="button" class="btn btn-sm btn-primary" onclick="joinAuctionGuard(${a.auction_id})">Verify Now</button></div></div>`;
    }
    const p = getProduct(a.product_id);
    const depositAmt = Math.round(a.base_price * (a.security_deposit_percentage / 100));
    const totalPayable = depositAmt + (a.entry_fee || 0);
    const existing = getParticipant(a.auction_id, u.user_id);

    const regCheck = VB.validateParticipantRegistration(a, u);
    return `
      ${renderBreadcrumbs([{ label: "Browse Auctions", screen: "browse" }, { label: `Lot #${a.auction_id}`, screen: "auction-detail", opts: { auctionId: a.auction_id } }, { label: "Join Auction" }], "auction-detail")}
      <div class="page-head"><div><h1 class="page-title">Auction Participation &amp; Security Deposit</h1><p class="page-sub">Complete registration at least ${VB.getPlatformRule("registration_close_minutes_before_start", 5)} minutes before start time.</p></div></div>
      ${!existing && !regCheck.eligible ? `<div class="notice notice-red"><span>${esc(regCheck.reason)}</span><button type="button" class="btn btn-sm" onclick="navigate('auction-detail', { auctionId: ${a.auction_id} })">Back to Lot</button></div>`
      : existing ? `<div class="card"><div class="notice notice-green"><span>You are already registered as Participant #${existing.participant_id}.</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Go to Bidding Room →</button></div></div>`
      : `
        <div class="grid-2">
          <div class="card">
            <h3>1. Auction Terms &amp; Eligibility Check</h3>
            <div class="kv-list" style="margin:12px 0">
              <div class="kv-item"><span class="kv-label">Verified Bidder</span><span class="kv-val">${esc(u.legal_first_name)} ${esc(u.legal_last_name)}</span></div>
              <div class="kv-item"><span class="kv-label">KYC Status</span><span class="kv-val"><span class="pill pill-green">APPROVED</span></span></div>
              <div class="kv-item"><span class="kv-label">Lot</span><span class="kv-val">${esc(p ? p.title : a.auction_id)}</span></div>
              <div class="kv-item"><span class="kv-label">Format</span><span class="kv-val">${esc(a.auction_type)}</span></div>
            </div>
            <div class="notice notice-slate" style="margin-bottom:12px"><span>${esc(st.platform_settings.terms_policy)}</span></div>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer">
              <input type="checkbox" id="acceptJoinTerms" checked /> I agree to the auction rules, ${a.payment_deadline_hours}h payment deadline, and deposit terms.
            </label>
          </div>
          <div class="card">
            <h3>2. Security Deposit &amp; Entry Fee (Sandbox Escrow)</h3>
            <div class="kv-list" style="margin:12px 0">
              <div class="kv-item"><span class="kv-label">Refundable Security Deposit (${a.security_deposit_percentage}%)</span><span class="kv-val">${Store.formatINR(depositAmt)}</span></div>
              <div class="kv-item"><span class="kv-label">Non-Refundable Entry Fee</span><span class="kv-val">${Store.formatINR(a.entry_fee || 0)}</span></div>
              <div class="kv-item"><span class="kv-label">Total Due at Registration</span><span class="kv-val" style="color:var(--primary)">${Store.formatINR(totalPayable)}</span></div>
              <div class="kv-item"><span class="kv-label">Gateway Mode</span><span class="kv-val"><span class="pill pill-amber">Demo Sandbox</span></span></div>
            </div>
            <div class="field" style="margin-bottom:12px"><label>Payment Method</label><select id="joinPayMethod"><option value="UPI">UPI Instant Mandate</option><option value="CARD">Debit / Credit Card</option><option value="NETBANKING">NetBanking</option></select></div>
            <button type="button" class="btn btn-primary" style="width:100%" onclick="withSubmitLock(this, 'join_${a.auction_id}', () => confirmJoinAuction(${a.auction_id}))">Confirm Participation &amp; Pay ${Store.formatINR(totalPayable)}</button>
          </div>
        </div>
      `}
    `;
  }

  global.confirmJoinAuction = function (auctionId) {
    const st = getState();
    const u = currentUser();
    const a = getAuction(auctionId);
    const regCheck = VB.validateParticipantRegistration(a, u);
    if (!regCheck.eligible) { toast(regCheck.reason, "error"); return; }
    const chk = document.getElementById("acceptJoinTerms");
    if (chk && !chk.checked) { toast("Please accept auction terms to continue.", "warn"); return; }
    const method = (document.getElementById("joinPayMethod") || {}).value || "UPI";
    const dep = Math.round(a.base_price * (a.security_deposit_percentage / 100));
    const part = {
      participant_id: Store.nextId(st.auction_participants, "participant_id"),
      user_id: u.user_id,
      auction_id: a.auction_id,
      deposit_amount: dep,
      deposit_status: dep > 0 ? "HELD" : "N/A",
      entry_fee_amount: a.entry_fee || 0,
      entry_fee_status: a.entry_fee > 0 ? "PAID" : "N/A",
      max_proxy_bid_price: 0,
      proxy_bidding_enabled: false,
      terms_accepted_at: new Date().toISOString(),
      status: "ACTIVE",
      joined_at: new Date().toISOString()
    };
    st.auction_participants.push(part);
    if (dep > 0) st.transactions.unshift({ transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: u.user_id, auction_id: a.auction_id, order_id: null, transaction_type: "SECURITY_DEPOSIT", amount: dep, payment_method: method, provider_reference: `SANDBOX-DEP-${a.auction_id}`, status: "SUCCESS", remarks: `Deposit held for Lot #${a.auction_id}`, created_at: new Date().toISOString() });
    if (a.entry_fee > 0) st.transactions.unshift({ transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: u.user_id, auction_id: a.auction_id, order_id: null, transaction_type: "ENTRY_FEE", amount: a.entry_fee, payment_method: method, provider_reference: `SANDBOX-FEE-${a.auction_id}`, status: "SUCCESS", remarks: `Entry fee for Lot #${a.auction_id}`, created_at: new Date().toISOString() });
    addNotification(u.user_id, `Registered for Lot #${a.auction_id}`, `Participation confirmed. Bidding unlocks automatically at start time.`, "JOIN_CONFIRMED", "my-bids", a.auction_id);
    addAudit(u.legal_first_name, "JOIN_AUCTION", `Lot #${a.auction_id}`);
    persist();
    toast(`Participation confirmed for Lot #${a.auction_id}!`, "success");
    navigate("live-auction", { auctionId: a.auction_id });
  };

  // ----------------------------------------------------------
  // LIVE BIDDING ROOM & ADMIN MODERATION (S10)
  // ----------------------------------------------------------
  function renderLiveAuction() {
    const st = getState();
    const a = getAuction(st.selectedAuctionId);
    if (!a) return `<div class="empty-state">Auction not found.</div>`;
    const p = getProduct(a.product_id);
    const u = currentUser();
    const isAdmin = u && u.role === "ADMIN";
    const isSeller = u && u.user_id === a.seller_id;
    const part = u ? getParticipant(a.auction_id, u.user_id) : null;
    const sealed = isSealedAuction(a);
    const allBids = st.bids.filter((b) => b.auction_id === a.auction_id).sort((x, y) => new Date(y.bid_time) - new Date(x.bid_time));
    const validBids = getAuctionBids(a.auction_id);
    const highestBid = validBids[0] || null;
    const res = getResultForAuction(a.auction_id);
    const userSealedBid = u ? validBids.find((b) => b.user_id === u.user_id) : null;
    const userIsHighest = u && highestBid && highestBid.user_id === u.user_id;
    const minNext = highestBid ? a.current_price + a.minimum_bid_increment : a.base_price;

    // Outcome Panel — NEVER shown to unauthenticated visitors; logged-in users see outcome WITHOUT private payment/deposit leakage
    let outcomeHtml = "";
    if (a.status === "COMPLETED") {
      if (!u) {
        outcomeHtml = `<div class="notice notice-amber"><span>Auction outcomes and bid history are restricted for public guests. Sign in to view verified sale results.</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('auth')">Sign In</button></div>`;
      } else if (res) {
        const isWinner = res.winner_user_id === u.user_id;
        outcomeHtml = `
          <div class="card" style="border-left:4px solid ${res.result_status === "SOLD" ? "var(--green)" : "var(--amber)"}">
            <div class="between"><h3>Auction Outcome: ${esc(res.result_status)}</h3>${statusPill(res.result_status)}</div>
            ${res.result_status === "SOLD" ? `
              <div class="kv-list" style="margin-top:10px">
                <div class="kv-item"><span class="kv-label">Hammer Price</span><span class="kv-val">${Store.formatINR(res.final_payable_price)}</span></div>
                <div class="kv-item"><span class="kv-label">Sale Method</span><span class="kv-val">${esc(res.sale_method)}</span></div>
                <div class="kv-item"><span class="kv-label">Winner</span><span class="kv-val">${esc(isWinner ? "You Won This Lot!" : `Participant #${res.winner_participant_id}`)}</span></div>
                <div class="kv-item"><span class="kv-label">Closed On</span><span class="kv-val">${Store.formatDateTime(res.declared_at)}</span></div>
              </div>
              ${isWinner && res.payment_status === "PENDING" ? `<div style="margin-top:12px"><button type="button" class="btn btn-gold" onclick="navigate('checkout', { auctionId: ${a.auction_id} })">Proceed to Winner Checkout →</button></div>` : ""}
            ` : `<div class="muted-xs" style="margin-top:6px">${esc(res.admin_remarks)}</div>`}
          </div>
        `;
      }
    }

    // Bid Control Panel
    let bidPanelHtml = "";
    if (a.status === "LIVE") {
      if (isAdmin) {
        bidPanelHtml = `<div class="notice notice-blue"><span><strong>Admin Inspection Mode:</strong> Admins inspect auctions without registering or placing bids. Flagged bids appear below for moderation.</span></div>`;
      } else if (isSeller) {
        bidPanelHtml = `<div class="notice notice-slate"><span><strong>Seller Monitor Mode:</strong> Bidding on your own consigned lot is blocked.</span></div>`;
      } else if (!u) {
        bidPanelHtml = `<div class="notice notice-amber"><span>Sign in as a registered participant to bid. (Participation closes once an auction goes LIVE.)</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('auth')">Sign In</button></div>`;
      } else if (!part) {
        bidPanelHtml = `<div class="notice notice-red"><span><strong>Participation Closed:</strong> This auction is already LIVE and new participant registration is closed.</span></div>`;
      } else if (sealed) {
        bidPanelHtml = userSealedBid
          ? `<div class="notice notice-green"><span><strong>Sealed Bid Locked ✓</strong> Your confidential bid of <strong>${Store.formatINR(userSealedBid.bid_amount)}</strong> has been recorded. Sealed auctions allow one bid only.</span></div>`
          : `<div class="card"><h3>Place Confidential Sealed Bid (One Bid Allowed)</h3><p class="muted-xs prose-readable">Single-attempt sealed envelope. ${a.auction_type === "Second-price sealed" ? "Winner pays 2nd-highest bid." : "Winner pays exact submitted amount."}</p><div class="form-grid" style="margin-top:10px"><div class="field"><label>Your Sealed Bid (Min ${Store.formatINR(a.base_price)})</label><input type="number" id="manualBidInput" value="${a.base_price}" /></div></div><button type="button" class="btn btn-primary" style="margin-top:10px" onclick="withSubmitLock(this, 'bid_${a.auction_id}', () => placeManualBid(${a.auction_id}))">Submit Sealed Bid</button></div>`;
      } else {
        const proxyPanel = isProxyEnabledEffective(a) ? `
          <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
            <label style="font-size:12.5px;font-weight:700">Auto-Proxy Bidding (Current Max: ${part.proxy_bidding_enabled ? Store.formatINR(part.max_proxy_bid_price) : "Off"})</label>
            <div class="btn-row" style="margin-top:6px"><input type="number" id="proxyMaxInput" placeholder="Max Auto-Bid ₹" value="${part.max_proxy_bid_price || minNext + a.minimum_bid_increment}" style="max-width:200px" /><button type="button" class="btn btn-sm btn-secondary" onclick="saveProxyMax(${a.auction_id})">Set Auto-Proxy</button></div>
          </div>` : "";
        bidPanelHtml = userIsHighest
          ? `<div class="card"><div class="notice notice-green"><span><strong>You hold the highest bid (${Store.formatINR(highestBid.bid_amount)})!</strong> You cannot outbid yourself in Open-bid auctions.</span></div>${proxyPanel}</div>`
          : `<div class="card"><h3>Place Open Bid</h3><div class="btn-row" style="margin-top:8px"><input type="number" id="manualBidInput" value="${minNext}" style="max-width:200px" /><button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'bid_${a.auction_id}', () => placeManualBid(${a.auction_id}))">Place Bid (≥ ${Store.formatINR(minNext)})</button>${isBuyNowEnabledEffective(a) && a.buy_now_price > 0 ? `<button type="button" class="btn btn-gold" onclick="triggerBuyNow(${a.auction_id})">Buy Now · ${Store.formatINR(a.buy_now_price)}</button>` : ""}</div>${proxyPanel}</div>`;
      }
    } else if (a.status === "UPCOMING") {
      bidPanelHtml = `<div class="notice notice-blue"><span>Auction opens in <strong>${Store.formatCountdown(a.start_time)}</strong>. ${part ? "You are registered ✓." : "Pre-start registration is open."}</span>${!part && !isAdmin && !isSeller ? `<button type="button" class="btn btn-sm btn-primary" onclick="joinAuctionGuard(${a.auction_id})">Join Auction</button>` : ""}</div>`;
    }

    const filteredBids = allBids.filter((b) => matchesQuery(uiFilters.s10Search, b.bid_id, b.bidder_name, b.bid_type, b.bid_status, b.bid_amount));
    const showBidHistory = !!u && (!sealed || a.status === "COMPLETED" || isAdmin);

    const stickyBidBarHtml = (() => {
      if (isAdmin || isSeller) return "";
      if (a.status === "LIVE" && u && part) {
        if (sealed && !userSealedBid) {
          return `<div class="mobile-sticky-bid-bar"><div><div class="muted-xs">Min Sealed Bid</div><strong>${Store.formatINR(a.base_price)}</strong></div><button type="button" class="btn btn-primary" onclick="document.getElementById('manualBidInput') && document.getElementById('manualBidInput').scrollIntoView({behavior:'smooth',block:'center'}); withSubmitLock(this, 'sticky_bid_${a.auction_id}', () => placeManualBid(${a.auction_id}))">Submit Sealed Bid</button></div>`;
        }
        if (!sealed && !userIsHighest) {
          return `<div class="mobile-sticky-bid-bar"><div><div class="muted-xs">Next Min Bid</div><strong>${Store.formatINR(minNext)}</strong></div><div class="btn-row">${isBuyNowEnabledEffective(a) && a.buy_now_price > 0 ? `<button type="button" class="btn btn-sm btn-secondary" onclick="triggerBuyNow(${a.auction_id})">Buy Now</button>` : ""}<button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'sticky_bid_${a.auction_id}', () => placeManualBid(${a.auction_id}))">Bid ${Store.formatINR(minNext)}</button></div></div>`;
        }
      }
      if (a.status === "UPCOMING" && !part) {
        return `<div class="mobile-sticky-bid-bar"><div><div class="muted-xs">Starts In</div><strong>${Store.formatCountdown(a.start_time)}</strong></div><button type="button" class="btn btn-primary" onclick="joinAuctionGuard(${a.auction_id})">Join Auction</button></div>`;
      }
      return "";
    })();

    return `
      ${renderBreadcrumbs([{ label: isAdmin ? "Auction Management" : "Browse Auctions", screen: isAdmin ? "admin-auctions" : "browse" }, { label: `Lot #${a.auction_id}`, screen: isAdmin ? "admin-auction-detail" : "auction-detail", opts: { auctionId: a.auction_id } }, { label: "Live Room" }], isAdmin ? "admin-auctions" : "auction-detail")}
      <div class="page-head">
        <div><h1 class="page-title">${esc(p ? p.title : `Lot #${a.auction_id}`)}</h1><p class="page-sub">Lot #${a.auction_id} · ${esc(a.auction_type)} · ${a.anti_sniping_enabled ? `Anti-Sniping +${a.extending_seconds}s within ${a.anti_sniping_seconds}s` : "Fixed Close"}</p></div>
        <div class="btn-row">${statusPill(a.status)}<span class="countdown-chip ${a.status === "LIVE" ? "live" : ""}">${a.status === "UPCOMING" ? `Starts ${Store.formatCountdown(a.start_time)}` : a.status === "LIVE" ? `Ends ${Store.formatCountdown(a.end_time)}` : "Closed"}</span>${(() => { const dc = u ? VB.validateDisputeEligibility("AUCTION", a.auction_id, u) : null; return dc && dc.eligible ? `<button type="button" class="btn btn-sm btn-danger" onclick="openRaiseDisputeModal('AUCTION', ${a.auction_id})">Raise Dispute</button>` : (dc && dc.existingDisputeId ? `<button type="button" class="btn btn-sm btn-danger" onclick="navigate('dispute-detail', { disputeId: ${dc.existingDisputeId} })">Dispute #${dc.existingDisputeId}</button>` : ""); })()}</div>
      </div>

      ${outcomeHtml}
      ${bidPanelHtml}

      <div class="card">
        <div class="between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
          <h3>${sealed && a.status !== "COMPLETED" && !isAdmin ? "Sealed Envelope Confidentiality" : `Bid Activity Log (${filteredBids.length})`}</h3>
          ${showBidHistory ? renderSearchBar("s10Search", "S10", "Search bidder, amount, status...", "", true) : ""}
        </div>
        ${!u ? `<div class="muted-xs">Bid history is hidden for unauthenticated public visitors.</div>`
        : !showBidHistory ? `<div class="muted-xs">Sealed bids stay confidential until the auction closes. You submitted: ${userSealedBid ? Store.formatINR(userSealedBid.bid_amount) : "No bid yet"}.</div>`
        : filteredBids.length === 0 ? `<div class="muted-xs">No bids recorded yet.</div>`
        : `<div class="table-wrap"><table><thead><tr><th>Bid #</th><th>Bidder</th><th>Amount</th><th>Type</th><th>Status</th><th>Time</th>${isAdmin ? `<th class="col-actions">Moderation</th>` : ""}</tr></thead><tbody>
          ${filteredBids.map((b) => {
            const bidder = getUser(b.user_id);
            const masked = isAdmin || (u && u.user_id === b.user_id) ? esc(b.bidder_name) : `Bidder #${b.participant_id}`;
            const adminMenu = isAdmin ? renderActionMenu(
              b.bid_status === "VALID" ? `<button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('adminCancelBid', [${a.auction_id}, ${b.bid_id}], { title: 'Cancel Bid #${b.bid_id}', message: 'Cancel flagged bid and notify participant?', confirmLabel: 'Cancel Bid' })">Cancel Bid</button>` : `<span class="muted-xs">—</span>`,
              [bidder && bidder.status !== "BLOCKED" ? { label: "Block Bidder Account", icon: "x", danger: true, onclick: `confirmAction('adminToggleBlockUser', [${bidder.user_id}, 'BLOCKED'], { title: 'Block Account', message: 'Block this bidder from future auctions?', confirmLabel: 'Block User' })` } : null]
            ) : "";
            return `<tr><td>#${b.bid_id}</td><td><strong>${masked}</strong>${b.is_anonymous_flag ? ` <span class="pill pill-red">Flagged Anonymous</span>` : ""}${bidder && bidder.status === "BLOCKED" ? ` <span class="pill pill-red">BLOCKED</span>` : ""}</td><td class="num-cell"><strong>${Store.formatINR(b.bid_amount)}</strong></td><td>${esc(b.bid_type)}</td><td>${statusPill(b.bid_status)}</td><td>${Store.formatDateTime(b.bid_time)}</td>${isAdmin ? `<td class="col-actions">${adminMenu}</td>` : ""}</tr>`;
          }).join("")}
        </tbody></table></div>`}
      </div>
      ${stickyBidBarHtml}
    `;
  }

  global.placeManualBid = function (auctionId) {
    const st = getState();
    const u = currentUser();
    const a = getAuction(auctionId);
    if (!u || !a || a.status !== "LIVE") return;
    if (u.status !== "ACTIVE") { toast("Account restricted.", "error"); return; }
    if (!VB.getPlatformRule("allow_seller_self_bid", false) && u.user_id === a.seller_id) { toast("Seller bidding on own product is not allowed.", "error"); return; }
    const part = getParticipant(a.auction_id, u.user_id);
    if (!part) { toast("Pre-start registration required.", "error"); return; }
    const val = Number((document.getElementById("manualBidInput") || {}).value || 0);
    const valid = getAuctionBids(a.auction_id);
    if (isSealedAuction(a)) {
      if (valid.some((b) => b.user_id === u.user_id)) { toast("Sealed auctions permit only 1 bid per participant.", "error"); return; }
      if (val < a.base_price || (a.maximum_bid_limit && val > a.maximum_bid_limit)) { toast(`Sealed bid must be within ${Store.formatINR(a.base_price)}–${Store.formatINR(a.maximum_bid_limit)}.`, "warn"); return; }
    } else {
      if (valid[0] && valid[0].user_id === u.user_id) { toast("You are already the highest bidder.", "warn"); return; }
      const minNext = valid[0] ? a.current_price + a.minimum_bid_increment : a.base_price;
      if (val < minNext) { toast(`Minimum next bid is ${Store.formatINR(minNext)}.`, "warn"); return; }
      if (a.maximum_bid_limit && val > a.maximum_bid_limit) { toast(`Exceeds maximum cap (${Store.formatINR(a.maximum_bid_limit)}).`, "warn"); return; }
      a.current_price = val;
    }
    st.bids.push({
      bid_id: Store.nextId(st.bids, "bid_id"),
      auction_id: a.auction_id,
      participant_id: part.participant_id,
      user_id: u.user_id,
      bidder_name: `${u.legal_first_name} ${u.legal_last_name}`,
      bid_amount: val,
      bid_type: isSealedAuction(a) ? "SEALED" : "MANUAL",
      bid_status: "VALID",
      is_anonymous_flag: false,
      bid_time: new Date().toISOString()
    });
    if (!isSealedAuction(a)) {
      applyAntiSnipingIfNeeded(a);
      processProxyAutoBids(a);
    }
    addAudit(u.legal_first_name, "PLACE_BID", `Lot #${a.auction_id} @ ${Store.formatINR(val)}`);
    persist();
    toast(isSealedAuction(a) ? "Confidential sealed bid locked ✓" : `Bid placed at ${Store.formatINR(val)}`, "success");
    VB.renderAll();
  };

  global.saveProxyMax = function (auctionId) {
    const u = currentUser();
    const a = getAuction(auctionId);
    const part = u && a ? getParticipant(a.auction_id, u.user_id) : null;
    if (!part) return;
    const maxAmt = Number((document.getElementById("proxyMaxInput") || {}).value || 0);
    if (maxAmt <= a.current_price) { toast("Proxy maximum must exceed current price.", "warn"); return; }
    part.proxy_bidding_enabled = true;
    part.max_proxy_bid_price = maxAmt;
    processProxyAutoBids(a);
    persist();
    toast(`Auto-proxy ceiling set to ${Store.formatINR(maxAmt)}.`, "success");
    VB.renderAll();
  };

  global.adminCancelBid = function (auctionId, bidId) {
    const st = getState();
    const a = getAuction(auctionId);
    const b = st.bids.find((x) => x.bid_id === bidId);
    if (!a || !b) return;
    b.bid_status = "CANCELLED";
    recalculateAuctionPrice(a);
    addNotification(b.user_id, `Bid #${b.bid_id} Cancelled by Compliance`, `Your bid of ${Store.formatINR(b.bid_amount)} on Lot #${a.auction_id} was cancelled due to irregular/anonymous pattern.`, "BID_CANCELLED", "my-bids", a.auction_id);
    addAudit("Admin", "CANCEL_BID", `Bid #${b.bid_id} on Lot #${a.auction_id}`);
    persist();
    toast(`Cancelled Bid #${b.bid_id} and notified user.`, "warn");
    VB.renderAll();
  };

  global.adminToggleBlockUser = function (userId, nextStatus) {
    const st = getState();
    const u = getUser(userId);
    if (!u) return;
    u.status = nextStatus;
    addNotification(u.user_id, `Account ${nextStatus}`, `Platform compliance updated your account status to ${nextStatus}.`, "ACCOUNT_STATUS", "profile-kyc", u.user_id);
    addAudit("Admin", `USER_${nextStatus}`, `User #${u.user_id} (${u.legal_first_name})`);
    persist();
    toast(`User ${u.legal_first_name} updated to ${nextStatus}.`, nextStatus === "ACTIVE" ? "success" : "error");
    VB.renderAll();
  };

  // ----------------------------------------------------------
  // WINNER CHECKOUT & DELIVERY ADDRESS (S13)
  // ----------------------------------------------------------
  function renderCheckout() {
    const st = getState();
    const u = currentUser();
    if (!u) return `<div class="card"><div class="notice notice-amber"><span>Please sign in to access winner checkout.</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('auth')">Sign In</button></div></div>`;
    const a = getAuction(st.selectedAuctionId);
    const res = a ? getResultForAuction(a.auction_id) : null;
    if (!a || !res) return `<div class="empty-state">No won auction awaiting settlement for this lot.</div>`;
    const p = getProduct(a.product_id);
    const addrs = st.addresses.filter((ad) => ad.user_id === u.user_id);
    if (!uiFilters.s13AddrChoice) uiFilters.s13AddrChoice = addrs[0] ? String(addrs[0].address_id) : "custom";

    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: "dashboard" }, { label: "My Bids (Won)", screen: "my-bids" }, { label: `Lot #${a.auction_id} Checkout` }], "my-bids")}
      <div class="page-head"><div><h1 class="page-title">Winner Payment &amp; Delivery Checkout</h1><p class="page-sub">Settle remaining hammer balance and confirm shipping destination.</p></div>${statusPill(res.payment_status)}</div>
      <div class="notice notice-amber" style="margin-bottom:14px"><span><strong>Demo Sandbox Payment Notice:</strong> Live payment gateway integration is unimplemented in backend. Submitting updates the prototype sandbox ledger.</span></div>

      ${res.payment_status === "PAID" ? `<div class="card"><div class="notice notice-green"><span>Payment already completed! Manage shipment in My Purchases.</span><button type="button" class="btn btn-sm btn-primary" onclick="navigate('my-purchases')">Open My Purchases →</button></div></div>` : `
        <div class="grid-2">
          <div class="card">
            <h3>1. Payment Breakdown (Lot #${a.auction_id})</h3>
            <div style="font-weight:700;margin:8px 0">${esc(p ? p.title : "")}</div>
            <div class="kv-list">
              <div class="kv-item"><span class="kv-label">Final Payable</span><span class="kv-val">${Store.formatINR(res.final_payable_price)}</span></div>
              <div class="kv-item"><span class="kv-label">Deposit Adjusted</span><span class="kv-val">-${Store.formatINR(res.deposit_adjusted)}</span></div>
              <div class="kv-item"><span class="kv-label">Remaining Due</span><span class="kv-val" style="color:var(--primary)">${Store.formatINR(res.remaining_payment)}</span></div>
              <div class="kv-item"><span class="kv-label">Payment Deadline</span><span class="kv-val">${Store.formatDateTime(res.payment_deadline)}</span></div>
            </div>
            <div class="field" style="margin-top:12px"><label>Payment Method</label><select id="checkoutMethod"><option value="UPI">UPI Transfer</option><option value="NETBANKING">NEFT / RTGS NetBanking</option><option value="CARD">Corporate / Credit Card</option></select></div>
          </div>

          <div class="card">
            <h3>2. Delivery Address Selection</h3>
            <div class="field" style="margin:10px 0"><label>Saved / Custom Address</label>
              <select id="addrChoiceSelect" onchange="uiFilters.s13AddrChoice=this.value; VB.renderScreenOnly()">
                ${addrs.map((ad) => `<option value="${ad.address_id}" ${uiFilters.s13AddrChoice === String(ad.address_id) ? "selected" : ""}>[${esc(ad.address_type)}] ${esc(ad.address_line)}, ${esc(ad.city)} ${esc(ad.pincode)}</option>`).join("")}
                <option value="custom" ${uiFilters.s13AddrChoice === "custom" ? "selected" : ""}>+ Enter New Delivery Address</option>
              </select>
            </div>
            ${uiFilters.s13AddrChoice === "custom" ? `
              <div class="form-grid">
                <div class="field"><label>Street Address</label><input id="custAddrLine" placeholder="House / Flat, Street" /></div>
                <div class="field"><label>City</label><input id="custAddrCity" placeholder="Mumbai" /></div>
                <div class="field"><label>State</label><input id="custAddrState" placeholder="Maharashtra" /></div>
                <div class="field"><label>Pincode</label><input id="custAddrPin" placeholder="400001" /></div>
              </div>
              <label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px"><input type="checkbox" id="saveNewAddrCheck" checked /> Save to profile addresses</label>
            ` : `<div class="notice notice-slate" style="margin-top:8px"><span>Shipping to: <strong>${esc((addrs.find((x) => String(x.address_id) === uiFilters.s13AddrChoice) || addrs[0] || {}).address_line || "")}</strong></span></div>`}
            <button type="button" class="btn btn-primary" style="width:100%;margin-top:14px" onclick="withSubmitLock(this, 'checkout_${a.auction_id}', () => completeWinnerPayment(${a.auction_id}))">Pay ${Store.formatINR(res.remaining_payment)} &amp; Create Order</button>
          </div>
        </div>
      `}
    `;
  }

  global.completeWinnerPayment = function (auctionId) {
    const st = getState();
    const u = currentUser();
    const a = getAuction(auctionId);
    const res = a ? getResultForAuction(a.auction_id) : null;
    if (!u || !a || !res) return;
    let shipStr = "";
    if (uiFilters.s13AddrChoice === "custom") {
      const line = (document.getElementById("custAddrLine") || {}).value || "";
      const city = (document.getElementById("custAddrCity") || {}).value || "";
      const stateName = (document.getElementById("custAddrState") || {}).value || "";
      const pin = (document.getElementById("custAddrPin") || {}).value || "";
      if (!line.trim() || !city.trim() || !pin.trim()) { toast("Enter full delivery street, city & pincode.", "warn"); return; }
      shipStr = `${line.trim()}, ${city.trim()}, ${stateName.trim()} ${pin.trim()}`;
      if ((document.getElementById("saveNewAddrCheck") || {}).checked) {
        st.addresses.push({ address_id: Store.nextId(st.addresses, "address_id"), user_id: u.user_id, address_line: line.trim(), city: city.trim(), state: stateName.trim() || "India", country: "India", pincode: pin.trim(), address_type: "DELIVERY", is_default: false });
      }
    } else {
      const ad = getAddress(Number(uiFilters.s13AddrChoice));
      shipStr = ad ? `${ad.address_line}, ${ad.city}, ${ad.state} ${ad.pincode}` : "Default Verified Address";
    }
    const method = (document.getElementById("checkoutMethod") || {}).value || "UPI";
    res.payment_status = "PAID";
    res.remaining_payment = 0;
    const part = getParticipant(a.auction_id, u.user_id);
    if (part && part.deposit_status === "HELD") part.deposit_status = "ADJUSTED";
    const comm = Math.round(res.final_payable_price * (a.commission_percentage / 100));
    const order = {
      order_id: Store.nextId(st.orders, "order_id"),
      result_id: res.result_id,
      auction_id: a.auction_id,
      buyer_id: u.user_id,
      seller_id: a.seller_id,
      order_amount: res.final_payable_price,
      commission_amount: comm,
      net_seller_payout: res.final_payable_price - comm,
      shipping_address: shipStr,
      courier_name: "",
      tracking_number: "",
      shipping_proof: "",
      delivery_proof: "",
      dispatch_date: null,
      delivery_date: null,
      delivery_confirmed_at: null,
      settlement_status: "PENDING",
      order_status: "PENDING_DISPATCH"
    };
    st.orders.unshift(order);
    const txn = {
      transaction_id: Store.nextId(st.transactions, "transaction_id"),
      user_id: u.user_id,
      auction_id: a.auction_id,
      order_id: order.order_id,
      transaction_type: "FINAL_PAYMENT",
      amount: res.final_payable_price - res.deposit_adjusted,
      payment_method: method,
      provider_reference: `SANDBOX-PAY-${order.order_id}`,
      status: "SUCCESS",
      remarks: `Balance paid for Lot #${a.auction_id} (Order #${order.order_id})`,
      created_at: new Date().toISOString()
    };
    st.transactions.unshift(txn);
    st.invoices.unshift({ invoice_id: Store.nextId(st.invoices, "invoice_id"), transaction_id: txn.transaction_id, invoice_number: `INV-2026-${order.order_id}B`, invoice_type: "BUYER_PURCHASE", amount: res.final_payable_price, tax_amount: 0, total_amount: res.final_payable_price, issued_at: new Date().toISOString() });
    addNotification(a.seller_id, `Buyer Paid for Lot #${a.auction_id} — Dispatch Order #${order.order_id}`, `Payment verified. Dispatch item to unlock seller settlement.`, "DISPATCH_DUE", "sale-detail", order.order_id);
    addAudit(u.legal_first_name, "COMPLETE_CHECKOUT", `Order #${order.order_id}`);
    persist();
    toast(`Payment complete! Order #${order.order_id} queued for seller dispatch.`, "success");
    navigate("purchase-detail", { orderId: order.order_id });
  };

  // ----------------------------------------------------------
  // PAST SALE PRICES (S3)
  // ----------------------------------------------------------
  function renderPastResults() {
    const st = getState();
    const rows = st.auction_results.filter((r) => {
      if (r.result_status !== "SOLD") return false;
      const a = getAuction(r.auction_id);
      const p = a ? getProduct(a.product_id) : null;
      const cat = p ? getCategory(p.category_id) : null;
      if (uiFilters.s3Category && String(p && p.category_id) !== uiFilters.s3Category) return false;
      return matchesQuery(uiFilters.s3Search, a && a.auction_id, p && p.title, p && p.brand, cat && cat.category_name);
    });
    const pageInfo = paginate(rows, "pastResults", 6);
    return `
      <div class="page-head"><div><h1 class="page-title">Past Sale Prices</h1><p class="page-sub">Verified realized hammer prices across completed Voltage Bids auctions.</p></div></div>
      ${renderSearchBar("s3Search", "pastResults", "Search title, brand, category...", `<div class="field filter-field-md"><label>Category</label><select onchange="uiFilters.s3Category=this.value; uiPages.pastResults=1; VB.renderScreenOnly()"><option value="">All Categories</option>${st.categories.map((c) => `<option value="${c.category_id}" ${uiFilters.s3Category == c.category_id ? "selected" : ""}>${esc(c.category_name)}</option>`).join("")}</select></div>`)}
      <div class="card table-wrap">
        <table><thead><tr><th>Lot #</th><th>Item</th><th>Category</th><th>Format</th><th>Realized Hammer Price</th><th>Closed</th></tr></thead>
          <tbody>${pageInfo.slice.map((r) => {
            const a = getAuction(r.auction_id); const p = a ? getProduct(a.product_id) : null; const cat = p ? getCategory(p.category_id) : null;
            return `<tr><td>#${r.auction_id}</td><td><strong>${esc(p ? p.title : "")}</strong></td><td>${esc(cat ? cat.category_name : "—")}</td><td>${esc(a ? a.auction_type : "—")}</td><td class="num-cell"><strong>${Store.formatINR(r.final_payable_price)}</strong></td><td>${Store.formatDateTime(r.declared_at)}</td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("pastResults", pageInfo)}
      </div>
    `;
  }

  // ----------------------------------------------------------
  // LOGIN / SIGNUP WITH PENDING-INTENT REDIRECT (S4)
  // ----------------------------------------------------------
  function renderAuth() {
    const st = getState();
    const intent = st.pendingIntent;
    return `
      <div class="page-head"><div><h1 class="page-title">Login / Signup</h1><p class="page-sub">Authenticate to access your unified Buying &amp; Selling dashboard, or quick-switch a demo persona below.</p></div></div>
      ${intent ? `<div class="notice notice-blue" style="margin-bottom:14px"><span><strong>Redirect Armed:</strong> After signing in (and KYC check if required), we will automatically return you to <strong>${esc(intent.actionName || intent.screen)}</strong>.</span><button type="button" class="btn btn-sm" onclick="VB.getState().pendingIntent=null; VB.persist(); VB.renderScreenOnly()">Clear Redirect</button></div>` : ""}

      <div class="grid-2">
        <div class="card">
          <h3>Quick Demo Account Sign-In</h3>
          <p class="muted-xs" style="margin:6px 0 12px">Click any persona to sign in and test permissions, KYC states, and pending redirects:</p>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${st.users.map((usr) => `
              <div class="persona-card" onclick="loginDemoUser(${usr.user_id})">
                <div><strong>${esc(usr.legal_first_name)} ${esc(usr.legal_last_name)}</strong> <span class="muted-xs">@${esc(usr.username)}</span><div class="muted-xs">${usr.role === "ADMIN" ? "Platform Administrator" : `${esc(usr.occupation || "Member")} · Buying &amp; Selling`}</div></div>
                <div class="btn-row">${usr.role === "ADMIN" ? `<span class="pill pill-blue">ADMIN</span>` : statusPill(usr.kyc_status)}${usr.status !== "ACTIVE" ? statusPill(usr.status) : ""}</div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="card">
          <h3>Register New Member Account</h3>
          <div class="form-grid" style="margin-top:10px">
            <div class="field"><label>First Name</label><input id="regFirst" placeholder="Aditi" /></div>
            <div class="field"><label>Last Name</label><input id="regLast" placeholder="Rao" /></div>
            <div class="field"><label>Email</label><input id="regEmail" placeholder="aditi@demo.in" /></div>
            <div class="field"><label>Mobile</label><input id="regMobile" placeholder="+91 98000 12345" /></div>
          </div>
          <button type="button" class="btn btn-primary" style="width:100%;margin-top:12px" onclick="registerNewDemoUser()">Create Account &amp; Continue to KYC →</button>
        </div>
      </div>
    `;
  }

  global.loginDemoUser = function (userId) {
    const st = getState();
    const u = getUser(userId);
    if (!u) return;
    if (u.status !== "ACTIVE") { toast(`Account "${u.legal_first_name}" is ${u.status} and cannot sign in.`, "error"); return; }
    st.activeUserId = u.user_id;
    persist();
    toast(`Signed in as ${u.legal_first_name} ${u.legal_last_name}.`, "success");
    if (u.role === "ADMIN") {
      st.pendingIntent = null;
      navigate("admin-dashboard");
      return;
    }
    if (!resumePendingIntent()) {
      navigate("dashboard");
    }
  };

  global.registerNewDemoUser = function () {
    const st = getState();
    const f = (document.getElementById("regFirst") || {}).value || "Aditi";
    const l = (document.getElementById("regLast") || {}).value || "Rao";
    const e = (document.getElementById("regEmail") || {}).value || `user${Date.now()}@demo.in`;
    const m = (document.getElementById("regMobile") || {}).value || "+91 98000 00099";
    const newId = Store.nextId(st.users, "user_id");
    st.users.push({
      user_id: newId, username: `${f.toLowerCase()}_${newId}`, legal_first_name: f, legal_last_name: l,
      mobile_no: m, email: e, password_hash: "demo123", role: "USER", dob: "1995-01-01", occupation: "Collector",
      profile_photo: (f[0] + l[0]).toUpperCase(), account_holder_name: `${f} ${l}`, bank_account_reference: "", ifsc_code: "",
      bank_verification_status: "PENDING", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "NOT_SUBMITTED"
    });
    st.activeUserId = newId;
    persist();
    toast("Account created! Complete KYC verification next.", "success");
    if (!resumePendingIntent()) {
      st.uiTabs.profileKyc = "KYC";
      navigate("profile-kyc");
    }
  };

  // ----------------------------------------------------------
  // NOTIFICATIONS CENTER (S8 - linked from top bar bell icon)
  // ----------------------------------------------------------
  function renderNotifications() {
    const st = getState();
    const u = currentUser();
    if (!u) return `<div class="empty-state">Sign in to view notifications.</div>`;
    const list = st.notifications.filter((n) => n.user_id === u.user_id && matchesQuery(uiFilters.s8Search, n.title, n.message, n.notification_type));
    const pageInfo = paginate(list, "notifications", 6);
    return `
      ${renderBreadcrumbs([{ label: "Dashboard", screen: u.role === "ADMIN" ? "admin-dashboard" : "dashboard" }, { label: "Notifications" }], u.role === "ADMIN" ? "admin-dashboard" : "dashboard")}
      <div class="page-head"><div><h1 class="page-title">Notifications</h1><p class="page-sub">Auction alerts, KYC decisions, checkout deadlines, dispatch &amp; dispute updates.</p></div><button type="button" class="btn btn-sm btn-secondary" onclick="markAllRead()">Mark All Read</button></div>
      ${renderSearchBar("s8Search", "notifications", "Search notifications...")}
      <div class="card">
        ${pageInfo.total === 0 ? `<div class="muted-xs">No notifications.</div>` : pageInfo.slice.map((n) => `
          <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);gap:12px;flex-wrap:wrap">
            <div><div class="btn-row">${!n.is_read ? `<span class="pill pill-blue">New</span>` : ""}<strong>${esc(n.title)}</strong></div><div class="muted-xs" style="margin-top:3px">${esc(n.message)} · ${Store.formatDateTime(n.created_at)}</div></div>
            <div class="btn-row"><button type="button" class="btn btn-sm btn-primary" onclick="openNotificationTarget(${n.notification_id})">Open →</button></div>
          </div>
        `).join("")}
        ${renderPagination("notifications", pageInfo)}
      </div>
    `;
  }

  global.markAllRead = function () {
    const u = currentUser();
    if (!u) return;
    getState().notifications.filter((n) => n.user_id === u.user_id).forEach((n) => { n.is_read = true; });
    persist();
    VB.renderAll();
  };

  global.openNotificationTarget = function (notifId) {
    const st = getState();
    const n = st.notifications.find((x) => x.notification_id === notifId);
    if (!n) return;
    n.is_read = true;
    persist();
    const screen = VB.resolveRoute(n.reference_screen);
    const opts = {};
    if (["checkout", "live-auction", "auction-detail", "seller-auction-detail"].includes(screen)) opts.auctionId = n.reference_id;
    if (["request-detail", "admin-verify-detail"].includes(screen)) opts.requestId = n.reference_id;
    if (["purchase-detail", "sale-detail", "admin-order-detail"].includes(screen)) opts.orderId = n.reference_id;
    if (["dispute-detail", "admin-dispute-detail"].includes(screen)) opts.disputeId = n.reference_id;
    navigate(screen, opts);
  };

  // ----------------------------------------------------------
  // TOKENIZED EMAIL THIRD-PARTY EXPERT PORTAL (ZERO LOGIN / NO SIDEBAR)
  // ----------------------------------------------------------
  function renderExpertSubmit() {
    const st = getState();
    const u = currentUser();
    const token = st.activeExpertToken;
    const link = (st.verification_links || []).find((l) => l.token === token);
    if (!link) {
      return `<div class="card"><div class="notice notice-red"><span>Invalid or missing verification submission link.</span></div></div>`;
    }
    if (link.revoked) {
      return `<div class="card"><div class="notice notice-red"><span>This verification link was revoked and superseded by a newer verification link.</span></div></div>`;
    }
    if (link.used) {
      return `<div class="card"><div class="notice notice-green"><span><strong>Verification Report Already Submitted</strong> This single-use verification link is now permanently disabled. Both Seller and Admin have been notified.</span></div></div>`;
    }
    if (Date.now() > new Date(link.expires_at).getTime()) {
      return `<div class="card"><div class="notice notice-red"><span>This time-limited link expired on ${Store.formatDateTime(link.expires_at)}.</span></div></div>`;
    }
    if ((link.failed_otp_attempts || 0) >= 5) {
      return `<div class="card"><div class="notice notice-red"><span>Too many failed verification attempts. Link locked for security.</span></div></div>`;
    }

    const r = st.product_requests.find((x) => x.request_id === link.request_id);
    const p = r ? getProduct(r.product_id) : null;
    const exp = VB.getExpert(link.expert_id);
    const cat = p ? getCategory(p.category_id) : null;

    if (!r || !p || !exp) {
      return `<div class="card"><div class="notice notice-red"><span>Assigned product record unavailable.</span></div></div>`;
    }
    if (u && u.role !== "ADMIN" && u.user_id === r.seller_id) {
      return `<div class="card"><div class="notice notice-red"><span>Access denied: Verification links are emailed exclusively to the assigned expert and are restricted from the seller.</span></div></div>`;
    }

    if (!link.otp_verified) {
      return `
        <div class="page-head"><div><h1 class="page-title">Expert Email Verification</h1><p class="page-sub">Restricted scope — access limited solely to assigned product Request #${r.request_id}.</p></div><span class="pill pill-amber">Step 1 of 2: Email Check</span></div>
        <div class="grid-2">
          <div class="card">
            <h3>Verify Registered Expert Email</h3>
            <p class="muted-xs" style="margin:6px 0 12px">A 6-digit verification code was emailed directly to <strong>${esc(exp.email)}</strong>.</p>
            <div class="notice notice-blue" style="margin-bottom:12px"><span><strong>Demo Email Inbox Simulation:</strong> Email <code>${esc(exp.email)}</code> · Verification Code: <code>${esc(link.otp_code)}</code> · Expires ${Store.formatDateTime(link.expires_at)}</span></div>
            <div class="field"><label>Registered Expert Email</label><input id="expOtpContact" type="email" value="${esc(exp.email)}" /></div>
            <div class="field" style="margin-top:8px"><label>6-Digit Email Verification Code</label><input id="expOtpCode" placeholder="Enter 6-digit code" /></div>
            <button type="button" class="btn btn-primary" style="margin-top:12px;width:100%" onclick="verifyExpertLinkOtp('${esc(link.token)}')">Verify &amp; Open Assigned Product Dossier →</button>
          </div>
          <div class="card">
            <h3>Access Policy Notice</h3>
            <div class="muted-xs">No separate expert account, login, or dashboard is used. Upon verification, you may review only the assigned product's information, photos, certificates, invoices, and documents to submit your decision and market valuation.</div>
          </div>
        </div>
      `;
    }

    const photos = (p.photos && p.photos.length) ? p.photos : String((r.documents_detail && r.documents_detail.product_photos) || "").split(",").map((x) => x.trim()).filter(Boolean);
    const videos = (p.videos && p.videos.length) ? p.videos : String((r.documents_detail && r.documents_detail.video_proof) || "").split(",").map((x) => x.trim()).filter(Boolean);

    return `
      <div class="page-head"><div><h1 class="page-title">Third-Party Expert Verification · Req #${r.request_id}</h1><p class="page-sub">Expert: ${esc(exp.name)} · ${esc(exp.qualifications)} (${exp.experience_years} yrs exp)</p></div><span class="pill pill-blue">Restricted Assignment Scope</span></div>
      <div class="grid-2" style="align-items:start">
        <div class="card">
          <h3>Assigned Product Details &amp; Supporting Documents</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Title &amp; Brand</span><span class="kv-val">${esc(p.title)} (${esc(p.brand)})</span></div>
            <div class="kv-item"><span class="kv-label">Category &amp; Condition</span><span class="kv-val">${esc(cat ? cat.category_name : "Collectible")} · ${esc(p.condition)}</span></div>
            <div class="kv-item"><span class="kv-label">Declared Serial</span><span class="kv-val"><code>${esc(p.serial_number)}</code></span></div>
            <div class="kv-item"><span class="kv-label">Seller Expected Price</span><span class="kv-val">${Store.formatINR(r.expected_price || 0)}</span></div>
          </div>
          <p class="muted-xs" style="margin-bottom:12px">${esc(p.description)}</p>
          <div class="source-subsection">
            <div class="source-subsection-title">Seller Photographs &amp; Videos (${photos.length} Photos · ${videos.length} Videos)</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${photos.map((ph, idx) => `<div class="doc-row"><span>${icon("camera", 13)} Photo ${idx + 1}: <strong>${esc(ph)}</strong></span><button type="button" class="btn btn-sm btn-secondary" onclick="openImagePopup('Seller Photo: ${esc(ph)}', '', ${p.category_id || 1})">Preview</button></div>`).join("") || `<div class="muted-xs">No photos provided.</div>`}
              ${videos.map((vd) => `<div class="doc-row"><span>${icon("video", 13)} Video: <strong>${esc(vd)}</strong></span><span class="pill pill-blue">Media</span></div>`).join("")}
            </div>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Certificates, Invoices &amp; Supporting Documents (${(r.documents_list || []).length})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${(r.documents_list || []).map((doc) => `<div class="doc-row"><span>${icon("paperclip", 13)} <strong>${esc(doc.doc_type)}</strong> · ${esc(doc.file_name)}</span><span class="pill pill-gray">${esc(doc.size_label || "Document")}</span></div>`).join("") || `<div class="muted-xs">No documents uploaded.</div>`}
            </div>
          </div>
        </div>

        <div class="card">
          <h3>Submit Verification Decision, Reports &amp; Valuation</h3>
          <div class="form-grid" style="margin-top:10px">
            <div class="field"><label>Verification Decision (Required)</label>
              <select id="expFormDecision">
                <option value="APPROVED">APPROVE Product (Genuine &amp; Eligible)</option>
                <option value="REJECTED">REJECT Product (Authenticity / Document Fail)</option>
              </select>
            </div>
            <div class="field"><label>Condition Grade</label><input id="expFormGrade" value="Grade A- (Verified)" /></div>
            <div class="field"><label>Verified Serial Number</label><input id="expFormSerial" value="${esc(p.serial_number)}" /></div>
            <div class="field"><label>Supporting Photos (Comma-separated)</label><input id="expFormPhotos" value="expert_doc_review_1.jpg, serial_check_2.jpg" /></div>
            <div class="field"><label>Estimated Min Market Price (₹, Req if Approved)</label><input type="number" id="expFormMin" value="${r.estimated_min_price || Math.round((r.expected_price || 50000) * 0.85)}" /></div>
            <div class="field"><label>Estimated Max Market Price (₹, Req if Approved)</label><input type="number" id="expFormMax" value="${r.estimated_max_price || Math.round((r.expected_price || 50000) * 1.15)}" /></div>
          </div>
          <div class="form-grid" style="margin-top:8px">
            <div class="field"><label>Supporting Report Title</label><input id="expFormCertTitle" value="Expert Verification &amp; Valuation Report" /></div>
            <div class="field"><label>Supporting Report File / Ref</label><input id="expFormCertUrl" value="Expert_Report_Req${r.request_id}.pdf" /></div>
          </div>
          <div class="field" style="margin-top:8px"><label>Verification Remarks (Mandatory for Approval or Rejection)</label><textarea id="expFormRemarks" placeholder="Document inspection summary, provenance review, or rejection reason...">Reviewed ownership invoice, certificates, and high-resolution photographs; serial and authenticity confirmed.</textarea></div>
          <button type="button" class="btn btn-primary" style="width:100%;margin-top:12px" onclick="withSubmitLock(this, 'exp_sub_${link.token}', () => submitExpertTokenReport('${esc(link.token)}'))">Submit Verification Decision &amp; Disable Link</button>
        </div>
      </div>
    `;
  }

  global.verifyExpertLinkOtp = function (token) {
    const st = getState();
    const link = (st.verification_links || []).find((l) => l.token === token);
    if (!link || link.used || link.revoked) return;
    const r = st.product_requests.find((x) => x.request_id === link.request_id);
    const u = currentUser();
    if (u && u.role !== "ADMIN" && r && u.user_id === r.seller_id) { toast("Access denied for sellers.", "error"); return; }
    const exp = VB.getExpert(link.expert_id);
    const contact = ((document.getElementById("expOtpContact") || {}).value || "").trim().toLowerCase();
    const code = ((document.getElementById("expOtpCode") || {}).value || "").trim();
    const matchesEmail = exp && contact === (exp.email || "").toLowerCase();
    if (!matchesEmail || code !== link.otp_code) {
      link.failed_otp_attempts = (link.failed_otp_attempts || 0) + 1;
      persist();
      toast(`Invalid registered email or code (${5 - link.failed_otp_attempts} attempts left).`, "error");
      VB.renderScreenOnly();
      return;
    }
    link.otp_verified = true;
    addAudit("Expert Portal", "EMAIL_CODE_VERIFIED", `Link ${link.token} (Req #${link.request_id})`);
    persist();
    toast("Email verified. Assigned product dossier unlocked.", "success");
    VB.renderScreenOnly();
  };

  global.submitExpertTokenReport = function (token) {
    const st = getState();
    const link = (st.verification_links || []).find((l) => l.token === token);
    if (!link || !link.otp_verified || link.used || link.revoked) { toast("Unauthorized or expired submission link.", "error"); return; }
    const r = st.product_requests.find((x) => x.request_id === link.request_id);
    const u = currentUser();
    if (u && u.role !== "ADMIN" && r && u.user_id === r.seller_id) { toast("Access denied for sellers.", "error"); return; }
    const p = r ? getProduct(r.product_id) : null;
    const exp = VB.getExpert(link.expert_id);
    if (!r || !p || !exp) return;

    const decision = (document.getElementById("expFormDecision") || {}).value || "APPROVED";
    const grade = ((document.getElementById("expFormGrade") || {}).value || "").trim() || "Reviewed";
    const serial = ((document.getElementById("expFormSerial") || {}).value || "").trim() || p.serial_number;
    const photos = (((document.getElementById("expFormPhotos") || {}).value || "").split(",").map((x) => x.trim()).filter(Boolean));
    const minVal = Number((document.getElementById("expFormMin") || {}).value || 0);
    const maxVal = Number((document.getElementById("expFormMax") || {}).value || 0);
    const certTitle = ((document.getElementById("expFormCertTitle") || {}).value || "").trim();
    const certUrl = ((document.getElementById("expFormCertUrl") || {}).value || "").trim();
    const remarks = ((document.getElementById("expFormRemarks") || {}).value || "").trim();

    if (!remarks) {
      toast("Mandatory verification remarks are required to approve or reject.", "warn");
      return;
    }
    if (decision === "APPROVED" && (minVal <= 0 || maxVal < minVal)) {
      toast("Valid estimated minimum and maximum market prices are required when approving.", "warn");
      return;
    }

    const nowIso = new Date().toISOString();
    p.serial_number = serial;
    p.condition_report = `${grade}: ${remarks}`;
    r.expert_report = {
      expert_id: exp.expert_id,
      decision,
      authenticity_result: decision === "APPROVED" ? "AUTHENTIC" : "REJECTED",
      authenticity_summary: remarks,
      remarks,
      condition_grade: grade,
      verified_serial: serial,
      estimated_min_price: decision === "APPROVED" ? minVal : null,
      estimated_max_price: decision === "APPROVED" ? maxVal : null,
      submitted_at: nowIso
    };
    r.verification_remarks = remarks;
    if (certTitle && certUrl) {
      r.third_party_certificates = r.third_party_certificates || [];
      r.third_party_certificates.push({ id: Date.now(), title: certTitle, url: certUrl });
    }
    if (photos.length) {
      r.third_party_photos = (r.third_party_photos || []).concat(photos.map((lbl, idx) => ({ id: Date.now() + idx, label: lbl, isSvgDemo: true })));
    }

    if (decision === "APPROVED") {
      r.estimated_min_price = minVal;
      r.estimated_max_price = maxVal;
      r.valuation_source = "EXPERT";
      r.third_party_status = "APPROVED";
      r.status = "AWAITING_SELLER_ACCEPTANCE";
      r.verification_stage = "AWAITING_SELLER_ACCEPTANCE";
      r.rejection_reason = "";
      p.verification_status = "AWAITING_SELLER_ACCEPTANCE";
      r.submission_history = r.submission_history || [];
      r.submission_history.push({ version: r.submission_history.length + 1, action: "EXPERT_APPROVED", at: nowIso, remarks: `Expert ${exp.name} approved (${Store.formatINR(minVal)}–${Store.formatINR(maxVal)}): ${remarks}` });
      addNotification(r.seller_id, `Expert Approved Req #${r.request_id} — Accept Valuation`, `${exp.name} approved your item and valued it at ${Store.formatINR(minVal)}–${Store.formatINR(maxVal)}. Accept valuation to auto-approve.`, "PRODUCT_APPROVED", "request-detail", r.request_id);
      addNotification(99, `Expert Approved Req #${r.request_id}`, `${exp.name} approved and valued at ${Store.formatINR(minVal)}–${Store.formatINR(maxVal)}. Awaiting Seller valuation acceptance.`, "EXPERT_REPORT_SUBMITTED", "admin-verify-detail", r.request_id);
    } else {
      r.estimated_min_price = null;
      r.estimated_max_price = null;
      r.third_party_status = "REJECTED";
      r.status = "REJECTED";
      r.verification_stage = "EXPERT_REJECTED";
      r.rejection_reason = remarks;
      p.verification_status = "REJECTED";
      p.listed = false;
      r.submission_history = r.submission_history || [];
      r.submission_history.push({ version: r.submission_history.length + 1, action: "EXPERT_REJECTED", at: nowIso, remarks: `Expert ${exp.name} rejected: ${remarks}` });
      addNotification(r.seller_id, `Expert Rejected Req #${r.request_id}`, `Reason: ${remarks}`, "PRODUCT_REJECTED", "request-detail", r.request_id);
      addNotification(99, `Expert Rejected Req #${r.request_id}`, `${exp.name} rejected: ${remarks}`, "EXPERT_REPORT_SUBMITTED", "admin-verify-detail", r.request_id);
    }

    link.used = true;
    link.submitted_at = nowIso;
    exp.completed_verifications = Number(exp.completed_verifications || 0) + 1;

    addAudit(exp.name, `EXPERT_${decision}`, `Req #${r.request_id} · Verification link disabled`);
    persist();
    toast(`Verification decision (${decision}) submitted. Link disabled; Seller & Admin notified.`, "success");
    VB.renderAll();
  };

  registerScreens({
    home: renderHome,
    browse: renderBrowse,
    "auction-detail": renderAuctionDetail,
    participation: renderParticipation,
    "live-auction": renderLiveAuction,
    checkout: renderCheckout,
    "past-results": renderPastResults,
    auth: renderAuth,
    notifications: renderNotifications,
    "expert-submit": renderExpertSubmit
  });
})(window);
