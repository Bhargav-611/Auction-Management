// Voltage Bids Admin Control Center — Overview, Users & KYC, Verification, Catalog, Auctions, Finance, Orders, Disputes, Analytics & Settings
(function (global) {
  const VB = global.VB;
  const {
    Store, getState, persist, CORRECTION_FIELD_DEFS, uiFilters, uiPages, getTab,
    matchesQuery, renderSearchBar, renderTabs, renderBreadcrumbs, renderTimeline, renderOrderProgress,
    paginate, renderPagination, renderLotArtwork, normalizeRequestStatus, getRequestDisplayStatus,
    getRequestStatusRule, renderRuleBanner, currentUser, getUser, getProduct, getCategory,
    getAuction, getResultForAuction, esc, icon, toast, statusPill, addNotification, addAudit,
    openModal, closeModal, navigate, renderActionMenu, getAuctionBids, finalizeAuction, releaseOrderSettlement,
    registerScreens
  } = VB;

  function renderNeedAdmin() {
    return `<div class="card"><div class="notice notice-red"><span>Admin privileges required. Sign in as <strong>Meera Iyer (Admin)</strong> to access compliance controls.</span><button type="button" class="btn btn-sm btn-primary" onclick="loginDemoUser(99)">Sign In as Admin</button></div></div>`;
  }

  // ==========================================================
  // 1. ADMIN OPERATIONAL CONTROL CENTER (NO HEAVY CHARTS)
  // ==========================================================
  function renderAdminDashboard() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();

    const pendingKyc = st.kyc_requests.filter((k) => k.status === "PENDING").length;
    const pendingProd = st.product_requests.filter((r) => ["SUBMITTED", "UNDER_ADMIN_REVIEW", "EXPERT_REPORT_SUBMITTED"].includes(normalizeRequestStatus(r))).length;
    const thirdPartyPend = st.product_requests.filter((r) => ["PENDING_THIRD_PARTY_VERIFICATION", "AWAITING_EXPERT_VERIFICATION"].includes(normalizeRequestStatus(r))).length;
    const liveCount = st.auctions.filter((a) => a.status === "LIVE").length;
    const openDisp = st.disputes.filter((d) => !VB.isDisputeClosedStatus(d.status)).length;
    const pendingRefunds = st.transactions.filter((t) => t.transaction_type === "REFUND" && t.status === "PENDING").length;
    const pendingSett = st.orders.filter((o) => !["SETTLED", "REFUNDED_TO_BUYER"].includes(o.settlement_status)).length;

    const summaryCards = [
      { label: "Pending KYC Requests", val: pendingKyc, screen: "admin-users", tabs: { adminUsers: "PENDING_KYC" } },
      { label: "Pending Product Verification", val: pendingProd, screen: "admin-verification", tabs: { adminVerification: "NEW_REQUESTS" } },
      { label: "Third-Party Verification", val: thirdPartyPend, screen: "admin-verification", tabs: { adminVerification: "THIRD_PARTY" } },
      { label: "Live Auctions", val: liveCount, screen: "admin-auctions", tabs: { adminAuctions: "LIVE" } },
      { label: "Open Disputes", val: openDisp, screen: "admin-disputes", tabs: { adminDisputes: "OPEN" } },
      { label: "Pending Refunds", val: pendingRefunds, screen: "admin-finance", tabs: { adminFinance: "REFUNDS" } },
      { label: "Pending Settlements", val: pendingSett, screen: "admin-finance", tabs: { adminFinance: "SETTLEMENTS" } }
    ];

    const queue = [];
    st.kyc_requests.filter((k) => k.status === "PENDING").forEach((k) => {
      const usr = getUser(k.user_id);
      queue.push({ pri: "high", title: `Review KYC Submission #${k.kyc_id}`, desc: `${usr ? `${usr.legal_first_name} ${usr.legal_last_name}` : ""} · Submitted ${Store.formatDateTime(k.submitted_at)}`, cta: "Review KYC", screen: "admin-user-detail", opts: { selectedUserId: k.user_id } });
    });
    st.product_requests.filter((r) => ["SUBMITTED", "UNDER_ADMIN_REVIEW", "EXPERT_REPORT_SUBMITTED", "PENDING_THIRD_PARTY_VERIFICATION", "AWAITING_EXPERT_VERIFICATION", "APPEAL_UNDER_REVIEW"].includes(normalizeRequestStatus(r))).forEach((r) => {
      const p = getProduct(r.product_id);
      const ds = getRequestDisplayStatus(r);
      queue.push({ pri: "med", title: `Verify Product Request #${r.request_id}`, desc: `${p ? p.title : ""} · ${ds.label}`, cta: "Open Workspace", screen: "admin-verify-detail", opts: { requestId: r.request_id } });
    });
    st.disputes.filter((d) => !VB.isDisputeClosedStatus(d.status)).forEach((d) => {
      queue.push({ pri: "high", title: `Resolve Open Dispute #${d.dispute_id}`, desc: `Order #${d.order_id} · ${d.description}`, cta: "Resolve Dispute", screen: "admin-dispute-detail", opts: { disputeId: d.dispute_id } });
    });
    st.bids.filter((b) => b.is_anonymous_flag && b.bid_status === "VALID").forEach((b) => {
      queue.push({ pri: "high", title: `Inspect Flagged Anonymous Bid #${b.bid_id}`, desc: `Lot #${b.auction_id} · ${b.bidder_name} (${Store.formatINR(b.bid_amount)})`, cta: "Inspect & Moderate", screen: "live-auction", opts: { auctionId: b.auction_id } });
    });
    st.transactions.filter((t) => t.status === "FAILED" || (t.transaction_type === "REFUND" && t.status === "PENDING")).forEach((t) => {
      queue.push({ pri: "info", title: `Finance Action: Txn #${t.transaction_id} (${t.transaction_type})`, desc: `${Store.formatINR(t.amount)} · Status: ${t.status}`, cta: "Inspect Txn", screen: "admin-txn-detail", opts: { txnId: t.transaction_id } });
    });

    const auditLogs = [...(st.audit_logs || [])].sort((a, b) => new Date(b.at) - new Date(a.at) || (Number(b.log_id) || 0) - (Number(a.log_id) || 0));
    const auditFiltered = auditLogs.filter((l) => matchesQuery(uiFilters.s23Search, l.log_id, l.actor, l.action, l.target, l.at));
    const auditPage = paginate(auditFiltered, "adminAudit", 8);

    return `
      <div class="page-head">
        <div><h1 class="page-title">Admin Operational Control Center</h1><p class="page-sub">Click any KPI card to jump directly into the pre-filtered operational queue.</p></div>
        <button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-reports')">Reports &amp; Analytics →</button>
      </div>

      <div class="kpi-grid">
        ${summaryCards.map((c) => `<div class="card kpi-card kpi-card-clickable" onclick="navigate('${c.screen}', { tabs: ${JSON.stringify(c.tabs).replace(/"/g, "&quot;")} })"><div class="kpi-label">${esc(c.label)}</div><div class="kpi-val">${c.val}</div><div class="kpi-hint" style="color:var(--primary)">Open Filtered Queue →</div></div>`).join("")}
      </div>

      <div class="card">
        <div class="between" style="margin-bottom:10px"><h3>Prioritized Admin Work Queue (${queue.length})</h3><span class="muted-xs">Immediate review &amp; compliance actions</span></div>
        ${queue.length === 0 ? `<div class="notice notice-green"><span>Operational queue clear!</span></div>` : `
          <div style="display:flex;flex-direction:column;gap:8px">
            ${queue.map((q) => `<div class="action-queue-item priority-${q.pri}"><div><strong>${esc(q.title)}</strong><div class="muted-xs">${esc(q.desc)}</div></div><button type="button" class="btn btn-sm btn-primary" onclick="navigate('${q.screen}', ${JSON.stringify(q.opts || {}).replace(/"/g, "&quot;")})">${esc(q.cta)} →</button></div>`).join("")}
          </div>
        `}
      </div>

      <div class="card table-wrap" style="margin-top:16px">
        <div class="between" style="margin-bottom:10px;gap:10px;flex-wrap:wrap">
          <div><h3>Audit Log (${auditFiltered.length})</h3><div class="muted-xs">System, buyer, seller, expert, and admin activity trail</div></div>
          ${renderSearchBar("s23Search", "adminAudit", "Search actor, action, target...", "", true)}
        </div>
        <table>
          <thead><tr><th>Log #</th><th>Timestamp</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead>
          <tbody>
            ${auditPage.total === 0 ? `<tr><td colspan="5" class="muted-xs">No audit entries match this filter.</td></tr>` : auditPage.slice.map((l) => `<tr><td>#${l.log_id}</td><td class="muted-xs">${Store.formatDateTime(l.at)}</td><td><strong>${esc(l.actor)}</strong></td><td><code>${esc(l.action)}</code></td><td>${esc(l.target)}</td></tr>`).join("")}
          </tbody>
        </table>
        ${renderPagination("adminAudit", auditPage)}
      </div>
    `;
  }

  // ==========================================================
  // 2. USERS & KYC (UNIFIED) -> USER DETAIL PAGE
  // ==========================================================
  function renderAdminUsers() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const members = st.users.filter((x) => x.role !== "ADMIN");
    const byTab = {
      ALL: members,
      PENDING_KYC: members.filter((x) => x.kyc_status === "PENDING"),
      CORRECTION_REQUIRED: members.filter((x) => x.kyc_status === "REJECTED" && st.kyc_requests.some((k) => k.user_id === x.user_id && k.remaining_resubmissions > 0)),
      VERIFIED: members.filter((x) => x.kyc_status === "APPROVED" && x.status === "ACTIVE"),
      REJECTED_KYC: members.filter((x) => x.kyc_status === "REJECTED"),
      SUSPENDED: members.filter((x) => x.status !== "ACTIVE")
    };
    const activeTab = getTab("adminUsers", "PENDING_KYC");
    const filtered = (byTab[activeTab] || []).filter((m) => matchesQuery(uiFilters.s24Search, m.user_id, m.legal_first_name, m.legal_last_name, m.email, m.kyc_status, m.status));
    const pageInfo = paginate(filtered, "adminUsers", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">Users &amp; KYC Verification</h1><p class="page-sub">Unified member roster and KYC approval queue.</p></div></div>
      ${renderTabs("adminUsers", "adminUsers", [
        { id: "ALL", label: "All Users", count: byTab.ALL.length },
        { id: "PENDING_KYC", label: "Pending KYC", count: byTab.PENDING_KYC.length },
        { id: "CORRECTION_REQUIRED", label: "Correction Required", count: byTab.CORRECTION_REQUIRED.length },
        { id: "VERIFIED", label: "Verified Users", count: byTab.VERIFIED.length },
        { id: "REJECTED_KYC", label: "Rejected KYC", count: byTab.REJECTED_KYC.length },
        { id: "SUSPENDED", label: "Suspended Users", count: byTab.SUSPENDED.length }
      ])}
      ${renderSearchBar("s24Search", "adminUsers", "Search name, email, status...")}
      <div class="card table-wrap">
        <table><thead><tr><th>User #</th><th>Member</th><th>KYC Status</th><th>Account Status</th><th>Activity</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No users match this filter.</td></tr>` : pageInfo.slice.map((m) => {
            const bids = st.auction_participants.filter((p) => p.user_id === m.user_id).length;
            const reqs = st.product_requests.filter((r) => r.seller_id === m.user_id).length;
            return `<tr><td>#${m.user_id}</td><td><strong>${esc(m.legal_first_name)} ${esc(m.legal_last_name)}</strong><div class="muted-xs">${esc(m.email)}</div></td><td>${statusPill(m.kyc_status)}</td><td>${statusPill(m.status)}</td><td class="muted-xs">${bids} bids · ${reqs} requests</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-user-detail', { selectedUserId: ${m.user_id} })">Inspect &amp; Act →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("adminUsers", pageInfo)}
      </div>
    `;
  }

  function renderAdminUserDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const m = getUser(st.selectedUserId) || st.users.find((x) => x.role !== "ADMIN");
    if (!m) return `<div class="empty-state">User not found.</div>`;
    const kyc = st.kyc_requests.find((k) => k.user_id === m.user_id);
    const bidsCount = st.auction_participants.filter((p) => p.user_id === m.user_id).length;
    const reqsCount = st.product_requests.filter((r) => r.seller_id === m.user_id).length;
    const disps = st.disputes.filter((d) => { const o = st.orders.find((x) => x.order_id === d.order_id); return o && (o.buyer_id === m.user_id || o.seller_id === m.user_id); });

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Users & KYC", screen: "admin-users" }, { label: `${m.legal_first_name} ${m.legal_last_name}` }], "admin-users")}
      <div class="page-head"><div><h1 class="page-title">${esc(m.legal_first_name)} ${esc(m.legal_last_name)} (#${m.user_id})</h1><p class="page-sub">${esc(m.email)} · ${esc(m.mobile_no)}</p></div><div class="btn-row">${statusPill(m.kyc_status)}${statusPill(m.status)}</div></div>

      <div class="grid-2">
        <div class="card">
          <h3>Personal, Bank &amp; Activity Summary</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Bank IFSC / Ref</span><span class="kv-val">${esc(m.ifsc_code || "—")} · ${esc(m.bank_account_reference || "—")}</span></div>
            <div class="kv-item"><span class="kv-label">Activity</span><span class="kv-val">${bidsCount} Auctions Joined · ${reqsCount} Selling Requests</span></div>
            <div class="kv-item"><span class="kv-label">Related Disputes</span><span class="kv-val">${disps.length} Dispute(s)</span></div>
            <div class="kv-item"><span class="kv-label">KYC Documents</span><span class="kv-val">${kyc ? `${esc(kyc.kyc_documents.id_proof)}, ${esc(kyc.kyc_documents.address_proof)}` : "Not submitted"}</span></div>
          </div>
          <div class="btn-row">
            ${m.status === "ACTIVE" ? `<button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('adminToggleBlockUser', [${m.user_id}, 'SUSPENDED'], { title: 'Suspend Member', message: 'Suspend ${esc(m.legal_first_name)} from auctions?', confirmLabel: 'Suspend User' })">Suspend User</button><button type="button" class="btn btn-sm btn-danger" onclick="confirmAction('adminToggleBlockUser', [${m.user_id}, 'BLOCKED'], { title: 'Block Member', message: 'Permanently block ${esc(m.legal_first_name)} from the platform?', confirmLabel: 'Block User' })">Block User</button>` : `<button type="button" class="btn btn-sm btn-green" onclick="adminToggleBlockUser(${m.user_id}, 'ACTIVE')">Activate Account</button>`}
          </div>
        </div>

        <div class="card">
          <h3>KYC Decision Controls</h3>
          <div class="field" style="margin:10px 0"><label>Admin Remarks (required for Rejection / Correction)</label><textarea id="adminKycRemark" placeholder="Enter verification remarks...">${esc(kyc ? kyc.admin_remarks : "")}</textarea></div>
          <div class="btn-row" style="margin-bottom:14px">
            <button type="button" class="btn btn-green" onclick="withSubmitLock(this, 'kyc_app_${m.user_id}', () => adminDecideKyc(${m.user_id}, 'APPROVED'))">Approve KYC</button>
            <button type="button" class="btn btn-secondary" onclick="adminDecideKyc(${m.user_id}, 'CORRECTION')">Request Correction</button>
            <button type="button" class="btn btn-danger" onclick="confirmAction('adminDecideKyc', [${m.user_id}, 'REJECTED'], { title: 'Reject KYC', message: 'Reject KYC submission for ${esc(m.legal_first_name)}?', confirmLabel: 'Reject KYC' })">Reject KYC</button>
          </div>
          <h4>Verification History</h4>
          ${renderTimeline(kyc ? kyc.submission_history.map((h) => ({ title: `KYC ${h.status}`, time: Store.formatDateTime(h.submitted_at), desc: h.reason || "", tone: h.status === "APPROVED" ? "done" : h.status === "REJECTED" ? "danger" : "warn" })) : [])}
        </div>
      </div>
    `;
  }

  global.adminDecideKyc = function (userId, action) {
    const st = getState(); const m = getUser(userId); if (!m) return;
    let kyc = st.kyc_requests.find((k) => k.user_id === userId);
    const remark = ((document.getElementById("adminKycRemark") || {}).value || "").trim();
    if (action !== "APPROVED" && !remark) { toast("Remarks are required when rejecting or requesting KYC correction.", "warn"); return; }
    if (!kyc) {
      kyc = { kyc_id: Store.nextId(st.kyc_requests, "kyc_id"), user_id: userId, kyc_documents: { id_proof: "PAN.pdf", address_proof: "Passport.pdf", selfie: "Selfie.jpg" }, personal_details: { full_name: `${m.legal_first_name} ${m.legal_last_name}`, dob: m.dob, pan: "VERIFIED00A" }, remaining_resubmissions: 3, submission_history: [], rejected_fields: [], rejected_field_reasons: {}, status: "PENDING", admin_remarks: "", reviewed_by: 99, submitted_at: new Date().toISOString(), reviewed_at: null };
      st.kyc_requests.push(kyc);
    }
    if (action === "APPROVED") {
      m.kyc_status = "APPROVED"; m.bank_verification_status = "VERIFIED";
      kyc.status = "APPROVED"; kyc.rejected_fields = []; kyc.rejected_field_reasons = {};
      kyc.admin_remarks = remark || "KYC approved by Admin.";
    } else {
      m.kyc_status = "REJECTED";
      kyc.status = "REJECTED"; kyc.rejected_fields = ["id_proof", "ifsc_code"];
      kyc.rejected_field_reasons = { id_proof: remark, ifsc_code: remark };
      kyc.admin_remarks = remark;
    }
    kyc.reviewed_by = 99; kyc.reviewed_at = new Date().toISOString();
    kyc.submission_history.push({ version: kyc.submission_history.length + 1, submitted_at: new Date().toISOString(), status: kyc.status, reason: kyc.admin_remarks });
    addNotification(m.user_id, `KYC ${kyc.status}`, kyc.admin_remarks, "KYC_DECISION", "profile-kyc", kyc.kyc_id);
    addAudit("Admin", `KYC_${kyc.status}`, `User #${m.user_id} (${m.legal_first_name})`);
    persist(); toast(`KYC for ${m.legal_first_name} marked ${kyc.status}.`, action === "APPROVED" ? "success" : "warn"); VB.renderAll();
  };

  // ==========================================================
  // 3. PRODUCT VERIFICATION QUEUE -> VERIFICATION WORKSPACE
  // ==========================================================
  function renderAdminVerification() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const all = st.product_requests.filter((r) => r.status !== "DRAFT");
    const byTab = {
      NEW_REQUESTS: [], UNDER_ADMIN_REVIEW: [], THIRD_PARTY: [], AWAITING_SELLER: [], APPROVED: [], REJECTED: [], APPEALS: [], WITHDRAWN: []
    };
    all.forEach((r) => {
      const ds = getRequestDisplayStatus(r);
      if (byTab[ds.adminBucket]) byTab[ds.adminBucket].push(r);
    });
    const activeTab = getTab("adminVerification", "NEW_REQUESTS");
    const filtered = activeTab === "EXPERTS"
      ? (st.experts || []).filter((e) => matchesQuery(uiFilters.s26Search, e.name, e.email, e.mobile_no, e.qualifications, e.status, e.availability))
      : (byTab[activeTab] || []).filter((r) => {
          const p = getProduct(r.product_id); const s = getUser(r.seller_id);
          return matchesQuery(uiFilters.s26Search, r.request_id, p && p.title, s && s.legal_first_name, getRequestDisplayStatus(r).label);
        });
    const pageInfo = paginate(filtered, "adminVerification", 6);

    return `
      <div class="page-head">
        <div><h1 class="page-title">Product Verification Queue &amp; Expert Directory</h1><p class="page-sub">Review product requests, assign third-party verification, inspect expert reports, or manage active experts.</p></div>
        ${activeTab === "EXPERTS" ? `<button type="button" class="btn btn-primary" onclick="openExpertFormModal(null)">+ Add Expert</button>` : ""}
      </div>
      ${renderTabs("adminVerification", "adminVerification", [
        { id: "NEW_REQUESTS", label: "New Requests", count: byTab.NEW_REQUESTS.length },
        { id: "UNDER_ADMIN_REVIEW", label: "Under Admin Review", count: byTab.UNDER_ADMIN_REVIEW.length },
        { id: "THIRD_PARTY", label: "Third-Party Verification", count: byTab.THIRD_PARTY.length },
        { id: "AWAITING_SELLER", label: "Awaiting Seller Acceptance", count: byTab.AWAITING_SELLER.length },
        { id: "APPROVED", label: "Approved", count: byTab.APPROVED.length },
        { id: "REJECTED", label: "Rejected / Unlisted", count: byTab.REJECTED.length },
        { id: "APPEALS", label: "Appeals", count: byTab.APPEALS.length },
        { id: "WITHDRAWN", label: "Withdrawn (Read-Only)", count: byTab.WITHDRAWN.length },
        { id: "EXPERTS", label: "Third-Party Experts", count: (st.experts || []).length }
      ])}
      ${renderSearchBar("s26Search", "adminVerification", activeTab === "EXPERTS" ? "Search expert name, email, mobile, qualifications..." : "Search request #, product, seller...")}
      <div class="card table-wrap">
        ${activeTab === "EXPERTS" ? `
          <table><thead><tr><th>Expert &amp; Contact</th><th>Specialization</th><th>Qualifications &amp; Exp</th><th>Availability</th><th>Status</th><th class="col-actions">Actions</th></tr></thead>
            <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No experts found.</td></tr>` : pageInfo.slice.map((e) => {
              const catNames = (e.specializations || []).map((cid) => (getCategory(cid) || {}).category_name).filter(Boolean).join(", ");
              const menuHtml = renderActionMenu(
                `<button type="button" class="btn btn-icon btn-outline btn-sm" onclick="openExpertFormModal(${e.expert_id})" title="Edit expert" aria-label="Edit expert">${icon("edit", 13)}</button>`,
                [
                  { label: e.availability === "AVAILABLE" ? "Set Unavailable" : "Set Available", icon: "info", onclick: `toggleExpertAvailability(${e.expert_id})` },
                  e.status !== "ACTIVE"
                    ? { label: "Activate Expert", icon: "check", onclick: `setExpertStatus(${e.expert_id}, 'ACTIVE')` }
                    : { label: "Deactivate Expert", icon: "x", danger: true, onclick: `confirmAction('setExpertStatus', [${e.expert_id}, 'INACTIVE'], { title: 'Deactivate Expert', message: 'Deactivate ${esc(e.name)} so sellers cannot select them?', confirmLabel: 'Deactivate' })` }
                ]
              );
              return `<tr><td><strong>${esc(e.name)}</strong><div class="muted-xs">${esc(e.email)} · ${esc(e.mobile_no)}</div></td><td><strong>${esc(catNames || "General")}</strong></td><td><div>${esc(e.qualifications)}</div><div class="muted-xs">${Number(e.experience_years || 0)} yrs experience · ${Number(e.completed_verifications || 0)} completed</div></td><td>${statusPill(e.availability)}</td><td>${statusPill(e.status)}</td><td class="col-actions">${menuHtml}</td></tr>`;
            }).join("")}</tbody>
          </table>
        ` : `
          <table><thead><tr><th>Req #</th><th>Product &amp; Seller</th><th>Verification Progress</th><th>Status</th><th class="col-actions">Action</th></tr></thead>
            <tbody>${pageInfo.total === 0 ? `<tr><td colspan="5" class="muted-xs">No requests in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map((r) => {
              const p = getProduct(r.product_id); const s = getUser(r.seller_id); const ds = getRequestDisplayStatus(r);
              const sellerDocsCount = (r.documents_list || []).length;
              const expDone = !!r.expert_report;
              return `<tr><td><strong>#${r.request_id}</strong></td><td><strong>${esc(p ? p.title : "")}</strong><div class="muted-xs">Seller: ${esc(s ? `${s.legal_first_name} ${s.legal_last_name}` : "")}</div></td><td><span class="pill pill-blue">${sellerDocsCount} Seller Docs</span> ${expDone ? statusPill(r.expert_report.decision || "APPROVED") : r.expert_info ? `<span class="pill pill-amber">Link Sent</span>` : `<span class="pill pill-gray">Admin Queue</span>`}</td><td><span class="pill ${ds.pill}">${esc(ds.label)}</span></td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-verify-detail', { requestId: ${r.request_id} })">Open Workspace →</button></td></tr>`;
            }).join("")}</tbody>
          </table>
        `}
        ${renderPagination("adminVerification", pageInfo)}
      </div>
    `;
  }

  global.setExpertStatus = function (expertId, nextStatus) {
    const e = VB.getExpert(expertId);
    if (!e) return;
    e.status = nextStatus;
    addAudit("Admin", `EXPERT_${nextStatus}`, `${e.name} (#${e.expert_id})`);
    persist();
    toast(`Expert ${e.name} ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`, nextStatus === "ACTIVE" ? "success" : "warn");
    VB.renderAll();
  };

  global.toggleExpertAvailability = function (expertId) {
    const e = VB.getExpert(expertId);
    if (!e) return;
    e.availability = e.availability === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    addAudit("Admin", `EXPERT_${e.availability}`, `${e.name} (#${e.expert_id})`);
    persist();
    toast(`${e.name} availability set to ${e.availability}.`, "info");
    VB.renderAll();
  };

  global.openExpertFormModal = function (expertId) {
    const st = getState();
    const e = expertId ? VB.getExpert(expertId) : null;
    openModal(e ? `Edit Expert — ${e.name}` : "Add Third-Party Expert", `
      <div class="form-grid">
        <div class="field"><label>Full Name</label><input id="exName" value="${esc(e ? e.name : "")}" placeholder="Vikrant Deshmukh" /></div>
        <div class="field"><label>Email</label><input id="exEmail" type="email" value="${esc(e ? e.email : "")}" placeholder="expert@lab.demo" /></div>
        <div class="field"><label>Mobile Number</label><input id="exPhone" value="${esc(e ? e.mobile_no : "")}" placeholder="+91 98200 11122" /></div>
        <div class="field"><label>Experience (Years)</label><input type="number" id="exExpYrs" value="${e ? Number(e.experience_years || 0) : 8}" /></div>
        <div class="field"><label>Availability</label><select id="exAvail"><option value="AVAILABLE" ${!e || e.availability === "AVAILABLE" ? "selected" : ""}>AVAILABLE</option><option value="UNAVAILABLE" ${e && e.availability === "UNAVAILABLE" ? "selected" : ""}>UNAVAILABLE</option></select></div>
        <div class="field"><label>Account Status</label><select id="exStatusSel"><option value="ACTIVE" ${!e || e.status === "ACTIVE" ? "selected" : ""}>ACTIVE</option><option value="INACTIVE" ${e && e.status === "INACTIVE" ? "selected" : ""}>INACTIVE</option></select></div>
      </div>
      <div class="field" style="margin-top:8px"><label>Qualifications</label><input id="exQual" value="${esc(e ? e.qualifications : "Certified Collectible Appraiser")}" /></div>
      <div style="margin-top:10px"><strong style="font-size:12px">Category Specializations:</strong>
        <div class="btn-row" style="margin-top:6px">${st.categories.map((c) => `<label style="font-size:12px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" class="exCatChk" value="${c.category_id}" ${e && e.specializations.includes(c.category_id) ? "checked" : (!e && c.category_id === 1 ? "checked" : "")} />${esc(c.category_name)}</label>`).join("")}</div>
      </div>
    `, `<button type="button" class="btn btn-primary btn-sm" onclick="withSubmitLock(this, 'save_exp', () => saveExpertRecord(${expertId || "null"}))">Save Expert</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Cancel</button>`);
  };

  global.saveExpertRecord = function (expertId) {
    const st = getState();
    st.experts = st.experts || [];
    const name = ((document.getElementById("exName") || {}).value || "").trim();
    const email = ((document.getElementById("exEmail") || {}).value || "").trim();
    const mobile_no = ((document.getElementById("exPhone") || {}).value || "").trim();
    if (!name || !email || !mobile_no) { toast("Expert name, email, and mobile number are required.", "warn"); return; }
    const specs = Array.from(document.querySelectorAll(".exCatChk:checked")).map((el) => Number(el.value));
    const payload = {
      name,
      email,
      mobile_no,
      qualifications: ((document.getElementById("exQual") || {}).value || "Specialist").trim(),
      experience_years: Number((document.getElementById("exExpYrs") || {}).value || 5),
      availability: (document.getElementById("exAvail") || {}).value || "AVAILABLE",
      status: (document.getElementById("exStatusSel") || {}).value || "ACTIVE",
      specializations: specs.length ? specs : [1]
    };
    if (expertId) {
      const existing = VB.getExpert(expertId);
      if (existing) Object.assign(existing, payload);
      addAudit("Admin", "UPDATE_EXPERT", `${name} (#${expertId})`);
    } else {
      const newId = Store.nextId(st.experts, "expert_id");
      st.experts.unshift({ expert_id: newId, ...payload, completed_verifications: 0 });
      addAudit("Admin", "ADD_EXPERT", `${name} (#${newId})`);
    }
    persist(); closeModal(); toast(`Saved expert ${name}.`, "success"); VB.renderAll();
  };

  function renderAdminVerifyDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const r = st.product_requests.find((x) => x.request_id === Number(st.selectedRequestId));
    if (!r) return `<div class="empty-state">Verification request not found.</div>`;
    const p = getProduct(r.product_id);
    const cat = p ? getCategory(p.category_id) : null;
    const s = getUser(r.seller_id);
    const ds = getRequestDisplayStatus(r);
    const locked = r.status === "WITHDRAWN";
    const sellerPhotos = (p && p.photos && p.photos.length) ? p.photos : String((r.documents_detail && r.documents_detail.product_photos) || "").split(",").map((x) => x.trim()).filter(Boolean);
    const sellerVideos = (p && p.videos && p.videos.length) ? p.videos : String((r.documents_detail && r.documents_detail.video_proof) || "").split(",").map((x) => x.trim()).filter(Boolean);
    const expReport = r.expert_report;
    const expDone = !!expReport;
    const serialMatches = expDone && p && String(p.serial_number || "").trim().toLowerCase() === String(expReport.verified_serial || "").trim().toLowerCase();
    const activeLink = (st.verification_links || []).find((l) => l.request_id === r.request_id && !l.used && !l.revoked);

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Product Verification", screen: "admin-verification" }, { label: `Request #${r.request_id}` }], "admin-verification")}
      <div class="page-head">
        <div>
          <h1 class="page-title">Verification Workspace · #${r.request_id}</h1>
          <p class="page-sub">${esc(p ? p.title : "")} · Seller: ${esc(s ? `${s.legal_first_name} ${s.legal_last_name}` : "")}</p>
        </div>
        <span class="pill ${ds.pill}">${esc(ds.label)}</span>
      </div>
      ${renderRuleBanner(getRequestStatusRule(r))}

      <div class="pipeline-strip">
        <div class="pipeline-step done">1. Seller Submitted Docs</div>
        <div class="pipeline-step ${r.expert_info || r.verification_stage === "PENDING_THIRD_PARTY_VERIFICATION" ? "done" : "active"}">2. Third-Party Requested / Selected</div>
        <div class="pipeline-step ${expDone ? "done" : r.expert_info ? "active" : ""}">3. Expert Decision &amp; Report</div>
        <div class="pipeline-step ${r.status === "APPROVED" ? "done" : r.status === "AWAITING_SELLER_ACCEPTANCE" ? "active" : ""}">4. Seller Acceptance → Approved</div>
      </div>

      <div class="grid-2" style="align-items:start">
        <!-- LEFT CARD: ADDED BY SELLER -->
        <div class="source-panel source-panel-seller">
          <div class="source-panel-head">
            <div><span class="source-badge-seller">Added by Seller</span><h3 style="margin-top:6px">Seller Product Submission</h3></div>
            <span class="muted-xs">${r.submitted_at ? `Submitted ${Store.formatDateTime(r.submitted_at)}` : "Draft"}</span>
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-label">Seller</span><span class="kv-val">${esc(s ? `${s.legal_first_name} ${s.legal_last_name}` : "—")}</span></div>
            <div class="kv-item"><span class="kv-label">Title &amp; Brand</span><span class="kv-val">${esc(p ? p.title : "—")} (${esc(p ? p.brand : "—")})</span></div>
            <div class="kv-item"><span class="kv-label">Category &amp; Condition</span><span class="kv-val">${esc(cat ? cat.category_name : "—")} · ${esc(p ? p.condition : "—")} ${cat ? (cat.third_party_required ? `<span class="pill pill-amber">3rd-Party Required</span>` : `<span class="pill pill-gray">3rd-Party Optional</span>`) : ""}</span></div>
            <div class="kv-item"><span class="kv-label">Seller Declared Serial</span><span class="kv-val"><code>${esc(p ? p.serial_number : "—")}</code></span></div>
            <div class="kv-item"><span class="kv-label">Seller Expected Price</span><span class="kv-val"><strong>${Store.formatINR(r.expected_price || 0)}</strong></span></div>
            <div class="kv-item"><span class="kv-label">Proposed Auction Config</span><span class="kv-val">${esc(r.auction_configuration.auction_type)} · Base ${Store.formatINR(r.auction_configuration.base_price)} / Res ${Store.formatINR(r.auction_configuration.reserve_price)}</span></div>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Seller Description &amp; Provenance Notes</div>
            <p class="muted-xs">${esc(p ? p.description : "No description provided.")}</p>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Media Added by Seller (${sellerPhotos.length} Photos · ${sellerVideos.length} Videos)</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${sellerPhotos.map((ph, idx) => `<div class="doc-row"><span>Photo ${idx + 1}: <strong>${esc(ph)}</strong></span><button type="button" class="btn btn-sm" onclick="openImagePopup('Seller Photo: ${esc(ph)}', '', ${p ? p.category_id : 1})">Preview</button></div>`).join("") || `<div class="muted-xs">No seller photos attached.</div>`}
              ${sellerVideos.map((vd) => `<div class="doc-row"><span>Video: <strong>${esc(vd)}</strong></span><span class="pill pill-blue">Seller Media</span></div>`).join("")}
            </div>
          </div>
          <div class="source-subsection">
            <div class="source-subsection-title">Supporting Documents Added by Seller (${(r.documents_list || []).length})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${(r.documents_list || []).map((doc) => `<div class="doc-row"><span><strong>${esc(doc.doc_type)}</strong> · ${esc(doc.file_name)}</span><span class="pill pill-blue">${esc(doc.size_label || "Seller Doc")}</span></div>`).join("") || `<div class="muted-xs">No seller documents uploaded.</div>`}
            </div>
          </div>
        </div>

        <!-- RIGHT CARD: THIRD-PARTY EXPERT VERIFICATION -->
        <div class="source-panel source-panel-expert">
          <div class="source-panel-head">
            <div><span class="source-badge-expert">Third-Party Expert Submission</span><h3 style="margin-top:6px">Expert Review, Decision &amp; Valuation</h3></div>
            ${expDone ? statusPill(expReport.decision || "APPROVED") : `<span class="pill pill-amber">Pending</span>`}
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-label">Assigned Expert</span><span class="kv-val">${r.expert_info ? `${esc(r.expert_info.name)} (${r.expert_info.experience_years || 0} yrs)` : "Pending Seller selection"}</span></div>
            <div class="kv-item"><span class="kv-label">Registered Email</span><span class="kv-val">${r.expert_info ? esc(r.expert_info.email || "—") : "—"}</span></div>
          </div>
          ${expDone ? `
            <div class="source-subsection">
              <div class="source-subsection-title">Expert Report (${Store.formatDateTime(expReport.submitted_at)})</div>
              <div class="kv-list">
                <div class="kv-item"><span class="kv-label">Expert Decision</span><span class="kv-val">${statusPill(expReport.decision || "APPROVED")}</span></div>
                <div class="kv-item"><span class="kv-label">Condition Grade</span><span class="kv-val"><strong>${esc(expReport.condition_grade)}</strong></span></div>
                <div class="kv-item"><span class="kv-label">Verified Serial</span><span class="kv-val"><code>${esc(expReport.verified_serial)}</code> <span class="pill ${serialMatches ? "pill-green" : "pill-amber"}">${serialMatches ? "Matches Seller" : "Differs"}</span></span></div>
                <div class="kv-item"><span class="kv-label">Estimated Market Value</span><span class="kv-val">${expReport.estimated_min_price ? `<strong style="color:#065f46">${Store.formatINR(expReport.estimated_min_price)} – ${Store.formatINR(expReport.estimated_max_price)}</strong>` : "Rejected / N/A"}</span></div>
              </div>
              <div class="notice ${expReport.decision === "REJECTED" ? "notice-red" : "notice-green"}" style="margin-top:8px"><span><strong>Expert Remarks:</strong> ${esc(expReport.remarks || expReport.authenticity_summary)}</span></div>
            </div>
          ` : `<div class="source-subsection"><div class="notice notice-slate"><span>Awaiting expert decision and verification report via secure email link.</span></div></div>`}
          <div class="source-subsection">
            <div class="source-subsection-title">Expert Photos (${(r.third_party_photos || []).length}) &amp; Reports (${(r.third_party_certificates || []).length})</div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${(r.third_party_photos || []).map((ph, idx) => `<div class="doc-row"><span>Photo ${idx + 1}: <strong>${esc(ph.label || "Inspection Photo")}</strong></span><button type="button" class="btn btn-sm" onclick="openImagePopup('Expert Photo: ${esc(ph.label || "Inspection")}', '', ${p ? p.category_id : 1})">Preview</button></div>`).join("")}
              ${(r.third_party_certificates || []).map((c) => `<div class="doc-row"><span><strong>${esc(c.title)}</strong></span><a href="${esc(c.url)}" target="_blank" class="pill pill-green">${esc(c.url)}</a></div>`).join("") || (!((r.third_party_photos || []).length) ? `<div class="muted-xs">No expert reports or photos submitted yet.</div>` : "")}
            </div>
          </div>
          ${!locked ? `
            <div class="source-subsection">
              <div class="notice notice-slate">
                <span>${activeLink ? `Email Dispatch Audit (${esc((r.expert_info && r.expert_info.email) || "")}): Code <code>${esc(activeLink.otp_code)}</code> · Hidden from Seller` : "No active unsubmitted expert link."}</span>
                <div class="btn-row">
                  ${activeLink ? `<button type="button" class="btn btn-sm btn-primary" onclick="openExpertLinkAsRecipient('${esc(activeLink.token)}')">Simulate Expert Email Link →</button>` : ""}
                  ${r.expert_info && !expDone ? `<button type="button" class="btn btn-sm" onclick="adminIssueNewExpertLink(${r.request_id})">Re-issue Link to Expert Email</button>` : ""}
                </div>
              </div>
            </div>
          ` : ""}
        </div>
      </div>

      <!-- BOTTOM CONSOLE: ADMIN OVERSIGHT, CORRECTION & UNLIST AUTHORITY -->
      <div class="source-panel source-panel-admin">
        <div class="source-panel-head">
          <div><span class="source-badge-admin">Admin Review &amp; Oversight</span><h3 style="margin-top:6px">Document Verification &amp; Product Oversight</h3></div>
          ${!locked && !["APPROVED", "UNLISTED"].includes(r.status) ? `<button type="button" class="btn btn-sm" onclick="setAdminStage(${r.request_id}, 'DOCUMENT_REVIEW')">Mark Under Admin Review</button>` : ""}
        </div>
        ${locked ? `<div class="notice notice-red"><span>Seller withdrew this request. All Admin edit &amp; approval controls are permanently disabled.</span></div>` : r.status === "APPROVED" || (p && p.verification_status === "APPROVED") ? `
          <div class="notice notice-green" style="margin-bottom:12px"><span><strong>Approved Product:</strong> Automatically approved when seller accepted expert valuation. Admin retains compliance authority to unlist with mandatory remarks.</span></div>
          <div class="field"><label>Unlist Remarks (Mandatory for fraud, incorrect verification, or policy violation)</label><textarea id="unlistRemarkReq_${r.request_id}" placeholder="Explain policy violation or verification discrepancy..."></textarea></div>
          <div class="btn-row" style="margin-top:10px">
            <button type="button" class="btn btn-danger" onclick="confirmAction('adminUnlistProduct', [${p.product_id}, ${r.request_id}], { title: 'Unlist Approved Product', message: 'Unlist ${esc(p ? p.title : "")} and notify Seller with entered remarks?', confirmLabel: 'Unlist Product' })">Unlist Approved Product &amp; Notify Seller</button>
          </div>
        ` : r.status === "UNLISTED" ? `
          <div class="notice notice-red"><span><strong>Product Unlisted by Admin:</strong> ${esc(r.unlist_remarks || (p && p.unlist_remarks) || r.admin_remarks)}</span></div>
        ` : `
          <div class="field"><label>Admin Remarks (Required for Correction / Rejection)</label><textarea id="verifyRemark_${r.request_id}">${esc(r.admin_remarks)}</textarea></div>
          <div style="margin-top:10px">
            <strong style="font-size:12px">Select Fields for Seller Correction (if requesting correction):</strong>
            <div class="btn-row" style="margin-top:6px">${CORRECTION_FIELD_DEFS.map((f) => `<label style="font-size:12px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" class="corrChk_${r.request_id}" value="${f.key}" ${(r.correction_fields || []).includes(f.key) ? "checked" : ""} />${esc(f.label)}</label>`).join("")}</div>
          </div>
          <div class="btn-row" style="margin-top:14px">
            <button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'tp_req_${r.request_id}', () => adminRequireThirdParty(${r.request_id}))">Request Third-Party Verification (Seller Picks Expert)</button>
            <button type="button" class="btn btn-secondary" onclick="adminRequestCorrection(${r.request_id})">Request Seller Correction</button>
            <button type="button" class="btn btn-danger" onclick="confirmAction('adminRejectProduct', [${r.request_id}], { title: 'Reject Request #${r.request_id}', message: 'Reject this request with entered Admin remarks?', confirmLabel: 'Reject Request' })">Reject</button>
          </div>
        `}
        <details style="margin-top:14px" open>
          <summary>Complete Verification &amp; Audit History</summary>
          <div style="margin-top:10px">${renderTimeline((r.submission_history || []).map((h) => ({ title: h.action, time: Store.formatDateTime(h.at), desc: h.remarks })))}</div>
        </details>
      </div>
    `;
  }

  global.adminRequireThirdParty = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    r.verification_type = "THIRD_PARTY";
    r.verification_stage = "PENDING_THIRD_PARTY_VERIFICATION";
    r.status = "PENDING";
    r.admin_remarks = "Third-party verification requested by Admin. Select an active available expert matching your product category.";
    r.submission_history.push({ version: r.submission_history.length + 1, action: "PENDING_THIRD_PARTY_VERIFICATION", at: new Date().toISOString(), remarks: "Admin requested third-party verification; awaiting Seller expert selection" });
    addNotification(r.seller_id, `Third-Party Verification Required — Req #${reqId}`, "Admin requested expert verification. Select an available category expert.", "EXPERT_SELECTION_REQUIRED", "request-detail", reqId);
    addAudit("Admin", "REQUIRE_THIRD_PARTY", `Req #${reqId}`);
    persist(); toast(`Req #${reqId} set to Pending Expert Selection.`, "info"); VB.renderAll();
  };

  global.adminIssueNewExpertLink = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    const expId = (r.expert_info && r.expert_info.expert_id);
    if (!expId) { toast("No expert assigned yet.", "warn"); return; }
    const exp = VB.getExpert(expId);
    const link = VB.generateExpertTokenLink({ requestId: reqId, expertId: expId, purpose: "REVERIFICATION" });
    r.verification_stage = "AWAITING_EXPERT_VERIFICATION";
    r.status = "PENDING";
    r.submission_history.push({ version: r.submission_history.length + 1, action: "NEW_EXPERT_LINK_EMAILED", at: new Date().toISOString(), remarks: `Fresh secure link emailed directly to ${exp ? exp.email : "expert"}` });
    addAudit("Admin", "REISSUE_EXPERT_EMAIL_LINK", `Req #${reqId} -> ${exp ? exp.email : expId}`);
    persist(); toast(`Fresh verification link emailed directly to ${exp ? exp.email : "expert"}.`, "info"); VB.renderAll();
  };

  global.adminUnlistProduct = function (productId, reqId) {
    const st = getState();
    const p = getProduct(productId);
    if (!p) return;
    const remarkEl = document.getElementById(`unlistRemarkReq_${reqId}`) || document.getElementById(`unlistModalRemark_${productId}`);
    const remarks = ((remarkEl && remarkEl.value) || "").trim();
    if (!remarks) { toast("Mandatory remarks are required to unlist an approved product.", "warn"); return; }
    const nowIso = new Date().toISOString();
    p.listed = false;
    p.verification_status = "UNLISTED";
    p.unlist_remarks = remarks;
    p.unlist_history = p.unlist_history || [];
    p.unlist_history.push({ at: nowIso, by: "Meera Iyer (Admin)", remarks });
    st.product_requests.filter((x) => x.product_id === p.product_id && x.status !== "WITHDRAWN").forEach((req) => {
      req.status = "UNLISTED";
      req.verification_stage = "UNLISTED";
      req.unlist_remarks = remarks;
      req.admin_remarks = remarks;
      req.submission_history = req.submission_history || [];
      req.submission_history.push({ version: req.submission_history.length + 1, action: "ADMIN_UNLISTED", at: nowIso, remarks });
    });
    addNotification(p.seller_id, `Product Unlisted by Admin — ${p.title}`, `Reason: ${remarks}`, "PRODUCT_UNLISTED", "product-requests", p.product_id);
    addAudit("Admin", "UNLIST_APPROVED_PRODUCT", `Product #${p.product_id}: ${remarks}`);
    persist();
    closeModal();
    toast(`Product #${p.product_id} unlisted and Seller notified.`, "warn");
    VB.renderAll();
  };

  global.openUnlistProductModal = function (productId) {
    const p = getProduct(productId);
    if (!p) return;
    openModal(`Unlist Approved Product — ${p.title}`, `
      <div class="notice notice-amber" style="margin-bottom:10px"><span>Identify fraud, incorrect verification, or policy violations. Mandatory remarks will be sent to the Seller.</span></div>
      <div class="field"><label>Mandatory Unlist Remarks</label><textarea id="unlistModalRemark_${productId}" placeholder="Specify reason for unlisting..."></textarea></div>
    `, `<button type="button" class="btn btn-danger btn-sm" onclick="adminUnlistProduct(${productId}, null)">Unlist Product &amp; Notify Seller</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Cancel</button>`);
  };

  global.setAdminStage = function (reqId, stage) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    r.verification_stage = stage;
    r.status = "PENDING";
    r.submission_history.push({ version: r.submission_history.length + 1, action: stage, at: new Date().toISOString(), remarks: `Stage updated to ${stage}` });
    persist(); toast(`Updated stage to ${stage}.`, "info"); VB.renderAll();
  };

  global.adminRequestCorrection = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    const remark = ((document.getElementById(`verifyRemark_${reqId}`) || {}).value || "").trim();
    if (!remark) { toast("Admin remarks are required for correction.", "warn"); return; }
    const checked = Array.from(document.querySelectorAll(`.corrChk_${reqId}:checked`)).map((el) => el.value);
    r.correction_fields = checked.length ? checked : ["ownership_invoice"];
    r.status = "CORRECTION_REQUIRED"; r.verification_stage = "CORRECTION_REQUIRED"; r.admin_remarks = remark;
    r.submission_history.push({ version: r.submission_history.length + 1, action: "CORRECTION_REQUIRED", at: new Date().toISOString(), remarks: `${remark} (${r.correction_fields.join(", ")})` });
    addNotification(r.seller_id, `Correction Required — Request #${reqId}`, remark, "PRODUCT_CORRECTION", "request-detail", reqId);
    persist(); toast(`Correction requested on ${r.correction_fields.join(", ")}.`, "warn"); VB.renderAll();
  };

  global.adminRejectProduct = function (reqId) {
    const st = getState(); const r = st.product_requests.find((x) => x.request_id === reqId); if (!r || r.status === "WITHDRAWN") return;
    const remark = ((document.getElementById(`verifyRemark_${reqId}`) || {}).value || "").trim();
    if (!remark) { toast("Admin remarks are required for rejection.", "warn"); return; }
    r.status = "REJECTED"; r.verification_stage = "REJECTED"; r.admin_remarks = remark; r.reviewed_at = new Date().toISOString();
    const p = getProduct(r.product_id); if (p) { p.verification_status = "REJECTED"; p.listed = false; }
    r.submission_history.push({ version: r.submission_history.length + 1, action: "REJECTED", at: new Date().toISOString(), remarks: remark });
    addNotification(r.seller_id, `Request #${reqId} Rejected`, remark, "PRODUCT_REJECTED", "request-detail", reqId);
    persist(); toast(`Request #${reqId} rejected.`, "error"); VB.renderAll();
  };

  // ==========================================================
  // 4. PRODUCT CATALOG, AUCTION MANAGEMENT, ORDERS, DISPUTES
  // ==========================================================
  function renderAdminCatalog() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const eligible = st.products.filter((p) => ["APPROVED", "UNLISTED"].includes(p.verification_status) && matchesQuery(uiFilters.s27Search, p.product_id, p.title, p.brand));
    return `
      <div class="page-head"><div><h1 class="page-title">Product Catalog</h1><p class="page-sub">Approved products eligible for storefront listing. Admin may unlist approved products with mandatory remarks.</p></div></div>
      ${renderSearchBar("s27Search", "adminCatalog", "Search approved products...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Product #</th><th>Item &amp; Serial</th><th>Attempts / Remarks</th><th>Verification</th><th>Storefront</th><th class="col-actions">Actions</th></tr></thead>
          <tbody>${eligible.map((p) => {
            const cat = getCategory(p.category_id);
            const cd = VB.getProductCooldown(p.product_id);
            const attempts = VB.getProductReauctionCount(p.product_id);
            const primaryCatBtn = attempts >= Number(VB.getPlatformRule("max_reauction_attempts", 3)) && !p.reauction_admin_cleared
              ? `<button type="button" class="btn btn-sm btn-primary" onclick="adminClearReauctionLimit(${p.product_id})">Clear Limit</button>`
              : (p.verification_status === "APPROVED" ? `<button type="button" class="btn btn-sm btn-danger" onclick="openUnlistProductModal(${p.product_id})">Unlist Product</button>` : `<span class="muted-xs">Unlisted</span>`);
            const catExtras = (attempts >= Number(VB.getPlatformRule("max_reauction_attempts", 3)) && !p.reauction_admin_cleared && p.verification_status === "APPROVED")
              ? [{ label: "Unlist Product", icon: "x", danger: true, onclick: `openUnlistProductModal(${p.product_id})` }]
              : [];
            return `<tr><td>#${p.product_id}</td><td><strong>${esc(p.title)}</strong><div class="muted-xs">${esc(cat ? cat.category_name : "—")} · ${esc(p.serial_number)}</div></td><td class="muted-xs">Reauctions: ${attempts}${cd.active ? ` · Cooldown ${cd.remainingText}` : ""}${p.unlist_remarks ? `<div style="color:var(--red)">${esc(p.unlist_remarks)}</div>` : ""}</td><td>${statusPill(p.verification_status)}</td><td>${statusPill(p.listed ? "LISTED" : "UNLISTED")}</td><td class="col-actions">${renderActionMenu(primaryCatBtn, catExtras)}</td></tr>`;
          }).join("")}</tbody>
        </table>
      </div>
    `;
  }
  global.adminClearReauctionLimit = function (pid) { const p = getProduct(pid); if (!p) return; p.reauction_admin_cleared = true; p.cooldown_until = null; addAudit("Admin", "CLEAR_REAUCTION_LIMIT", `Product #${pid}`); persist(); toast(`Cleared reauction review lock & cooldown for #${pid}.`, "success"); VB.renderAll(); };

  function renderAdminAuctions() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const byTab = {
      SCHEDULED: st.auctions.filter((a) => a.status === "UPCOMING" || a.status === "DRAFT"),
      LIVE: st.auctions.filter((a) => a.status === "LIVE"),
      COMPLETED: st.auctions.filter((a) => a.status === "COMPLETED"),
      CANCELLED: st.auctions.filter((a) => a.status === "CANCELLED"),
      FLAGGED: st.auctions.filter((a) => a.suspicious_flag || st.bids.some((b) => b.auction_id === a.auction_id && b.is_anonymous_flag && b.bid_status === "VALID"))
    };
    const activeTab = getTab("adminAuctions", "LIVE");
    const list = (byTab[activeTab] || []).filter((a) => {
      const p = getProduct(a.product_id);
      return matchesQuery(uiFilters.s28Search, a.auction_id, p && p.title, a.auction_type, a.status);
    });
    const pageInfo = paginate(list, "adminAuctions", 6);

    return `
      <div class="page-head"><div><h1 class="page-title">Auction Management</h1><p class="page-sub">Inspect live rooms without registering, flag irregular activity, and review completed outcomes.</p></div></div>
      ${renderTabs("adminAuctions", "adminAuctions", [
        { id: "SCHEDULED", label: "Scheduled", count: byTab.SCHEDULED.length },
        { id: "LIVE", label: "Live", count: byTab.LIVE.length },
        { id: "COMPLETED", label: "Completed", count: byTab.COMPLETED.length },
        { id: "CANCELLED", label: "Cancelled", count: byTab.CANCELLED.length },
        { id: "FLAGGED", label: "Flagged", count: byTab.FLAGGED.length }
      ])}
      ${renderSearchBar("s28Search", "adminAuctions", "Search lot #, title, format...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Lot #</th><th>Title</th><th>Status</th><th>Current / Final</th><th>Bids</th><th class="col-actions">Actions</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No auctions in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map((a) => {
            const p = getProduct(a.product_id);
            const hasFlag = st.bids.some((b) => b.auction_id === a.auction_id && b.is_anonymous_flag && b.bid_status === "VALID");
            const aucMenu = renderActionMenu(
              `<button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-auction-detail', { auctionId: ${a.auction_id} })">Details →</button>`,
              [
                { label: "Inspect Live Room", icon: "eye", onclick: `navigate('live-auction', { auctionId: ${a.auction_id} })` },
                ["UPCOMING", "LIVE"].includes(a.status) ? { label: "Emergency Cancel Lot", icon: "x", danger: true, onclick: `adminEmergencyCancelAuction(${a.auction_id})` } : null
              ]
            );
            return `<tr><td><strong>#${a.auction_id}</strong></td><td>${esc(p ? p.title : "")}${hasFlag ? ` <span class="pill pill-red">Flagged Bid</span>` : ""}</td><td>${statusPill(a.status)}</td><td class="num-cell">${Store.formatINR(a.current_price)}</td><td class="num-cell">${getAuctionBids(a.auction_id).length}</td><td class="col-actions">${aucMenu}</td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("adminAuctions", pageInfo)}
      </div>
    `;
  }

  function renderAdminAuctionDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const a = getAuction(st.selectedAuctionId);
    if (!a) return `<div class="empty-state">Auction not found.</div>`;
    const p = getProduct(a.product_id);
    const seller = getUser(a.seller_id);
    const res = getResultForAuction(a.auction_id);
    const ord = st.orders.find((o) => o.auction_id === a.auction_id);
    const bids = st.bids.filter((b) => b.auction_id === a.auction_id);

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Auction Management", screen: "admin-auctions" }, { label: `Lot #${a.auction_id}` }], "admin-auctions")}
      <div class="page-head"><div><h1 class="page-title">Admin Auction Detail · Lot #${a.auction_id}</h1><p class="page-sub">${esc(p ? p.title : "")} · Seller: ${esc(seller ? `${seller.legal_first_name} ${seller.legal_last_name}` : "")}</p></div>${statusPill(a.status)}</div>

      <div class="grid-2">
        <div class="card">
          <h3>Auction Summary &amp; Linked Records</h3>
          <div class="kv-list" style="margin:10px 0">
            <div class="kv-item"><span class="kv-label">Current / Winning</span><span class="kv-val">${Store.formatINR(res ? res.final_payable_price : a.current_price)}</span></div>
            <div class="kv-item"><span class="kv-label">Outcome / Payment</span><span class="kv-val">${res ? `${res.result_status} · ${res.payment_status}` : "In Progress"}</span></div>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-primary btn-sm" onclick="navigate('live-auction', { auctionId: ${a.auction_id} })">Inspect Live Room &amp; Cancel Flagged Bids</button>
            ${a.status === "LIVE" ? `<button type="button" class="btn btn-sm" onclick="finalizeAuctionNow(${a.auction_id})">Close &amp; Declare Result</button>` : ""}
            ${["UPCOMING", "LIVE"].includes(a.status) ? `<button type="button" class="btn btn-sm btn-danger" onclick="adminEmergencyCancelAuction(${a.auction_id})">Admin Emergency Cancel &amp; Refund</button>` : ""}
            ${ord ? `<button type="button" class="btn btn-sm" onclick="navigate('admin-order-detail', { orderId: ${ord.order_id} })">Open Linked Order #${ord.order_id} →</button>` : ""}
          </div>
          ${a.cancellation_reason ? `<div class="notice notice-red" style="margin-top:10px"><span><strong>Cancelled:</strong> ${esc(a.cancellation_reason)}</span></div>` : ""}
        </div>
        <div class="card">
          <h3>Bids (${bids.length})</h3>
          ${bids.length === 0 ? `<div class="muted-xs">No bids.</div>` : `<table><thead><tr><th>Bidder</th><th>Amount</th><th>Status</th></tr></thead><tbody>${bids.map((b) => `<tr><td>${esc(b.bidder_name)}${b.is_anonymous_flag ? ` <span class="pill pill-red">Flagged</span>` : ""}</td><td>${Store.formatINR(b.bid_amount)}</td><td>${statusPill(b.bid_status)}</td></tr>`).join("")}</tbody></table>`}
        </div>
      </div>
    `;
  }
  global.finalizeAuctionNow = function (id) { const a = getAuction(id); if (a) { finalizeAuction(a); toast(`Closed Lot #${id}.`, "success"); VB.renderAll(); } };

  global.adminEmergencyCancelAuction = function (id) {
    const a = getAuction(id);
    if (!a) return;
    openModal(`Admin Emergency Cancel · Lot #${id}`, `
      <div class="notice notice-red" style="margin-bottom:10px"><span>Cancelling a scheduled/live auction immediately stops bidding, refunds all participants' deposits &amp; entry fees, and writes an audit log entry.</span></div>
      <div class="field"><label>Reason (Fraud / Technical Failure / Policy Violation)</label><textarea id="admCancReason_${id}" placeholder="Policy violation or irregular bidding detected..."></textarea></div>
    `, `<button type="button" class="btn btn-danger btn-sm" onclick="confirmAdminCancelAuction(${id})">Confirm Emergency Cancel</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Back</button>`);
  };

  global.confirmAdminCancelAuction = function (id) {
    const a = getAuction(id); if (!a) return;
    const reason = ((document.getElementById(`admCancReason_${id}`) || {}).value || "").trim();
    if (!reason) { toast("Admin cancellation reason is required.", "warn"); return; }
    VB.cancelAuctionWithRefunds({ auction: a, actorRole: "ADMIN", actorName: "Meera Iyer (Admin)", reason });
    closeModal(); persist(); toast(`Admin cancelled Lot #${id} & refunded all participants.`, "warn"); VB.renderAll();
  };

  function renderAdminOrders() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const list = st.orders.filter((o) => matchesQuery(uiFilters.s31Search, o.order_id, o.auction_id, o.order_status, o.settlement_status, o.tracking_number));
    const pageInfo = paginate(list, "adminOrders", 6);
    return `
      <div class="page-head"><div><h1 class="page-title">Orders &amp; Delivery</h1><p class="page-sub">Track buyer payment, seller insured dispatch, delivery confirmation, and connected disputes.</p></div></div>
      ${renderSearchBar("s31Search", "adminOrders", "Search order #, lot #, tracking, status...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Order #</th><th>Product</th><th>Order Status</th><th>Settlement</th><th>Amount</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.slice.map((o) => {
            const a = getAuction(o.auction_id); const p = a ? getProduct(a.product_id) : null;
            return `<tr><td><strong>#${o.order_id}</strong></td><td>${esc(p ? p.title : `Lot #${o.auction_id}`)}</td><td>${statusPill(o.order_status)}</td><td>${statusPill(o.settlement_status)}</td><td class="num-cell">${Store.formatINR(o.order_amount)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-order-detail', { orderId: ${o.order_id} })">Open Order →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("adminOrders", pageInfo)}
      </div>
    `;
  }

  function renderAdminOrderDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const o = st.orders.find((x) => x.order_id === Number(st.selectedOrderId));
    if (!o) return `<div class="empty-state">Order not found.</div>`;
    const buyer = getUser(o.buyer_id); const seller = getUser(o.seller_id);
    const disp = st.disputes.find((d) => d.order_id === o.order_id);
    const insp = VB.getInspectionStatus(o);
    const activeDisp = st.disputes.find((d) => d.order_id === o.order_id && !VB.isDisputeClosedStatus(d.status));

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Orders & Delivery", screen: "admin-orders" }, { label: `Order #${o.order_id}` }], "admin-orders")}
      <div class="page-head"><div><h1 class="page-title">Admin Order Detail · #${o.order_id}</h1><p class="page-sub">Buyer: ${esc(buyer ? buyer.legal_first_name : "")} · Seller: ${esc(seller ? seller.legal_first_name : "")}</p></div><div class="btn-row">${statusPill(o.order_status)}${statusPill(o.settlement_status)}</div></div>
      ${renderOrderProgress(o)}
      ${insp.holdEnabled && insp.inWindow ? `<div class="notice notice-amber" style="margin-bottom:10px"><span><strong>Inspection Period Active:</strong> ${insp.hoursRemaining}h remaining of ${insp.hours}h post-delivery inspection hold.</span></div>` : ""}
      <div class="card">
        <div class="kv-list">
          <div class="kv-item"><span class="kv-label">Shipping Destination</span><span class="kv-val">${esc(o.shipping_address)}</span></div>
          <div class="kv-item"><span class="kv-label">Courier &amp; Tracking</span><span class="kv-val">${esc(o.courier_name || "Pending")} ${esc(o.tracking_number || "")}</span></div>
          <div class="kv-item"><span class="kv-label">Net Seller Payout</span><span class="kv-val">${Store.formatINR(o.net_seller_payout)}</span></div>
          <div class="kv-item"><span class="kv-label">Linked Dispute</span><span class="kv-val">${disp ? `#${disp.dispute_id} (${disp.status})` : "None"}</span></div>
        </div>
        <div class="btn-row" style="margin-top:14px">
          ${disp ? `<button type="button" class="btn btn-sm btn-danger" onclick="navigate('admin-dispute-detail', { disputeId: ${disp.dispute_id} })">Open Dispute #${disp.dispute_id} →</button>` : ""}
          ${o.settlement_status !== "SETTLED" && o.settlement_status !== "REFUNDED_TO_BUYER" && !activeDisp ? `<button type="button" class="btn btn-sm btn-green" onclick="adminManualReleaseOrderSettlement(${o.order_id})">Release Seller Settlement</button>` : ""}
        </div>
      </div>
    `;
  }

  global.adminManualReleaseOrderSettlement = function (orderId) {
    const st = getState(); const o = st.orders.find((x) => x.order_id === orderId); if (!o) return;
    const activeDisp = st.disputes.find((d) => d.order_id === o.order_id && !VB.isDisputeClosedStatus(d.status));
    if (activeDisp) { toast(`Blocked by active Dispute #${activeDisp.dispute_id}. Resolve dispute first.`, "error"); return; }
    const insp = VB.getInspectionStatus(o);
    if (insp.holdEnabled && insp.inWindow) { toast(`Post-delivery inspection window active (${insp.hoursRemaining}h left).`, "warn"); return; }
    if (releaseOrderSettlement(o, false)) { toast(`Settlement released for Order #${orderId}.`, "success"); persist(); VB.renderAll(); }
  };

  function renderAdminDisputes() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const byTab = {
      ALL: st.disputes,
      OPEN: st.disputes.filter((d) => ["OPEN", "AWAITING_RESPONSE", "UNDER_REVIEW"].includes(d.status)),
      EVIDENCE: st.disputes.filter((d) => d.status === "EVIDENCE_REQUIRED"),
      RETURNS: st.disputes.filter((d) => d.status === "RETURN_REQUIRED"),
      PROCESSING: st.disputes.filter((d) => d.status === "RESOLUTION_PROCESSING"),
      APPEALED: st.disputes.filter((d) => d.status === "APPEALED"),
      RESOLVED: st.disputes.filter((d) => d.status === "RESOLVED"),
      REJECTED: st.disputes.filter((d) => d.status === "REJECTED"),
      WITHDRAWN: st.disputes.filter((d) => d.status === "WITHDRAWN")
    };
    const activeTab = getTab("adminDisputes", "ALL");
    const list = (byTab[activeTab] || st.disputes).filter((d) => matchesQuery(uiFilters.s32Search, d.dispute_id, d.order_id, d.auction_id, d.transaction_id, d.dispute_type, d.description, d.status));
    const pageInfo = paginate(list, "adminDisputes", 6);
    return `
      <div class="page-head"><div><h1 class="page-title">Dispute Resolution</h1><p class="page-sub">Investigate claims, review evidence/payments/delivery/verification reports, handle appeals &amp; execute resolutions.</p></div></div>
      ${renderTabs("adminDisputes", "adminDisputes", [
        { id: "ALL", label: "All", count: byTab.ALL.length },
        { id: "OPEN", label: "Open & Review", count: byTab.OPEN.length },
        { id: "EVIDENCE", label: "Evidence Required", count: byTab.EVIDENCE.length },
        { id: "RETURNS", label: "Returns", count: byTab.RETURNS.length },
        { id: "PROCESSING", label: "Awaiting Ack / Processing", count: byTab.PROCESSING.length },
        { id: "APPEALED", label: "Appealed", count: byTab.APPEALED.length },
        { id: "RESOLVED", label: "Resolved", count: byTab.RESOLVED.length },
        { id: "REJECTED", label: "Rejected", count: byTab.REJECTED.length },
        { id: "WITHDRAWN", label: "Withdrawn", count: byTab.WITHDRAWN.length }
      ])}
      ${renderSearchBar("s32Search", "adminDisputes", "Search dispute #, order #, lot #, reason...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Dispute #</th><th>Target</th><th>Claimant vs Respondent</th><th>Reason</th><th>Status</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No disputes match this filter.</td></tr>` : pageInfo.slice.map((d) => {
            const c = getUser(d.raised_by); const r = d.respondent_id ? getUser(d.respondent_id) : null;
            const refLabel = d.order_id ? `Order #${d.order_id}` : d.transaction_id ? `Txn #${d.transaction_id}` : `Lot #${d.auction_id}`;
            return `<tr><td><strong>#${d.dispute_id}</strong></td><td><strong>${refLabel}</strong><div class="muted-xs">${esc(d.entity_type || "ORDER")}</div></td><td>${esc(c ? c.legal_first_name : "")} vs ${esc(r ? r.legal_first_name : "Platform")}</td><td>${esc(d.dispute_type)}<div class="muted-xs">${esc(d.requested_resolution || "")}</div></td><td>${statusPill(d.status)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-dispute-detail', { disputeId: ${d.dispute_id} })">Investigate →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("adminDisputes", pageInfo)}
      </div>
    `;
  }

  function renderAdminDisputeDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const d = st.disputes.find((x) => x.dispute_id === Number(st.selectedDisputeId));
    if (!d) return `<div class="empty-state">Dispute not found.</div>`;
    const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    const a = d.auction_id ? getAuction(d.auction_id) : (o ? getAuction(o.auction_id) : null);
    const p = a ? getProduct(a.product_id) : null;
    const preq = a && a.approved_request_id ? st.product_requests.find((r) => r.request_id === a.approved_request_id) : st.product_requests.find((r) => p && r.product_id === p.product_id);
    const bids = a ? st.bids.filter((b) => b.auction_id === a.auction_id) : [];
    const relTxns = st.transactions.filter((t) => (d.order_id && t.order_id === d.order_id) || (d.auction_id && t.auction_id === d.auction_id) || (d.transaction_id && t.transaction_id === d.transaction_id));
    const claimant = getUser(d.raised_by);
    const respondent = d.respondent_id ? getUser(d.respondent_id) : null;
    const rl = d.return_logistics || {};
    const tp = d.third_party_verification || {};
    const isClosed = VB.isDisputeClosedStatus(d.status);
    const hasCounter = (d.counter_evidence && d.counter_evidence.length > 0) || (d.conversation_history || []).some((m) => m.role === "Respondent");

    const activeDossierTab = getTab("adminDisputeDossier", "CLAIMS");

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Disputes", screen: "admin-disputes" }, { label: `Dispute #${d.dispute_id}` }], "admin-disputes")}
      <div class="page-head">
        <div><h1 class="page-title">Dispute #${d.dispute_id} · ${esc(d.dispute_type.replace(/_/g, " "))}</h1><p class="page-sub">Claimant: ${esc(claimant ? `${claimant.legal_first_name} ${claimant.legal_last_name}` : "")} · Opposite Party: ${esc(respondent ? `${respondent.legal_first_name} ${respondent.legal_last_name}` : "Platform Compliance")} · Requested: ${esc(d.requested_resolution || "Review")}</p></div>
        <div class="btn-row">${statusPill(d.status)}${o ? statusPill(o.settlement_status) : ""}</div>
      </div>

      <div class="pipeline-strip">
        <div class="pipeline-step done">1. Raised by ${esc(claimant ? claimant.legal_first_name : "Claimant")} ✓</div>
        <div class="pipeline-step ${hasCounter || isClosed ? "done" : "active"}">2. Opposite Party Response ${hasCounter ? "✓" : "(Pending)"}</div>
        <div class="pipeline-step ${d.decision_issued_at || isClosed ? "done" : "active"}">3. Admin Review &amp; Decision ${d.decision_issued_at ? "✓" : ""}</div>
        <div class="pipeline-step ${isClosed ? "done" : d.status === "RESOLUTION_PROCESSING" || d.status === "APPEALED" ? "active" : ""}">4. Ack / Appeal &amp; Settlement Execution ${d.status === "WITHDRAWN" ? "(Withdrawn)" : isClosed ? "✓" : ""}</div>
      </div>

      ${renderTabs("adminDisputeDossier", "", [
        { id: "CLAIMS", label: "Claims, Evidence & Timeline" },
        { id: "AUCTION", label: `Auction & Bids (${bids.length})` },
        { id: "PAYMENTS", label: `Payments & Settlement (${relTxns.length})` },
        { id: "DELIVERY_VERIFY", label: "Delivery & Verification Reports" }
      ])}

      ${activeDossierTab === "AUCTION" ? `
        <div class="card">
          <h3>Linked Auction &amp; Bidding Audit (${a ? `Lot #${a.auction_id}` : "None"})</h3>
          ${a ? `<div class="kv-list" style="margin:10px 0"><div class="kv-item"><span class="kv-label">Item &amp; Format</span><span class="kv-val">${esc(p ? p.title : "")} · ${esc(a.auction_type)}</span></div><div class="kv-item"><span class="kv-label">Current / Winning</span><span class="kv-val">${Store.formatINR(a.current_price)} (Reserve ${Store.formatINR(a.reserve_price)})</span></div></div>
          <table><thead><tr><th>Bid #</th><th>Bidder</th><th>Amount</th><th>Status</th><th>Flag</th></tr></thead><tbody>${bids.map((b) => `<tr><td>#${b.bid_id}</td><td>${esc(b.bidder_name)}</td><td>${Store.formatINR(b.bid_amount)}</td><td>${statusPill(b.bid_status)}</td><td>${b.is_anonymous_flag ? `<span class="pill pill-red">Flagged</span>` : "Normal"}</td></tr>`).join("") || `<tr><td colspan="5" class="muted-xs">No bids</td></tr>`}</tbody></table>` : `<div class="muted-xs">No auction linked.</div>`}
        </div>
      ` : activeDossierTab === "PAYMENTS" ? `
        <div class="card">
          <h3>Related Payments, Refunds &amp; Settlement Escrow</h3>
          ${o ? `<div class="notice notice-slate" style="margin:10px 0"><span><strong>Order #${o.order_id}:</strong> Gross ${Store.formatINR(o.order_amount)} · Commission ${Store.formatINR(o.commission_amount)} · Net Seller Payout ${Store.formatINR(o.net_seller_payout)} · Settlement Status: <strong>${esc(o.settlement_status)}</strong></span></div>` : ""}
          <table><thead><tr><th>Txn #</th><th>Type</th><th>Amount</th><th>Method</th><th>Status</th><th>Remarks</th></tr></thead><tbody>${relTxns.map((t) => `<tr><td>#${t.transaction_id}</td><td>${esc(t.transaction_type)}</td><td>${Store.formatINR(t.amount)}</td><td>${esc(t.payment_method)}</td><td>${statusPill(t.status)}</td><td class="muted-xs">${esc(t.remarks)}</td></tr>`).join("") || `<tr><td colspan="6" class="muted-xs">No transactions.</td></tr>`}</tbody></table>
        </div>
      ` : activeDossierTab === "DELIVERY_VERIFY" ? `
        <div class="grid-2">
          <div class="card">
            <h3>Order Delivery &amp; Return Logistics</h3>
            ${o ? `<div class="kv-list" style="margin:10px 0"><div class="kv-item"><span class="kv-label">Outbound Courier</span><span class="kv-val">${esc(o.courier_name || "Pending")} · ${esc(o.tracking_number || "—")}</span></div><div class="kv-item"><span class="kv-label">Dispatch / POD Proofs</span><span class="kv-val">${esc(o.shipping_proof || "—")} / ${esc(o.delivery_proof || "Pending")}</span></div></div>` : `<div class="muted-xs">Not an order dispute.</div>`}
            <h4 style="margin-top:12px">Return Shipment Tracker</h4>
            <div class="kv-list" style="margin-top:6px"><div class="kv-item"><span class="kv-label">Return Tracking</span><span class="kv-val">${rl.tracking_number ? `${esc(rl.courier)} (${esc(rl.tracking_number)})` : "Not required / pending"}</span></div><div class="kv-item"><span class="kv-label">Condition Verified</span><span class="kv-val">${statusPill(rl.condition_status || "PENDING")}</span></div></div>
          </div>
          <div class="card">
            <h3>Product Verification &amp; 3rd-Party Lab Reports</h3>
            <div class="kv-list" style="margin:10px 0">
              <div class="kv-item"><span class="kv-label">Condition Report</span><span class="kv-val">${esc(p ? p.condition_report : "—")}</span></div>
              <div class="kv-item"><span class="kv-label">Certificates</span><span class="kv-val">${p && p.certificates ? esc(p.certificates.join(", ")) : "—"}</span></div>
              <div class="kv-item"><span class="kv-label">Pre-Listing 3rd-Party</span><span class="kv-val">${preq && preq.third_party_details ? `${esc(preq.third_party_details.agency)} (${esc(preq.third_party_status)})` : "Not used"}</span></div>
              <div class="kv-item"><span class="kv-label">Dispute 3rd-Party Re-Check</span><span class="kv-val">${tp.requested ? `${esc(tp.agency)} · ${esc(tp.status)} — ${esc(tp.findings || "Awaiting report")}` : "Not requested"}</span></div>
            </div>
          </div>
        </div>
      ` : `
        <div class="grid-2">
          <div class="source-panel source-panel-seller">
            <div class="source-panel-head">
              <div><span class="source-badge-seller">Claimant vs Respondent</span><h3 style="margin-top:6px">Separated Party Evidence &amp; Investigation Controls</h3></div>
            </div>
            <p style="margin:6px 0">${esc(d.description)}</p>
            <div class="compare-strip compare-strip-2">
              <div class="compare-cell"><span class="muted-xs">Claimant Evidence (${(d.evidence || []).length})</span><div class="btn-row" style="margin-top:4px">${(d.evidence || []).map((e) => `<span class="pill pill-gray">${icon("paperclip", 12)} ${esc(e)}</span>`).join("") || `<span class="muted-xs">None</span>`}</div></div>
              <div class="compare-cell"><span class="muted-xs">Opposite Party Evidence (${(d.counter_evidence || []).length})</span><div class="btn-row" style="margin-top:4px">${(d.counter_evidence || []).map((e) => `<span class="pill pill-blue">${icon("paperclip", 12)} ${esc(e)}</span>`).join("") || `<span class="muted-xs">Pending response</span>`}</div></div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin:10px 0">${(d.conversation_history || []).map((m) => `<div class="notice notice-slate"><div><strong>${esc(m.by)}</strong>${m.role ? ` <span class="pill pill-gray">${esc(m.role)}</span>` : ""} · <span class="muted-xs">${Store.formatDateTime(m.at)}</span><div>${esc(m.text)}</div></div></div>`).join("")}</div>

            ${!isClosed ? `
              <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:10px">
                <strong>Investigation &amp; Verification Actions</strong>
                <div class="btn-row" style="margin:8px 0">
                  <button type="button" class="btn btn-sm" onclick="adminTransitionDispute(${d.dispute_id}, 'UNDER_REVIEW', 'Admin started active review')">Mark Under Review</button>
                  <button type="button" class="btn btn-sm" onclick="adminRequireDisputeReturn(${d.dispute_id})">Require Product Return</button>
                </div>
                <div class="form-grid" style="margin-top:8px">
                  <div class="field"><label>Request Evidence From</label><select id="evTarget_${d.dispute_id}"><option value="Claimant & Respondent">Claimant &amp; Respondent</option><option value="Claimant">Claimant Only</option><option value="Respondent">Respondent Only</option></select></div>
                  <div class="field"><label>3rd-Party Lab (Optional)</label><input id="tpDispAgency_${d.dispute_id}" value="${esc(tp.agency || "Chronos India Lab")}" /></div>
                </div>
                <div class="field" style="margin-top:6px"><label>Evidence / Lab Request Note</label><input id="evReqNote_${d.dispute_id}" placeholder="Specify required documents or third-party re-check scope..." /></div>
                <div class="btn-row" style="margin-top:8px">
                  <button type="button" class="btn btn-sm" onclick="adminRequestDisputeEvidence(${d.dispute_id}, false)">Request Additional Evidence</button>
                  <button type="button" class="btn btn-sm" onclick="adminRequestDisputeEvidence(${d.dispute_id}, true)">Request + 3rd-Party Check</button>
                  ${tp.requested && tp.status !== "VERIFIED" ? `<button type="button" class="btn btn-sm btn-green" onclick="adminRecordDisputeThirdParty(${d.dispute_id})">Record Lab Findings ✓</button>` : ""}
                </div>
              </div>
            ` : ""}

            ${d.status === "RETURN_REQUIRED" || rl.required ? `
              <div class="notice notice-amber" style="margin-top:12px;flex-direction:column;align-items:flex-start;gap:6px">
                <strong>Return Verification Gate:</strong>
                <span>Tracking: ${rl.tracking_number ? `${esc(rl.courier)} (${esc(rl.tracking_number)})` : "Pending Buyer Dispatch"} · Receipt: ${rl.received_at ? "Confirmed ✓" : "Pending Seller Receipt"} · Condition: ${esc(rl.condition_status)}</span>
                ${rl.received_at && rl.condition_status === "PENDING" ? `
                  <div class="btn-row"><button type="button" class="btn btn-sm btn-green" onclick="adminVerifyReturnCondition(${d.dispute_id}, 'VERIFIED_INTACT')">Verify Return Intact ✓</button><button type="button" class="btn btn-sm btn-danger" onclick="adminVerifyReturnCondition(${d.dispute_id}, 'DAMAGED_BY_BUYER')">Mark Damaged by Buyer</button></div>
                ` : ""}
              </div>
            ` : ""}
          </div>

          <div class="source-panel source-panel-admin">
            <div class="source-panel-head">
              <div><span class="source-badge-admin">Admin Decision &amp; Settlement Execution</span><h3 style="margin-top:6px">Resolution Approval &amp; Execution</h3></div>
            </div>
            ${d.status === "WITHDRAWN" ? `
              <div class="notice notice-slate"><span><strong>WITHDRAWN BY RAISER (${Store.formatDateTime(d.withdrawn_at)}):</strong> ${esc(d.withdrawal_reason || "Issue resolved directly between parties.")}</span></div>
            ` : isClosed ? `<div class="notice ${d.status === "RESOLVED" ? "notice-green" : "notice-red"}"><span><strong>${esc(d.status)} (${esc(d.resolution_type)}):</strong> ${esc(d.resolution_remarks)}${d.resolution_executed ? " · Financial execution verified ✓" : ""}${d.acknowledged_at ? ` · Acknowledged ${Store.formatDateTime(d.acknowledged_at)}` : ""}</span></div>` : d.status === "RESOLUTION_PROCESSING" ? `
              <div class="notice notice-amber" style="margin-bottom:12px"><span><strong>Decision Issued (${esc(d.approved_resolution)}):</strong> Raiser notified to Acknowledge or Appeal before ${Store.formatDateTime(d.appeal_deadline)}. Settlement remains on hold until executed.</span></div>
              <div class="kv-list" style="margin-bottom:12px">
                <div class="kv-item"><span class="kv-label">Approved Resolution</span><span class="kv-val">${esc(d.approved_resolution)}</span></div>
                <div class="kv-item"><span class="kv-label">Refund / Penalty</span><span class="kv-val">${Store.formatINR(d.refund_amount)} / ${Store.formatINR(d.penalty_amount)}</span></div>
                <div class="kv-item"><span class="kv-label">Admin Remarks</span><span class="kv-val">${esc(d.resolution_remarks)}</span></div>
              </div>
              <button type="button" class="btn btn-green" onclick="executeApprovedDisputeResolution(${d.dispute_id})">Execute Transaction &amp; Finalize Dispute ✓</button>
            ` : `
              ${d.status === "APPEALED" ? `<div class="notice notice-amber" style="margin-bottom:12px"><span><strong>Raiser Appealed Decision (${Store.formatDateTime(d.appeal_submitted_at)}):</strong> ${esc(d.appeal_reason)}${d.appeal_evidence && d.appeal_evidence.length ? ` · Files: ${d.appeal_evidence.map((x) => esc(x)).join(", ")}` : ""}</span></div>` : ""}
              <div class="form-grid">
                <div class="field"><label>Resolution Decision</label><select id="dispResChoice_${d.dispute_id}"><option value="FULL_REFUND" ${d.approved_resolution === "FULL_REFUND" ? "selected" : ""}>Full Refund to Buyer</option><option value="PARTIAL_REFUND" ${d.approved_resolution === "PARTIAL_REFUND" ? "selected" : ""}>Partial Refund + Seller Remainder</option><option value="PRODUCT_RETURN_AND_REFUND" ${d.approved_resolution === "PRODUCT_RETURN_AND_REFUND" ? "selected" : ""}>Product Return &amp; Refund</option><option value="SELLER_SETTLEMENT" ${d.approved_resolution === "SELLER_SETTLEMENT" ? "selected" : ""}>Release Seller Settlement</option><option value="PENALTY_AND_REVIEW" ${d.approved_resolution === "PENALTY_AND_REVIEW" ? "selected" : ""}>Apply Penalty + Compliance Action</option><option value="DISPUTE_REJECTED" ${d.approved_resolution === "DISPUTE_REJECTED" ? "selected" : ""}>Reject Dispute Claim</option></select></div>
                <div class="field"><label>Partial Refund ₹ (if applicable)</label><input type="number" id="dispPartialAmt_${d.dispute_id}" value="${o ? Math.round(o.order_amount * 0.25) : 5000}" /></div>
                <div class="field"><label>Penalty ₹ (if applicable)</label><input type="number" id="dispPenaltyAmt_${d.dispute_id}" value="${d.penalty_amount || 0}" /></div>
                <div class="field"><label>Penalty Liable Party</label><select id="dispPenaltyUser_${d.dispute_id}"><option value="">None</option>${respondent ? `<option value="${respondent.user_id}">Respondent (${esc(respondent.legal_first_name)})</option>` : ""}${claimant ? `<option value="${claimant.user_id}">Claimant (${esc(claimant.legal_first_name)})</option>` : ""}</select></div>
              </div>
              <div class="field" style="margin-top:10px"><label>Admin Remarks (Required)</label><textarea id="dispResolveNote_${d.dispute_id}" placeholder="Explain findings and justification...">${esc(d.resolution_remarks || "")}</textarea></div>
              <div class="btn-row" style="margin-top:12px">
                ${d.status === "APPEALED" ? `<button type="button" class="btn btn-green" onclick="approveDisputeResolution(${d.dispute_id}, true)">Issue Final Appeal Ruling &amp; Execute ✓</button>` : `<button type="button" class="btn btn-primary" onclick="approveDisputeResolution(${d.dispute_id})">Issue Decision (Allow Ack / Appeal) →</button><button type="button" class="btn btn-green" onclick="approveDisputeResolution(${d.dispute_id}, true)">Approve &amp; Auto-Execute Now ✓</button>`}
              </div>
            `}
            <h4 style="margin-top:16px">Dispute Audit Timeline</h4>
            ${renderTimeline((d.status_history || []).map((h) => ({ title: `${h.status.replace(/_/g, " ")} (${h.by})`, time: Store.formatDateTime(h.at), desc: h.note })))}
          </div>
        </div>
      `}
    `;
  }

  global.adminTransitionDispute = function (dispId, nextStatus, note) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d) return;
    d.status = nextStatus;
    d.status_history = d.status_history || [];
    d.status_history.push({ status: nextStatus, by: "Meera Iyer (Admin)", note, at: new Date().toISOString() });
    persist(); toast(`Dispute #${dispId} marked ${nextStatus}.`, "info"); VB.renderAll();
  };

  global.adminRequestDisputeEvidence = function (dispId, includeThirdParty) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d) return;
    const target = (document.getElementById(`evTarget_${dispId}`) || {}).value || "Claimant & Respondent";
    const note = ((document.getElementById(`evReqNote_${dispId}`) || {}).value || "").trim() || "Provide clear timestamped documentation.";
    const agency = ((document.getElementById(`tpDispAgency_${dispId}`) || {}).value || "").trim() || "Chronos India Lab";
    d.status = "EVIDENCE_REQUIRED";
    d.requested_from = target;
    d.requested_evidence_note = note;
    if (includeThirdParty) {
      d.third_party_verification = { requested: true, agency, status: "IN_PROGRESS", report_url: "", findings: "" };
    }
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "EVIDENCE_REQUIRED", by: "Meera Iyer (Admin)", note: `Requested from ${target}${includeThirdParty ? ` + 3rd-party lab (${agency})` : ""}: ${note}`, at: new Date().toISOString() });
    addNotification(d.raised_by, `Evidence Requested on Dispute #${d.dispute_id}`, note, "EVIDENCE_REQUIRED", "dispute-detail", d.dispute_id);
    if (d.respondent_id) addNotification(d.respondent_id, `Evidence Requested on Dispute #${d.dispute_id}`, note, "EVIDENCE_REQUIRED", "dispute-detail", d.dispute_id);
    persist(); toast(`Evidence${includeThirdParty ? " & 3rd-party check" : ""} requested.`, "warn"); VB.renderAll();
  };

  global.adminRecordDisputeThirdParty = function (dispId) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d) return;
    const note = ((document.getElementById(`evReqNote_${dispId}`) || {}).value || "").trim() || "Lab inspected authenticity & tolerances.";
    d.third_party_verification = d.third_party_verification || { agency: "Specialist Lab" };
    d.third_party_verification.status = "VERIFIED";
    d.third_party_verification.findings = note;
    d.status = "UNDER_REVIEW";
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "UNDER_REVIEW", by: "Specialist Lab / Admin", note: `3rd-Party Report Recorded: ${note}`, at: new Date().toISOString() });
    persist(); toast("3rd-party report recorded; dispute returned to Under Review.", "success"); VB.renderAll();
  };

  global.adminRequireDisputeReturn = function (dispId) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d) return;
    if (!d.order_id) { toast("Return logistics only apply to Order disputes.", "warn"); return; }
    d.status = "RETURN_REQUIRED";
    d.return_logistics = { required: true, courier: "", tracking_number: "", dispatched_at: null, received_at: null, condition_status: "PENDING", condition_notes: "" };
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "RETURN_REQUIRED", by: "Meera Iyer (Admin)", note: "Buyer must ship product back and Seller/Admin verify condition before refund.", at: new Date().toISOString() });
    addNotification(d.raised_by, `Return Required for Dispute #${d.dispute_id}`, "Please enter return courier & tracking details before refund.", "RETURN_REQUIRED", "dispute-detail", d.dispute_id);
    if (d.respondent_id) addNotification(d.respondent_id, `Return Initiated on Dispute #${d.dispute_id}`, "Buyer instructed to return product for verification.", "RETURN_REQUIRED", "dispute-detail", d.dispute_id);
    persist(); toast(`Dispute #${dispId} set to RETURN_REQUIRED.`, "warn"); VB.renderAll();
  };

  global.adminVerifyReturnCondition = function (dispId, condStatus) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d || !d.return_logistics) return;
    d.return_logistics.condition_status = condStatus;
    d.status = "UNDER_REVIEW";
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "UNDER_REVIEW", by: "Meera Iyer (Admin)", note: `Return condition checked: ${condStatus}`, at: new Date().toISOString() });
    persist(); toast(`Return condition verified: ${condStatus}`, condStatus === "VERIFIED_INTACT" ? "success" : "warn"); VB.renderAll();
  };

  global.approveDisputeResolution = function (dispId, autoExecuteNow = false) {
    const st = getState(); const u = currentUser();
    if (!u || u.role !== "ADMIN") { toast("Admin privileges required.", "error"); return; }
    const d = st.disputes.find((x) => x.dispute_id === dispId);
    const o = d && d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    if (!d || VB.isDisputeClosedStatus(d.status)) return;
    const choice = (document.getElementById(`dispResChoice_${dispId}`) || {}).value || "SELLER_SETTLEMENT";
    const partialAmt = Number((document.getElementById(`dispPartialAmt_${dispId}`) || {}).value || 0);
    const penAmt = Number((document.getElementById(`dispPenaltyAmt_${dispId}`) || {}).value || 0);
    const penUid = Number((document.getElementById(`dispPenaltyUser_${dispId}`) || {}).value || 0) || null;
    const note = ((document.getElementById(`dispResolveNote_${dispId}`) || {}).value || "").trim();
    if (!note) { toast("Admin remarks are required to approve a resolution.", "warn"); return; }

    // Enforce product return initiation/verification when return refund is selected or pending
    const rl = d.return_logistics || {};
    if (choice === "PRODUCT_RETURN_AND_REFUND" && (!rl.received_at || rl.condition_status !== "VERIFIED_INTACT")) {
      if (!rl.required && d.order_id) {
        global.adminRequireDisputeReturn(dispId);
        return;
      }
      toast("Cannot approve return refund while return receipt & intact condition check are incomplete.", "error");
      return;
    }
    if (d.status === "RETURN_REQUIRED" && ["FULL_REFUND", "PARTIAL_REFUND"].includes(choice)) {
      if (!rl.received_at || rl.condition_status !== "VERIFIED_INTACT") {
        toast("Cannot approve refund while return receipt & intact condition check are incomplete.", "error");
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const appealHrs = Number((st.platform_settings && st.platform_settings.dispute_appeal_hours) || 48);
    d.status = "RESOLUTION_PROCESSING";
    d.approved_resolution = choice;
    d.resolution_remarks = note;
    d.refund_amount = (choice === "FULL_REFUND" || choice === "PRODUCT_RETURN_AND_REFUND") && o ? o.order_amount : choice === "PARTIAL_REFUND" ? partialAmt : 0;
    d.penalty_amount = choice === "PENALTY_AND_REVIEW" ? Math.max(penAmt, 1000) : penAmt;
    d.penalty_target_user_id = penUid;
    d.decision_issued_at = nowIso;
    d.appeal_deadline = new Date(Date.now() + appealHrs * 3600000).toISOString();
    d.status_history = d.status_history || [];
    d.status_history.push({ status: "RESOLUTION_PROCESSING", by: "Meera Iyer (Admin)", note: `Decision issued: ${choice}. Raiser may acknowledge or appeal before ${Store.formatDateTime(d.appeal_deadline)}.`, at: nowIso });
    d.conversation_history = d.conversation_history || [];
    d.conversation_history.push({ by: "Meera Iyer (Admin)", role: "Admin Decision", text: `Proposed ${choice}: ${note}`, evidence: [], at: nowIso });

    addNotification(d.raised_by, `Admin Decision on Dispute #${d.dispute_id}`, `${choice}: ${note}. Acknowledge or appeal by ${Store.formatDateTime(d.appeal_deadline)}.`, "DISPUTE_DECISION", "dispute-detail", d.dispute_id);
    if (d.respondent_id) addNotification(d.respondent_id, `Admin Decision Issued on Dispute #${d.dispute_id}`, `${choice}: ${note}`, "DISPUTE_DECISION", "dispute-detail", d.dispute_id);
    persist();

    if (autoExecuteNow) {
      global.executeApprovedDisputeResolution(dispId);
    } else {
      toast(`Decision ${choice} issued & sent to Raiser (${appealHrs}h appeal window).`, "info");
      VB.renderAll();
    }
  };

  global.executeApprovedDisputeResolution = function (dispId) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId);
    const o = d && d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    if (!d || d.status !== "RESOLUTION_PROCESSING") return;
    const nowIso = new Date().toISOString();
    const res = d.approved_resolution;
    let execOk = true;

    if ((res === "FULL_REFUND" || res === "PRODUCT_RETURN_AND_REFUND") && o) {
      const refTxn = { transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: o.buyer_id, auction_id: o.auction_id, order_id: o.order_id, transaction_type: "REFUND", amount: o.order_amount, payment_method: "ORIGINAL_SOURCE", provider_reference: `DISP-REF-${d.dispute_id}`, status: "SUCCESS", remarks: `Full dispute refund (${d.dispute_type})`, created_at: nowIso };
      st.transactions.unshift(refTxn);
      o.settlement_status = "REFUNDED_TO_BUYER"; o.order_status = "CANCELLED";
      execOk = refTxn.status === "SUCCESS";
    } else if (res === "PARTIAL_REFUND" && o) {
      const refundAmt = Math.min(d.refund_amount || 0, o.order_amount);
      const refTxn = { transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: o.buyer_id, auction_id: o.auction_id, order_id: o.order_id, transaction_type: "REFUND", amount: refundAmt, payment_method: "ORIGINAL_SOURCE", provider_reference: `DISP-PART-${d.dispute_id}`, status: "SUCCESS", remarks: `Partial dispute refund (${Store.formatINR(refundAmt)})`, created_at: nowIso };
      st.transactions.unshift(refTxn);
      const sellerRemainder = Math.max(0, o.net_seller_payout - refundAmt);
      if (sellerRemainder > 0) {
        st.transactions.unshift({ transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: o.seller_id, auction_id: o.auction_id, order_id: o.order_id, transaction_type: "SETTLEMENT", amount: sellerRemainder, payment_method: "IMPS", provider_reference: `SET-PART-${d.dispute_id}`, status: "SUCCESS", remarks: `Adjusted seller payout after partial refund`, created_at: nowIso });
      }
      o.settlement_status = "SETTLED";
      execOk = refTxn.status === "SUCCESS";
    } else if (res === "SELLER_SETTLEMENT" && o) {
      if (o.settlement_status !== "SETTLED") releaseOrderSettlement(o, false);
    }

    if (d.penalty_amount > 0 && d.penalty_target_user_id) {
      st.transactions.unshift({ transaction_id: Store.nextId(st.transactions, "transaction_id"), user_id: d.penalty_target_user_id, auction_id: d.auction_id || 0, order_id: d.order_id, transaction_type: "FORFEITURE", amount: d.penalty_amount, payment_method: "ESCROW", provider_reference: `PEN-${d.dispute_id}`, status: "SUCCESS", remarks: `Compliance penalty from Dispute #${d.dispute_id}`, created_at: nowIso });
    }

    if (!execOk) { toast("Resolution execution failed — dispute remains in RESOLUTION_PROCESSING.", "error"); return; }

    d.resolution_executed = true;
    d.resolution_type = res;
    d.status = res === "DISPUTE_REJECTED" ? "REJECTED" : "RESOLVED";
    if (res === "DISPUTE_REJECTED" && o) VB.restoreHeldOrderSettlement(o);
    d.resolved_by = 99;
    d.resolved_at = nowIso;
    d.conversation_history.push({ by: "Meera Iyer (Admin)", role: "Admin", text: `Finalized (${d.status} · ${res}): ${d.resolution_remarks}`, evidence: [], at: nowIso });
    d.status_history.push({ status: d.status, by: "Meera Iyer (Admin)", note: `Approved resolution (${res}) executed automatically.`, at: nowIso });

    addNotification(d.raised_by, `Dispute #${d.dispute_id} ${d.status}`, `${res}: ${d.resolution_remarks}`, "DISPUTE_FINAL", "dispute-detail", d.dispute_id);
    if (d.respondent_id) addNotification(d.respondent_id, `Dispute #${d.dispute_id} ${d.status}`, `${res}: ${d.resolution_remarks}`, "DISPUTE_FINAL", "dispute-detail", d.dispute_id);
    addAudit("Admin", `EXECUTE_DISPUTE_${d.status}`, `Dispute #${d.dispute_id} (${res})`);
    persist(); toast(`Executed & closed Dispute #${d.dispute_id} as ${d.status}!`, "success"); VB.renderAll();
  };
  VB.executeApprovedDisputeResolution = global.executeApprovedDisputeResolution;

  // Compat alias for automated/inline resolution calls
  global.resolveAdminDispute = function (dispId, outcome) {
    const st = getState(); const d = st.disputes.find((x) => x.dispute_id === dispId); if (!d) return;
    const note = ((document.getElementById(`dispResolveNote_${dispId}`) || {}).value || "").trim() || "Resolved by compliance review.";
    const mapped = outcome === "SETTLEMENT_RELEASED" ? "SELLER_SETTLEMENT" : outcome === "REFUND_BUYER" ? "FULL_REFUND" : outcome;
    const o = d.order_id ? st.orders.find((x) => x.order_id === d.order_id) : null;
    d.status = "RESOLUTION_PROCESSING"; d.approved_resolution = mapped; d.resolution_remarks = note;
    d.refund_amount = mapped === "FULL_REFUND" && o ? o.order_amount : 0;
    global.executeApprovedDisputeResolution(dispId);
  };

  // ==========================================================
  // 5. FINANCIAL MANAGEMENT -> TXN DETAIL, ANALYTICS & SETTINGS
  // ==========================================================
  function renderAdminFinance() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const activeTab = getTab("adminFinance", "PAYMENTS");
    const byTab = {
      PAYMENTS: st.transactions.filter((t) => ["FINAL_PAYMENT", "ENTRY_FEE"].includes(t.transaction_type)),
      DEPOSITS: st.transactions.filter((t) => t.transaction_type === "SECURITY_DEPOSIT"),
      REFUNDS: st.transactions.filter((t) => t.transaction_type === "REFUND"),
      FORFEITURES: st.transactions.filter((t) => t.transaction_type === "FORFEITURE"),
      SETTLEMENTS: st.transactions.filter((t) => t.transaction_type === "SETTLEMENT"),
      FAILED: st.transactions.filter((t) => t.status === "FAILED")
    };
    const list = (byTab[activeTab] || []).filter((t) => matchesQuery(uiFilters.s30Search, t.transaction_id, t.auction_id, t.remarks, t.status));
    const pageInfo = paginate(list, "adminFinance", 8);

    return `
      <div class="page-head"><div><h1 class="page-title">Financial Management</h1><p class="page-sub">Manage escrow payments, deposits, refunds, forfeitures, seller settlements &amp; failed payouts.</p></div></div>
      ${renderTabs("adminFinance", "adminFinance", [
        { id: "PAYMENTS", label: "Payments", count: byTab.PAYMENTS.length },
        { id: "DEPOSITS", label: "Security Deposits", count: byTab.DEPOSITS.length },
        { id: "REFUNDS", label: "Refunds", count: byTab.REFUNDS.length },
        { id: "FORFEITURES", label: "Forfeitures", count: byTab.FORFEITURES.length },
        { id: "SETTLEMENTS", label: "Seller Settlements", count: byTab.SETTLEMENTS.length },
        { id: "FAILED", label: "Failed Transactions", count: byTab.FAILED.length }
      ])}
      ${renderSearchBar("s30Search", "adminFinance", "Search txn #, lot #, remarks, status...")}
      <div class="card table-wrap">
        <table><thead><tr><th>Txn #</th><th>User</th><th>Type</th><th>Amount</th><th>Status</th><th class="col-actions">Action</th></tr></thead>
          <tbody>${pageInfo.total === 0 ? `<tr><td colspan="6" class="muted-xs">No records in ${esc(activeTab)}.</td></tr>` : pageInfo.slice.map((t) => {
            const usr = getUser(t.user_id);
            return `<tr><td><strong>#${t.transaction_id}</strong></td><td>${esc(usr ? usr.legal_first_name : `User #${t.user_id}`)}</td><td>${esc(t.transaction_type)}<div class="muted-xs">${esc(t.remarks)}</div></td><td class="num-cell"><strong>${Store.formatINR(t.amount)}</strong></td><td>${statusPill(t.status)}</td><td class="col-actions"><button type="button" class="btn btn-sm btn-secondary" onclick="navigate('admin-txn-detail', { txnId: ${t.transaction_id} })">Manage →</button></td></tr>`;
          }).join("")}</tbody>
        </table>
        ${renderPagination("adminFinance", pageInfo)}
      </div>
    `;
  }

  function renderAdminTxnDetail() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const t = st.transactions.find((x) => x.transaction_id === Number(st.selectedTxnId)) || st.transactions[0];
    if (!t) return `<div class="empty-state">Transaction not found.</div>`;
    const usr = getUser(t.user_id);

    return `
      ${renderBreadcrumbs([{ label: "Admin", screen: "admin-dashboard" }, { label: "Financial Management", screen: "admin-finance" }, { label: `Txn #${t.transaction_id}` }], "admin-finance")}
      <div class="page-head"><div><h1 class="page-title">Transaction #${t.transaction_id} · ${esc(t.transaction_type)}</h1><p class="page-sub">User: ${esc(usr ? `${usr.legal_first_name} ${usr.legal_last_name}` : "")} · Lot #${t.auction_id}</p></div>${statusPill(t.status)}</div>
      <div class="notice notice-amber" style="margin-bottom:12px"><span><strong>Demo Sandbox Financial Action:</strong> Live gateway retries require wiring payment webhooks in backend.</span></div>
      <div class="card">
        <div class="kv-list" style="margin-bottom:12px">
          <div class="kv-item"><span class="kv-label">Amount</span><span class="kv-val">${Store.formatINR(t.amount)}</span></div>
          <div class="kv-item"><span class="kv-label">Payment Method</span><span class="kv-val">${esc(t.payment_method)}</span></div>
          <div class="kv-item"><span class="kv-label">Provider Ref</span><span class="kv-val">${esc(t.provider_reference)}</span></div>
          <div class="kv-item"><span class="kv-label">Remarks</span><span class="kv-val">${esc(t.remarks)}</span></div>
        </div>
        <div class="btn-row">
          ${t.status === "FAILED" || t.status === "PENDING" ? `<button type="button" class="btn btn-green" onclick="adminRetryTransaction(${t.transaction_id})">Retry / Mark Completed ✓</button>` : ""}
          ${t.order_id ? `<button type="button" class="btn btn-sm" onclick="navigate('admin-order-detail', { orderId: ${t.order_id} })">Inspect Order #${t.order_id} →</button>` : ""}
        </div>
      </div>
    `;
  }

  global.adminRetryTransaction = function (txnId) {
    const t = getState().transactions.find((x) => x.transaction_id === txnId);
    if (!t) return;
    t.status = "SUCCESS";
    t.remarks = `${t.remarks} · Retried & confirmed by Admin`;
    addAudit("Admin", "RETRY_TRANSACTION", `Txn #${txnId}`);
    persist(); toast(`Transaction #${txnId} marked SUCCESS.`, "success"); VB.renderAll();
  };

  function renderAdminReports() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const gmv = st.orders.reduce((s, o) => s + o.order_amount, 0);
    const comm = st.orders.reduce((s, o) => s + o.commission_amount, 0);
    const catStats = st.categories.map((c) => {
      const catProdIds = new Set(st.products.filter((p) => p.category_id === c.category_id).map((p) => p.product_id));
      const catAucIds = new Set(st.auctions.filter((a) => catProdIds.has(a.product_id)).map((a) => a.auction_id));
      const vol = st.orders.filter((o) => catAucIds.has(o.auction_id)).reduce((s, o) => s + o.order_amount, 0);
      return { name: c.category_name, vol };
    });
    const maxVol = Math.max(1, ...catStats.map((x) => x.vol));

    return `
      <div class="page-head"><div><h1 class="page-title">Reports &amp; Analytics</h1><p class="page-sub">Read-only GMV, commission yields, and category volume reports (operational payouts stay inside Financial Management).</p></div><button type="button" class="btn btn-sm btn-primary" onclick="toast('Exported platform_analytics.csv (Sandbox)','success')">Export Analytics CSV</button></div>
      <div class="kpi-grid">
        <div class="card kpi-card"><div class="kpi-label">Total GMV</div><div class="kpi-val">${Store.formatINR(gmv)}</div></div>
        <div class="card kpi-card"><div class="kpi-label">Platform Commission Revenue</div><div class="kpi-val" style="color:var(--green)">${Store.formatINR(comm)}</div></div>
        <div class="card kpi-card"><div class="kpi-label">Completed Sales</div><div class="kpi-val">${st.auction_results.filter((r) => r.result_status === "SOLD").length}</div></div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:12px">Sales Volume by Category</h3>
        ${catStats.map((c) => `<div class="bar-row"><div class="bar-label">${esc(c.name)}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((c.vol / maxVol) * 100)}%"></div></div><div class="bar-val">${Store.formatINR(c.vol)}</div></div>`).join("")}
      </div>
    `;
  }

  function renderAdminSettings() {
    const st = getState();
    const u = currentUser();
    if (!u || u.role !== "ADMIN") return renderNeedAdmin();
    const ps = st.platform_settings;
    return `
      <div class="page-head"><div><h1 class="page-title">Platform Settings &amp; Auction Rules</h1><p class="page-sub">Configure platform-level scheduling, participation, cooldown, inspection &amp; fee rules enforced across UI and validation.</p></div></div>
      <div class="card form-shell">
        <h3>1. General Commissions, Deadlines &amp; Feature Flags</h3>
        <div class="form-grid" style="margin-top:10px">
          <div class="field"><label>Default Commission (%)</label><input type="number" step="0.5" id="psComm" value="${ps.default_commission_percentage}" /></div>
          <div class="field"><label>Max Product Resubmissions</label><input type="number" id="psProdMax" value="${ps.max_product_resubmissions}" /></div>
          <div class="field"><label>Payment Deadline (Hours)</label><input type="number" id="psPayHrs" value="${ps.payment_deadline_hours}" /></div>
          <div class="field"><label>Dispute Window (Hours)</label><input type="number" id="psDispHrs" value="${ps.dispute_period_hours}" /></div>
          <div class="field"><label>Dispute Appeal Window (Hours)</label><input type="number" id="psDispAppealHrs" value="${ps.dispute_appeal_hours || 48}" /></div>
          <div class="field"><label>Post-Delivery Inspection Period (Hours)</label><input type="number" id="psInspHrs" value="${ps.post_delivery_inspection_hours || 48}" /></div>
          <div class="field"><label>Anti-Sniping Threshold (Sec)</label><input type="number" id="psAntiSec" value="${ps.anti_sniping_seconds}" /></div>
          <div class="field"><label>Extension Duration (Sec)</label><input type="number" id="psExtSec" value="${ps.extending_seconds}" /></div>
        </div>
        <div class="btn-row" style="margin:12px 0">
          <label><input type="checkbox" id="psProxy" ${ps.enable_proxy_bidding ? "checked" : ""} /> Enable Proxy Bidding</label>
          <label><input type="checkbox" id="psBuyNow" ${ps.enable_buy_now ? "checked" : ""} /> Enable Buy Now</label>
          <label><input type="checkbox" id="psAnti" ${ps.enable_anti_sniping ? "checked" : ""} /> Enable Anti-Sniping</label>
          <label><input type="checkbox" id="psHoldInsp" ${ps.hold_settlement_during_inspection ? "checked" : ""} /> Hold Seller Settlement During Inspection Period</label>
        </div>

        <h3 style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border)">2. Platform-Level Auction Lifecycle &amp; Cooldown Rules</h3>
        <div class="form-grid" style="margin-top:10px">
          <div class="field"><label>Minimum Registration Period (Hours)</label><input type="number" id="psMinRegHrs" value="${VB.getPlatformRule("min_registration_hours", 24)}" /></div>
          <div class="field"><label>Minimum Auction Duration (Minutes)</label><input type="number" id="psMinDurMin" value="${VB.getPlatformRule("min_auction_duration_minutes", 30)}" /></div>
          <div class="field"><label>Maximum Auction Duration (Days)</label><input type="number" id="psMaxDurDays" value="${VB.getPlatformRule("max_auction_duration_days", 7)}" /></div>
          <div class="field"><label>Registration Closes (Mins Before Start)</label><input type="number" id="psRegCloseMin" value="${VB.getPlatformRule("registration_close_minutes_before_start", 5)}" /></div>
          <div class="field"><label>Minimum Eligible Participants</label><input type="number" id="psMinParts" value="${VB.getPlatformRule("min_eligible_participants", 2)}" /></div>
          <div class="field"><label>Cancellation Cooldown (Hours)</label><input type="number" id="psCancCdHrs" value="${VB.getPlatformRule("cancellation_cooldown_hours", 24)}" /></div>
          <div class="field"><label>Reauction Cooldown (Hours)</label><input type="number" id="psReaucCdHrs" value="${VB.getPlatformRule("reauction_cooldown_hours", 24)}" /></div>
          <div class="field"><label>Max Reauction Attempts Before Review</label><input type="number" id="psMaxReauc" value="${VB.getPlatformRule("max_reauction_attempts", 3)}" /></div>
          <div class="field"><label>Active Auctions Per Product</label><input type="number" id="psMaxActiveProd" value="${VB.getPlatformRule("max_active_auctions_per_product", 1)}" /></div>
        </div>
        <div class="btn-row" style="margin:12px 0">
          <label><input type="checkbox" id="psAllowImmStart" ${VB.getPlatformRule("allow_immediate_start", false) ? "checked" : ""} /> Allow Immediate Auction Start</label>
          <label><input type="checkbox" id="psAllowJoinLive" ${VB.getPlatformRule("allow_join_after_start", false) ? "checked" : ""} /> Allow New Participants After Start</label>
          <label><input type="checkbox" id="psAllowSellerLiveCancel" ${VB.getPlatformRule("allow_seller_live_cancel", false) ? "checked" : ""} /> Allow Seller Live Cancellation</label>
          <label><input type="checkbox" id="psAllowSelfBid" ${VB.getPlatformRule("allow_seller_self_bid", false) ? "checked" : ""} /> Allow Seller Bidding on Own Product</label>
        </div>

        <button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'save_ps', () => savePlatformSettings())">Save Platform Rules &amp; Settings</button>
      </div>

      <div class="card form-shell" style="margin-top:16px">
        <div class="card-title" style="margin-bottom:4px">
          <span>3. Category Management, Commission &amp; Third-Party Verification</span>
          <span class="pill pill-navy">${st.categories.length} Categories</span>
        </div>
        <p class="muted-xs" style="margin-bottom:12px">Add or configure product categories, custom commission overrides (leave blank to use Platform Default ${ps.default_commission_percentage}%), and whether third-party expert verification is required.</p>

        <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;margin-bottom:16px">
          <h4 style="margin-bottom:10px;color:var(--navy)">Add Category</h4>
          <div class="form-grid">
            <div class="field"><label>Category Name *</label><input type="text" id="newCatName" placeholder="e.g. Rare Books &amp; Manuscripts" /></div>
            <div class="field"><label>Commission (%) <span class="muted-xs">(Blank = Default ${ps.default_commission_percentage}%)</span></label><input type="number" step="0.5" min="0" max="100" id="newCatComm" placeholder="Default (${ps.default_commission_percentage}%)" /></div>
            <div class="field"><label>Third-Party Verification</label><select id="newCatThirdParty"><option value="false">Not Required (Optional)</option><option value="true">Required (Mandatory Expert Check)</option></select></div>
            <div class="field"><label>Description</label><input type="text" id="newCatDesc" placeholder="Brief scope of eligible items..." /></div>
          </div>
          <div class="btn-row" style="margin-top:12px;justify-content:space-between">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="newCatActive" checked /> Active for new seller submissions</label>
            <button type="button" class="btn btn-primary" onclick="withSubmitLock(this, 'add_cat', () => adminAddCategory())">+ Add Category</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Category &amp; Description</th>
                <th>Commission (%)</th>
                <th>Third-Party Required</th>
                <th>Status</th>
                <th class="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${st.categories.length === 0 ? `<tr><td colspan="6" class="muted-xs">No categories configured.</td></tr>` : st.categories.map((c) => {
                const hasCustomComm = c.commission_percentage !== null && c.commission_percentage !== undefined && c.commission_percentage !== "";
                const commHtml = hasCustomComm
                  ? `<strong>${Number(c.commission_percentage)}%</strong> <span class="pill pill-blue">Custom</span>`
                  : `<span class="muted-xs">Default (${ps.default_commission_percentage}%)</span>`;
                const tpHtml = c.third_party_required
                  ? `<span class="pill pill-amber">Required</span>`
                  : `<span class="pill pill-gray">Not Required</span>`;
                const menuHtml = renderActionMenu(
                  `<button type="button" class="btn btn-icon btn-outline btn-sm" onclick="openCategoryEditModal(${c.category_id})" title="Edit category" aria-label="Edit category">${icon("edit", 13)}</button>`,
                  [
                    { label: c.third_party_required ? "Set 3rd-Party Not Required" : "Set 3rd-Party Required", icon: "shield", onclick: `adminToggleCategoryThirdParty(${c.category_id})` },
                    { label: c.is_active ? "Deactivate Category" : "Activate Category", icon: c.is_active ? "x" : "check", danger: !!c.is_active, onclick: `adminToggleCategoryActive(${c.category_id})` }
                  ]
                );
                return `<tr>
                  <td>#${c.category_id}</td>
                  <td><strong>${esc(c.category_name)}</strong><div class="muted-xs">${esc(c.description || "—")}</div></td>
                  <td class="num-cell">${commHtml}</td>
                  <td>${tpHtml}</td>
                  <td>${statusPill(c.is_active ? "ACTIVE" : "INACTIVE")}</td>
                  <td class="col-actions">${menuHtml}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  global.adminAddCategory = function () {
    const st = getState();
    st.categories = st.categories || [];
    const name = ((document.getElementById("newCatName") || {}).value || "").trim();
    const desc = ((document.getElementById("newCatDesc") || {}).value || "").trim();
    const commRaw = ((document.getElementById("newCatComm") || {}).value || "").trim();
    const tpRequired = ((document.getElementById("newCatThirdParty") || {}).value || "false") === "true";
    const isActive = !!(document.getElementById("newCatActive") || {}).checked;

    if (!name) { toast("Category name is required.", "warn"); return; }
    if (st.categories.some((c) => String(c.category_name || "").trim().toLowerCase() === name.toLowerCase())) {
      toast(`Category "${name}" already exists.`, "warn");
      return;
    }

    let commission = null;
    if (commRaw !== "") {
      commission = Number(commRaw);
      if (Number.isNaN(commission) || commission < 0 || commission > 100) {
        toast("Commission percentage must be between 0 and 100.", "warn");
        return;
      }
    }

    const newCat = {
      category_id: Store.nextId(st.categories, "category_id"),
      category_name: name,
      description: desc || "Curated auction category",
      commission_percentage: commission,
      third_party_required: tpRequired,
      is_active: isActive
    };
    st.categories.push(newCat);
    addAudit("Admin", "ADD_CATEGORY", `${name} (#${newCat.category_id}) · Comm: ${commission === null ? "Default" : commission + "%"} · 3P: ${tpRequired ? "Required" : "Optional"}`);
    persist();
    toast(`Category "${name}" added.`, "success");
    VB.renderAll();
  };

  global.openCategoryEditModal = function (categoryId) {
    const st = getState();
    const c = getCategory(categoryId);
    if (!c) return;
    const ps = st.platform_settings;
    const hasCustomComm = c.commission_percentage !== null && c.commission_percentage !== undefined && c.commission_percentage !== "";
    openModal(`Edit Category — ${c.category_name}`, `
      <div class="form-grid">
        <div class="field"><label>Category Name *</label><input type="text" id="editCatName" value="${esc(c.category_name)}" /></div>
        <div class="field"><label>Commission (%) <span class="muted-xs">(Blank = Default ${ps.default_commission_percentage}%)</span></label><input type="number" step="0.5" min="0" max="100" id="editCatComm" value="${hasCustomComm ? Number(c.commission_percentage) : ""}" placeholder="Default (${ps.default_commission_percentage}%)" /></div>
        <div class="field"><label>Third-Party Verification</label><select id="editCatThirdParty"><option value="false" ${!c.third_party_required ? "selected" : ""}>Not Required (Optional)</option><option value="true" ${c.third_party_required ? "selected" : ""}>Required (Mandatory Expert Check)</option></select></div>
        <div class="field"><label>Description</label><input type="text" id="editCatDesc" value="${esc(c.description || "")}" /></div>
      </div>
      <div class="btn-row" style="margin-top:12px">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="editCatActive" ${c.is_active ? "checked" : ""} /> Active Category</label>
      </div>
    `, `<button type="button" class="btn btn-primary btn-sm" onclick="withSubmitLock(this, 'save_cat_${c.category_id}', () => adminSaveCategoryEdit(${c.category_id}))">Save Category</button><button type="button" class="btn btn-secondary btn-sm" onclick="closeModal()">Cancel</button>`);
  };

  global.adminSaveCategoryEdit = function (categoryId) {
    const st = getState();
    const c = getCategory(categoryId);
    if (!c) return;
    const name = ((document.getElementById("editCatName") || {}).value || "").trim();
    const desc = ((document.getElementById("editCatDesc") || {}).value || "").trim();
    const commRaw = ((document.getElementById("editCatComm") || {}).value || "").trim();
    const tpRequired = ((document.getElementById("editCatThirdParty") || {}).value || "false") === "true";
    const isActive = !!(document.getElementById("editCatActive") || {}).checked;

    if (!name) { toast("Category name is required.", "warn"); return; }
    if (st.categories.some((x) => x.category_id !== c.category_id && String(x.category_name || "").trim().toLowerCase() === name.toLowerCase())) {
      toast(`Category "${name}" already exists.`, "warn");
      return;
    }

    let commission = null;
    if (commRaw !== "") {
      commission = Number(commRaw);
      if (Number.isNaN(commission) || commission < 0 || commission > 100) {
        toast("Commission percentage must be between 0 and 100.", "warn");
        return;
      }
    }

    c.category_name = name;
    c.description = desc;
    c.commission_percentage = commission;
    c.third_party_required = tpRequired;
    c.is_active = isActive;
    addAudit("Admin", "UPDATE_CATEGORY", `${name} (#${c.category_id}) · Comm: ${commission === null ? "Default" : commission + "%"} · 3P: ${tpRequired ? "Required" : "Optional"}`);
    persist();
    closeModal();
    toast(`Category "${name}" updated.`, "success");
    VB.renderAll();
  };

  global.adminToggleCategoryThirdParty = function (categoryId) {
    const c = getCategory(categoryId);
    if (!c) return;
    c.third_party_required = !c.third_party_required;
    addAudit("Admin", "TOGGLE_CATEGORY_THIRD_PARTY", `${c.category_name} (#${c.category_id}) -> ${c.third_party_required ? "Required" : "Not Required"}`);
    persist();
    toast(`${c.category_name}: Third-party verification is now ${c.third_party_required ? "Required" : "Not Required"}.`, "info");
    VB.renderAll();
  };

  global.adminToggleCategoryActive = function (categoryId) {
    const c = getCategory(categoryId);
    if (!c) return;
    c.is_active = !c.is_active;
    addAudit("Admin", c.is_active ? "ACTIVATE_CATEGORY" : "DEACTIVATE_CATEGORY", `${c.category_name} (#${c.category_id})`);
    persist();
    toast(`Category "${c.category_name}" ${c.is_active ? "activated" : "deactivated"}.`, c.is_active ? "success" : "warn");
    VB.renderAll();
  };

  global.savePlatformSettings = function () {
    const ps = getState().platform_settings;
    ps.default_commission_percentage = Number((document.getElementById("psComm") || {}).value || ps.default_commission_percentage);
    ps.max_product_resubmissions = Number((document.getElementById("psProdMax") || {}).value || ps.max_product_resubmissions);
    ps.payment_deadline_hours = Number((document.getElementById("psPayHrs") || {}).value || ps.payment_deadline_hours);
    ps.dispute_period_hours = Number((document.getElementById("psDispHrs") || {}).value || ps.dispute_period_hours);
    ps.dispute_appeal_hours = Number((document.getElementById("psDispAppealHrs") || {}).value || ps.dispute_appeal_hours || 48);
    ps.post_delivery_inspection_hours = Number((document.getElementById("psInspHrs") || {}).value || ps.post_delivery_inspection_hours || 48);
    ps.anti_sniping_seconds = Number((document.getElementById("psAntiSec") || {}).value || ps.anti_sniping_seconds);
    ps.extending_seconds = Number((document.getElementById("psExtSec") || {}).value || ps.extending_seconds);
    ps.enable_proxy_bidding = !!(document.getElementById("psProxy") || {}).checked;
    ps.enable_buy_now = !!(document.getElementById("psBuyNow") || {}).checked;
    ps.enable_anti_sniping = !!(document.getElementById("psAnti") || {}).checked;
    ps.hold_settlement_during_inspection = !!(document.getElementById("psHoldInsp") || {}).checked;

    ps.min_registration_hours = Number((document.getElementById("psMinRegHrs") || {}).value || 24);
    ps.min_auction_duration_minutes = Number((document.getElementById("psMinDurMin") || {}).value || 30);
    ps.max_auction_duration_days = Number((document.getElementById("psMaxDurDays") || {}).value || 7);
    ps.registration_close_minutes_before_start = Number((document.getElementById("psRegCloseMin") || {}).value || 5);
    ps.min_eligible_participants = Number((document.getElementById("psMinParts") || {}).value || 2);
    ps.cancellation_cooldown_hours = Number((document.getElementById("psCancCdHrs") || {}).value || 24);
    ps.reauction_cooldown_hours = Number((document.getElementById("psReaucCdHrs") || {}).value || 24);
    ps.max_reauction_attempts = Number((document.getElementById("psMaxReauc") || {}).value || 3);
    ps.max_active_auctions_per_product = Number((document.getElementById("psMaxActiveProd") || {}).value || 1);
    ps.allow_immediate_start = !!(document.getElementById("psAllowImmStart") || {}).checked;
    ps.allow_join_after_start = !!(document.getElementById("psAllowJoinLive") || {}).checked;
    ps.allow_seller_live_cancel = !!(document.getElementById("psAllowSellerLiveCancel") || {}).checked;
    ps.allow_seller_self_bid = !!(document.getElementById("psAllowSelfBid") || {}).checked;

    persist(); toast("Platform auction rules & settings saved.", "success"); VB.renderScreenOnly();
  };

  registerScreens({
    "admin-dashboard": renderAdminDashboard,
    "admin-users": renderAdminUsers,
    "admin-user-detail": renderAdminUserDetail,
    "admin-verification": renderAdminVerification,
    "admin-verify-detail": renderAdminVerifyDetail,
    "admin-catalog": renderAdminCatalog,
    "admin-auctions": renderAdminAuctions,
    "admin-auction-detail": renderAdminAuctionDetail,
    "admin-orders": renderAdminOrders,
    "admin-order-detail": renderAdminOrderDetail,
    "admin-disputes": renderAdminDisputes,
    "admin-dispute-detail": renderAdminDisputeDetail,
    "admin-finance": renderAdminFinance,
    "admin-txn-detail": renderAdminTxnDetail,
    "admin-reports": renderAdminReports,
    "admin-settings": renderAdminSettings
  });
})(window);
