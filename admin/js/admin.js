
const C = window.RD_CONFIG, api = window.RD_API;

const state = {
  tab: "kyc", loading: false, error: "",
  kyc: [], flags: [], reviews: [], listings: [], reviewsNote: "",
  rejecting: null, busyId: null, done: {}, rowErr: {},
  listingNotice: "", listingError: "", listingBusy: false, listingId: "",
  metrics: null, listingMetrics: null, metricsErr: "", metricsLoading: false
};
const REJECT_REASONS = [
  "Government ID is expired or unreadable",
  "Ownership document is missing or invalid",
  "Landlord name does not match the submitted documents"
];
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tick = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22l9 10L34 6"/></svg>';
const say = msg => { $("#live").textContent = msg; };
const first = (o, ...keys) => { for (const k of keys) { const v = o && o[k]; if (v !== undefined && v !== null && v !== "") return v; } };
const naira = v => { v = Number(v); return !v ? "—" : v >= 1e6 ? "N" + (v / 1e6).toFixed(2).replace(/0$/, "") + "M" : "N" + v.toLocaleString("en-NG"); };
const finished = ["approved", "verified", "rejected", "resolved", "dismissed", "closed", "suspended"];
const pending = x => !finished.includes(String(first(x, "status", "verification_status") || "").toLowerCase());

function docOf(item, kind) {
  const direct = kind === "id"
    ? first(item, "gov_id_url", "government_id_url", "gov_id", "id_document_url")
    : first(item, "ownership_proof_url", "ownership_proof", "proof_url");
  if (direct) return api.fileUrl(typeof direct === "string" ? direct : direct.url);
  const docs = Array.isArray(item.documents) ? item.documents : [];
  const hit = docs.find(d => new RegExp(kind === "id" ? "gov|id" : "own|proof", "i").test(d.type || d.name || ""));
  return hit ? api.fileUrl(hit.url) : "";
}
const kycItem = v => ({
  id: api.idOf(v),
  name: first(v, "full_name", "landlord_name", "name") || (v.landlord && first(v.landlord, "full_name", "name")) || "Landlord",
  idDoc: docOf(v, "id"), proofDoc: docOf(v, "proof"),
  match: first(v, "name_match", "name_match_score", "name_match_percent")
});
const flagItem = r => ({
  id: api.idOf(r),
  listingId: first(r, "listing_id") || (r.listing && api.idOf(r.listing)),
  title: first(r, "listing_title") || (r.listing && r.listing.title) || "Listing",
  count: first(r, "report_count", "reports_count", "count") || 1,
  reason: first(r, "reason", "description", "message", "details") || "No reason given"
});

/* ---------- Data loading ---------- */
async function loadQueues() {
  state.loading = true; state.error = ""; render();
  const [v, r, l, reviews, tenancies] = await Promise.allSettled([
    api.admin.verifications(), api.admin.reports(), api.admin.listingQueue(),
    api.admin.reviewsQueue(), api.admin.tenanciesQueue()
  ]);
  if ([v, r, l, reviews, tenancies].some(x => x.status === "rejected" && [401, 403].includes(x.reason.status))) return lock("That key was not accepted.");
  state.kyc = v.status === "fulfilled" ? api.asList(v.value, "verifications").filter(pending).map(kycItem) : [];
  state.flags = r.status === "fulfilled" ? api.asList(r.value, "reports").filter(pending).map(flagItem) : [];
  state.listings = l.status === "fulfilled" ? api.asList(l.value, "listings", "items").filter(item => ["pending", "pending_moderation"].includes(String(first(item, "status", "listing_status") || "pending_moderation").toLowerCase())) : [];
  const failed = [v, r, l].find(x => x.status === "rejected");
  if (failed) state.error = failed.reason.message;

  const proofRows = [];
  for (const [result, kind] of [[reviews, "review"], [tenancies, "tenancy"]]) {
    if (result.status === "fulfilled") proofRows.push(...api.asList(result.value, kind === "review" ? "reviews" : "tenancies", "items").map(record => ({ record, kind })));
  }
  state.reviews = proofRows.map(({ record: x, kind }) => {
        const tenancyId = first(x, "tenancy_id") || (x.tenancy && api.idOf(x.tenancy));
        const reviewId = first(x, "review_id") || (x.review && api.idOf(x.review));
        const isTenancy = kind === "tenancy";
        return {
          id: isTenancy ? (tenancyId || api.idOf(x)) : (reviewId || api.idOf(x)),
          tenancyId: isTenancy ? (tenancyId || api.idOf(x)) : null,
          reviewId: isTenancy ? null : (reviewId || api.idOf(x)),
          reviewer: first(x, "reviewer_name") || (x.tenant && first(x.tenant, "name", "full_name")) || "Reviewer",
          property: first(x, "listing_title") || (x.listing && x.listing.title) || "", text: first(x, "text", "body", "comment") || (x.review && first(x.review, "text", "body", "comment")) || ""
        };
      }).filter(x => x.id);
  const failedProof = [reviews, tenancies].find(x => x.status === "rejected");
  state.reviewsNote = failedProof ? failedProof.reason.message : "No review or tenancy items are waiting.";
  state.loading = false; render();
}

function lock(message) {
  api.clearAdminKey(); $("#gateErr").textContent = message || "";
  $("#app").classList.add("hidden"); $("#gate").classList.remove("hidden"); $("#signout").classList.add("hidden");
  state.loading = false;
}
function unlock() {
  $("#gate").classList.add("hidden"); $("#app").classList.remove("hidden"); $("#signout").classList.remove("hidden");
  loadQueues();
}

/* ---------- Views ---------- */
const open = () => ({ kyc: state.kyc.filter(x => !state.done[x.id]).length, proof: state.reviews.length, flags: state.flags.filter(x => !state.done[x.id]).length });

function renderTabs() {
  const n = open();
  const items = [["kyc", "1. Landlord KYC", n.kyc], ["proof", "2. Review Proof", n.proof], ["flags", "3. Fraud Flags", n.flags], ["listings", "4. Listing Actions", state.listings.length]];
  $("#tabs").innerHTML = items.map(([id, label, c]) =>
    `<button class="tab" role="tab" data-tab="${id}" aria-selected="${state.tab === id}">${label} (${c})</button>`).join("");
}

const empty = msg => `<p class="note empty-note">${esc(msg)}</p>`;
const link = (url, label) => url ? `<a class="doclink" href="${esc(url)}" target="_blank" rel="noopener">View ${label} ↗</a>` : `<span class="doclink off">No ${label} on file</span>`;

function kycView(k) {
  const doneState = state.done[k.id];
  const rejecting = state.rejecting === k.id, busy = state.busyId === k.id;
  let actions;
  if (doneState === "approved") actions = `<div class="result ok">${tick}<span>Approved</span></div>`;
  else if (doneState && doneState.startsWith("rejected")) actions = `<div class="result no"><span>Rejected: ${esc(doneState.slice(9))}</span></div>`;
  else actions = `
    <div class="stack">
      <button class="btn btn-soft" data-reject="${esc(k.id)}" aria-expanded="${rejecting}" ${busy ? "disabled" : ""}>Reject with Reason</button>
      <button class="btn btn-green" data-approve="${esc(k.id)}" ${busy ? 'disabled aria-busy="true"' : ""}>${busy ? "Saving…" : "Approve Landlord KYC"}</button>
    </div>
    ${rejecting ? `<div class="reject-panel">
      <label for="reason">Rejection note</label>
      <select id="reason"><option value="">Choose a reason</option>${REJECT_REASONS.map(r => `<option>${esc(r)}</option>`).join("")}</select>
      <p class="err" id="err"></p><button class="btn" data-confirm="${esc(k.id)}" ${busy ? "disabled" : ""}>Confirm Rejection</button></div>` : ""}`;
  const m = k.match != null && k.match !== "" ? `${String(k.match).replace(/%$/, "")}% Match` : "";
  return `<article class="item">
    <p class="who">${esc(k.name)}</p>
    <div class="docs">
      <div class="doc"><h3>Government ID</h3><div class="file">${link(k.idDoc, "ID")}</div></div>
      <div class="doc"><h3>OWNERSHIP PROOF</h3><div class="file">${link(k.proofDoc, "proof")}</div></div>
    </div>
    ${m ? `<div class="match">${tick}<span>Automated Name Match: ${esc(m)}</span></div>` : ""}
    ${state.rowErr[k.id] ? `<p class="err">${esc(state.rowErr[k.id])}</p>` : ""}
    <div class="actions">${actions}</div></article>`;
}

function flagView(f) {
  const d = state.done[f.id], busy = state.busyId === f.id;
  return `<div class="case flag">
    <h2>Flagged Listing: “${esc(f.title)}” (Reported by ${esc(f.count)} ${Number(f.count) === 1 ? "Tenant" : "Tenants"})</h2>
    <p class="reason">Reason: “${esc(f.reason)}”</p>
    ${state.rowErr[f.id] ? `<p class="err">${esc(state.rowErr[f.id])}</p>` : ""}
    ${d ? `<div class="result no" style="margin:0"><span>${esc(d)}</span></div>`
        : `<div class="stack"><button class="btn btn-red" data-ban="${esc(f.id)}" ${busy ? 'disabled aria-busy="true"' : ""}>${busy ? "Saving…" : "Suspend Listing"}</button>
          <button class="btn btn-soft" data-dismiss="${esc(f.id)}" ${busy ? "disabled" : ""}>Dismiss Report</button></div>`}
  </div>`;
}

function listingView(l) {
  const id = api.idOf(l);
  const title = first(l, "title", "listing_title") || "Pending listing";
  const status = first(l, "status") || "pending_moderation";
  return `<article class="item"><h2>${esc(title)}</h2>
    <p class="note">Listing ID: ${esc(id)} · ${esc(status)}</p>
    <div class="stack"><button class="btn btn-green" data-listing-review="approve" data-id="${esc(id)}">Approve</button><button class="btn btn-soft" data-listing-review="reject" data-id="${esc(id)}">Reject</button></div></article>`;
}

function render() {
  if (!api.hasAdminKey()) return;
  renderTabs();
  let html;
  if (state.loading) html = empty("Loading the queue…");
  else {
    const err = state.error ? `<p class="err">${esc(state.error)}</p>` : "";
    if (state.tab === "kyc") html = err + (state.kyc.length ? state.kyc.map(kycView).join("") : empty("No landlord verifications waiting."));
    else if (state.tab === "proof") html = state.reviews.length
      ? state.reviews.map(r => `<div class="case proof"><h2>Reviewer: ${esc(r.reviewer)} (Property: ${esc(r.property)})</h2><p class="quote">“${esc(r.text)}”</p>
          <div class="stack"><button class="btn btn-green" data-proof="approve" data-id="${esc(r.id)}">Approve</button><button class="btn btn-soft" data-proof="reject" data-id="${esc(r.id)}">Reject</button></div></div>`).join("")
      : empty(state.reviewsNote || "No reviews waiting.");
    else if (state.tab === "listings") html = `${err}${state.listingNotice ? `<p class="result ok">${esc(state.listingNotice)}</p>` : ""}${state.listingError ? `<p class="err">${esc(state.listingError)}</p>` : ""}
      ${state.listings.length ? state.listings.map(listingView).join("") : empty("No listings are waiting in the admin queue.")}
      <details class="item"><summary>Review a listing by ID</summary><label for="listingId">Listing ID</label><input id="listingId" type="text" value="${esc(state.listingId)}" autocomplete="off" />
        <label for="listingActionSelect">Action</label><select id="listingActionSelect"><option value="approve">Approve</option><option value="reject">Reject</option></select>
        <button class="btn btn-green" id="applyListingAction" ${state.listingBusy ? "disabled" : ""}>${state.listingBusy ? "Saving…" : "Apply listing action"}</button></details>`;
    else html = err + (state.flags.length ? state.flags.map(flagView).join("") : empty("No flagged listings."));
  }
  $("#panel").innerHTML = html;
}

/* ---------- Metrics ---------- */
async function loadMetrics() {
  state.metricsLoading = true; state.metricsErr = ""; renderMetrics();
  const [analytics, listingCounts] = await Promise.allSettled([api.admin.analytics(), api.admin.listingMetrics()]);
  if ([analytics, listingCounts].some(x => x.status === "rejected" && [401, 403].includes(x.reason.status))) return lock("Admin access was not accepted.");
  if (analytics.status === "fulfilled") state.metrics = analytics.value;
  if (listingCounts.status === "fulfilled") state.listingMetrics = listingCounts.value;
  const failed = [analytics, listingCounts].find(x => x.status === "rejected");
  if (failed && analytics.status === "rejected" && listingCounts.status === "rejected") state.metricsErr = failed.reason.message;
  state.metricsLoading = false; renderMetrics();
}
function renderMetrics() {
  const box = $("#metrics");
  if (state.metricsLoading) return void (box.innerHTML = empty("Loading metrics…"));
  if (state.metricsErr) return void (box.innerHTML = `<p class="err">${esc(state.metricsErr)}</p>`);
  const a = state.metrics || {}, g = (...k) => first(a, ...k) ?? first(a.summary || {}, ...k) ?? first(a.totals || {}, ...k);
  const lm = state.listingMetrics || {}, lg = (...k) => first(lm, ...k) ?? first(lm.counts || {}, ...k) ?? first(lm.by_status || {}, ...k);
  const statusCards = [["Draft", lg("draft", "draft_count")], ["Waiting for admin", lg("pending_moderation", "pending_moderation_count")], ["Live", lg("active", "active_count")], ["Let", lg("rented", "rented_count")], ["Suspended", lg("suspended", "suspended_count")]]
    .filter(([, value]) => value !== undefined && value !== null);
  const pct = v => v == null ? "—" : (Number(v) <= 1 ? (Number(v) * 100).toFixed(1) : Number(v)) + "%";
  const cards = [
    ["North star metric", g("physical_viewings_attended", "viewings_attended", "north_star", "north_star_metric"), "Physical Viewing Attended", false],
    ["Verified live listing", g("verified_live_listings", "live_listings", "active_listings"), "Listings live and verified", false],
    ["Viewing-to-let rate", pct(g("viewing_to_let_rate", "viewing_to_let")), "Viewings that became lettings", false],
    ["Fraud report rate", pct(g("fraud_report_rate", "report_rate", "fraud_rate")), "Reports per live listing", true]
  ];
  const hoods = [].concat(g("neighbourhoods", "by_neighbourhood", "neighbourhood_stats") || []);
  const max = Math.max(1, ...hoods.map(h => Number(first(h, "listings", "listing_count", "count")) || 0));
  const known = cards.some(c => c[1] != null && c[1] !== "—") || hoods.length || statusCards.length;
  if (!known) console.info("Unrecognised /admin/analytics payload:", state.metrics);
  box.innerHTML = `${statusCards.length ? `<h2>Listings by status</h2><div class="cards">${statusCards.map(([label, value]) => `<div class="metric"><h3>${label}</h3><div class="num">${esc(value)}</div></div>`).join("")}</div>` : ""}
    ${known ? "" : '<p class="note">The analytics response has fields this screen doesn’t recognise yet (see the browser console).</p>'}
    <div class="cards">${cards.map(([l, v, s, green]) => `
      <div class="metric"><h3>${l}</h3><div class="num ${green ? "g" : ""}">${esc(v ?? "—")}</div><div class="delta">${s}</div></div>`).join("")}</div>
    <div class="hoods"><h2>Verified Listings &amp; Average Total Move-In Cost by Pilot Neighbourhood</h2>
      ${hoods.length ? hoods.map(h => {
        const n = Number(first(h, "listings", "listing_count", "count")) || 0;
        const name = first(h, "name", "neighbourhood", "neighbourhood_name", "neighbourhood_id");
        const avg = first(h, "avg_move_in_ngn", "avg_total_move_in_ngn", "avg_move_in", "average_move_in");
        return `<div class="hood"><div class="row"><span class="name">${esc(name)}</span>
          <span class="meta">${n} listings • Avg Move-In: <b>${naira(avg)}</b></span></div>
          <div class="track" role="img" aria-label="${esc(name)}: ${n} listings"><div class="fill" data-w="${Math.round(n / max * 100)}"></div></div></div>`;
      }).join("") : empty("No neighbourhood data yet.")}</div>`;
  requestAnimationFrame(() => document.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"));
}

/* ---------- Actions ---------- */
async function approve(id) {
  state.busyId = id; state.rowErr[id] = ""; render();
  try { await api.admin.reviewVerification(id, "approve"); state.done[id] = "approved"; say("Landlord KYC approved"); }
  catch (e) { state.rowErr[id] = e.message; }
  state.busyId = null; render();
}
async function confirmReject(id) {
  const reason = $("#reason").value;
  if (!reason) { $("#err").textContent = "Choose a reason before confirming."; return; }
  state.busyId = id; state.rowErr[id] = ""; render();
  try { await api.admin.reviewVerification(id, "reject", reason); state.done[id] = "rejected: " + reason; state.rejecting = null; say("Landlord KYC rejected"); }
  catch (e) { state.rowErr[id] = e.message; }
  state.busyId = null; render();
}
async function ban(id) {
  const f = state.flags.find(x => x.id === id); if (!f) return;
  state.busyId = id; state.rowErr[id] = ""; render();
  try {
    await api.admin.updateReport(id, "suspend_listing");
    state.done[id] = "Listing suspended"; say("Report action saved; listing suspended");
  } catch (e) { state.rowErr[id] = e.message; }
  state.busyId = null; render();
}

async function dismissReport(id) {
  state.busyId = id; state.rowErr[id] = ""; render();
  try { await api.admin.updateReport(id, "dismiss"); state.done[id] = "Report dismissed"; say("Report dismissed"); }
  catch (e) { state.rowErr[id] = e.message; }
  state.busyId = null; render();
}

async function moderateProof(id, action) {
  const item = state.reviews.find(r => String(r.id) === String(id)); if (!item) return;
  state.busyId = id; state.rowErr[id] = ""; render();
  try {
    if (item.tenancyId) await api.admin.moderateTenancy(item.tenancyId, action);
    if (item.reviewId) await api.admin.moderateReview(item.reviewId, action);
    if (!item.tenancyId && !item.reviewId) throw new Error("This queue item has no tenancy or review ID to moderate.");
    state.done[id] = action; state.reviews = state.reviews.filter(r => String(r.id) !== String(id)); say(`Proof ${action === "approve" ? "approved" : "rejected"}`);
  } catch (e) { state.rowErr[id] = e.message; }
  state.busyId = null; render();
}

async function applyListingAction() {
  const id = state.listingId.trim(), action = $("#listingActionSelect").value;
  if (!id) { state.listingError = "Enter a listing ID."; state.listingNotice = ""; return render(); }
  state.listingBusy = true; state.listingError = ""; state.listingNotice = ""; render();
  try {
    await api.admin.reviewListing(id, action);
    state.listingNotice = `Listing ${action === "approve" ? "approved" : "rejected"}.`;
    say(state.listingNotice);
  } catch (e) { state.listingError = e.message; }
  state.listingBusy = false; render();
}

async function reviewQueuedListing(id, action) {
  if (!id) return;
  state.listingBusy = true; state.listingError = ""; state.listingNotice = ""; render();
  try {
    await api.admin.reviewListing(id, action);
    state.listingNotice = `Listing ${action === "approve" ? "approved" : "rejected"}.`;
    state.listings = state.listings.filter(l => String(api.idOf(l)) !== String(id));
    say(state.listingNotice);
  } catch (e) { state.listingError = e.message; }
  state.listingBusy = false; render();
}

/* ---------- Events ---------- */
document.addEventListener("click", ev => {
  const t = ev.target.closest("button"); if (!t || t.disabled) return;
  const ds = t.dataset;
  if (t.id === "gateGo") tryKey();
  else if (t.id === "applyListingAction") applyListingAction();
  else if (t.id === "signout") lock("");
  else if (ds.view) {
    document.querySelectorAll(".views button").forEach(b => b.setAttribute("aria-selected", b === t));
    $("#queue").classList.toggle("hidden", ds.view !== "queue");
    $("#metrics").classList.toggle("hidden", ds.view !== "metrics");
    if (ds.view === "metrics") loadMetrics();
  }
  else if (ds.tab) { state.tab = ds.tab; render(); }
  else if (ds.approve) approve(ds.approve);
  else if (ds.reject) { state.rejecting = state.rejecting === ds.reject ? null : ds.reject; render(); }
  else if (ds.confirm) confirmReject(ds.confirm);
  else if (ds.ban) ban(ds.ban);
  else if (ds.dismiss) dismissReport(ds.dismiss);
  else if (ds.proof) moderateProof(ds.id, ds.proof);
  else if (ds.listingReview) reviewQueuedListing(ds.id, ds.listingReview);
});
document.addEventListener("input", ev => { if (ev.target.id === "listingId") state.listingId = ev.target.value; });
$("#adminKey").addEventListener("keydown", e => { if (e.key === "Enter") tryKey(); });

async function tryKey() {
  const key = $("#adminKey").value.trim();
  if (!key) { $("#gateErr").textContent = "Enter the admin key."; return; }
  api.setAdminCredential(key); $("#gateErr").textContent = ""; $("#gateGo").disabled = true;
  try { await api.admin.verifications(); $("#adminKey").value = ""; unlock(); }
  catch (e) { api.clearAdminKey(); $("#gateErr").textContent = [401, 403].includes(e.status) ? "Admin token or key was not accepted." : e.message; }
  $("#gateGo").disabled = false;
}

if (api.hasAdminKey()) unlock(); else lock("");
