/* Landlord screens. All server calls go through window.RD_API (see ../shared/api.js). */
const C = window.RD_CONFIG, api = window.RD_API;
const MIN_PHOTOS = 1, MAX_PHOTOS = 6, MAX_BYTES = 5 * 1024 * 1024, PHOTO_TYPES = ["image/jpeg", "image/png"];
const MAX_VIDEO_BYTES = 50 * 1024 * 1024, VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

/* The backend has no "my listings" endpoint yet, so this browser remembers the ids of listings
   it created and loads each with GET /listings/{id}. Replace with a real endpoint when it exists. */
const mine = {
  key: "rd_my_listings",
  get() { try { return JSON.parse(localStorage.getItem(this.key) || "[]"); } catch { return []; } },
  add(id) { const a = this.get().filter(x => x !== id); a.unshift(id); try { localStorage.setItem(this.key, JSON.stringify(a)); } catch { /* ignore */ } }
};

const state = {
  tab: "live", step: 1, notice: "", errors: {}, busy: false,
  kyc: { id: null, proof: null, submitted: false, checking: false, checked: false, status: "", verificationId: "", adminNote: "", submittedAt: null, reviewedAt: null, documents: {}, statusError: "" },
  draft: {
    title: "", type: "", hood: "", address: "", photos: [], video: null, videoUrl: null, imageUrls: null,
    costs: { rent: "", service: "", caution: "", legal: "0" },
    none: { service: false, caution: false },
    slots: [
      { label: "Saturday (10 AM - 2 PM)", day: "saturday", start: "10:00", end: "14:00", on: true },
      { label: "Sundays (2 PM - 5 PM)", day: "sunday", start: "14:00", end: "17:00", on: true },
      { label: "Wednesday (4 PM - 6 PM)", day: "wednesday", start: "16:00", end: "18:00", on: false }
    ]
  },
  requests: [], requestsNote: "", props: [], loading: false, loaded: false
};
const HOODS = ["Yaba (Sabo / Akoko)", "Surulere (Aguda / Bode Thomas)", "Lekki Phase 1 (Pilot)"];

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const naira = n => "₦" + Number(n || 0).toLocaleString("en-NG");
const say = m => { $("#live").textContent = m; };
const hms = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, "0")).join(":");
function slotRange(slot) {
  const weekday = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }[slot.day];
  const start = new Date();
  let days = (weekday - start.getDay() + 7) % 7;
  const [sh, sm] = slot.start.split(":").map(Number);
  start.setDate(start.getDate() + days); start.setHours(sh, sm, 0, 0);
  if (start <= new Date()) start.setDate(start.getDate() + 7);
  const end = new Date(start), [eh, em] = slot.end.split(":").map(Number);
  end.setHours(eh, em, 0, 0); if (end <= start) end.setDate(end.getDate() + 1);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
}
const err = k => state.errors[k] ? `<p class="err" role="alert">${esc(state.errors[k])}</p>` : "";
const busyAttr = () => state.busy ? 'disabled aria-busy="true"' : "";
const total = () => {
  const c = state.draft.costs, n = state.draft.none;
  return (+c.rent || 0) + (n.service ? 0 : +c.service || 0) + (n.caution ? 0 : +c.caution || 0) + (+c.legal || 0);
};
const icons = {
  doc:   '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 4h15l8 8v24H9z"/><path d="M24 4v8h8M14 20h13M14 26h13M14 32h8"/></svg>',
  bld:   '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 36V12h12v24M16 36V4h20v32M2 36h36M21 11h4M29 11h4M21 18h4M29 18h4M21 25h4M29 25h4"/></svg>',
  up:    '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 26V6M12 14l8-8 8 8M5 24v10h30V24"/></svg>',
  img:   '<svg viewBox="0 0 60 60" fill="currentColor" aria-hidden="true"><path d="M8 10h44v40H8zM13 15v30l12-14 8 9 6-6 8 11V15z" fill-rule="evenodd"/><circle cx="21" cy="23" r="4"/></svg>',
  clock: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="M16 8v9l-4 4"/></svg>'
};

/* ---------- KYC ---------- */
function applyVerificationStatus(data) {
  const k = state.kyc;
  const status = String(data && data.verification_status || "").toLowerCase();
  k.status = status;
  k.submitted = (Boolean(data && data.has_submitted) || ["pending", "pending_moderation", "approved", "verified"].includes(status)) && status !== "rejected";
  k.verificationId = data && data.verification_id || "";
  k.adminNote = data && data.admin_note || "";
  k.submittedAt = data && data.submitted_at || null;
  k.reviewedAt = data && data.reviewed_at || null;
  k.documents = data && data.documents || {};
  k.checked = true;
  k.statusError = "";
}

async function loadVerificationStatus(force = false) {
  const k = state.kyc;
  if (k.checking || (k.checked && !force)) return;
  k.checking = true;
  k.statusError = "";
  render();
  try { applyVerificationStatus(await api.landlord.myVerification()); }
  catch (e) { k.checked = true; k.statusError = `Could not load verification status: ${e.message}`; }
  finally { k.checking = false; render(); }
}

function viewKyc() {
  const k = state.kyc;
  const card = (key, icon, title, hint) => {
    const f = k[key];
    const remoteUrl = k.documents && (key === "id" ? k.documents.gov_id_url : k.documents.ownership_proof_url);
    const docLink = remoteUrl ? `<a href="${esc(api.fileUrl(remoteUrl))}" target="_blank" rel="noopener">View submitted document</a>` : "";
    const label = k.submitted ? "✓ Submitted" : f ? "✓ Selected" : "Choose file";
    return `<div class="drop">
      <div class="drop-h">${icon}<h3>${title}</h3></div>
      <p class="hint">${hint}</p>
      <label class="file"><span>${f ? esc(f.name) : "No file chosen"}</span><b class="${f || k.submitted ? "ok" : "muted"}">${label}</b>
        <input class="vh" type="file" data-kyc="${key}" accept=".pdf,image/jpeg,image/png" aria-label="Choose ${title}" ${k.submitted || k.checking ? "disabled" : ""}></label>${docLink ? `<p class="hint">${docLink}</p>` : ""}
    </div>`;
  };
  const status = k.checking ? "CHECKING…" : ({ approved: "APPROVED", verified: "APPROVED", rejected: "REJECTED", pending: "PENDING", pending_moderation: "PENDING" }[k.status] || (k.submitted ? "PENDING" : "NOT SUBMITTED"));
  const statusClass = ["approved", "verified"].includes(k.status) ? "approved" : k.status === "rejected" ? "rejected" : "pending";
  const note = k.statusError ? `<p class="err" role="alert">${esc(k.statusError)}</p>`
    : k.adminNote ? `<p class="err">Admin note: ${esc(k.adminNote)}</p>`
    : k.status === "rejected" ? `<p class="err">Your verification was rejected. Upload both documents again to resubmit.</p>`
    : k.submittedAt ? `<p class="hint">Submitted ${esc(new Date(k.submittedAt).toLocaleString())}${k.reviewedAt ? ` · Reviewed ${esc(new Date(k.reviewedAt).toLocaleString())}` : ""}</p>` : "";
  return `
    <div class="head"><h1>Landlord &amp; Caretaker Verification (KYC)</h1><span class="badge ${statusClass}">STATUS: ${status}</span></div>
    <p class="lead">Required before publishing listings. Listings remain in Draft until approved by Admin</p>
    <div class="drops">
      ${card("id", icons.doc, "1. Valid Government ID", "NIN Slip, Nigerian Driver’s License, or International Passport")}
      ${card("proof", icons.bld, "2. Proof of Ownership / Caretaker Auth", "Title deed, tenancy agreement or caretaker authorisation letter")}
    </div>
    ${note}${err("kyc")}
    <button class="btn wide" id="kycNext" ${busyAttr() || k.checking ? "disabled" : ""}>${k.checking ? "Checking verification status…" : state.busy ? "Uploading…" : k.submitted ? "Continue to Create Draft Listing →" : k.status === "rejected" ? "Resubmit Verification & Continue →" : "Continue to Create Draft Listing →"}</button>`;
}

/* ---------- Listing wizard ---------- */
function viewStep1() {
  const d = state.draft;
  const tiles = Array.from({ length: Math.max(3, d.photos.length) }, (_, i) => {
    const p = d.photos[i];
    return p
      ? `<div class="tile"><img src="${p.url}" alt="${esc(p.file.name)}"><button data-rm="${i}" aria-label="Remove ${esc(p.file.name)}">×</button></div>`
      : `<div class="tile">${icons.img}</div>`;
  }).join("");
  const video = C.FEATURES.videoUpload
    ? `<label class="vrow"><span>${d.video ? esc(d.video.name) : "Choose a walkthrough video"}</span>${d.video ? '<span class="chip">Ready</span>' : ""}
        <input class="vh" type="file" id="video" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"></label>
       <p class="note">MP4, MOV or WebM; maximum 50 MB.</p>${err("video")}`
    : `<div class="vrow muted-row"><span>Walkthrough video</span><span class="chip soon">Coming soon</span></div>
       <p class="note">Video upload isn’t available on the server yet, so it isn’t required for now.</p>`;
  return `
    <div class="head"><h1>Step 1: Property Details &amp; Walkthrough Media</h1><span class="badge draft">Status: <b>DRAFT</b></span></div>
    <div class="cols">
      <div>
        <div class="field"><label for="title">Property Name/Title</label>
          <input type="text" id="title" value="${esc(d.title)}" autocomplete="off">${err("title")}</div>
        <div class="field"><label for="type">Property Type</label>
          <select id="type"><option value="">Choose a type</option>${C.PROPERTY_TYPES.map(([v, l]) => `<option value="${v}" ${d.type === v ? "selected" : ""}>${l}</option>`).join("")}</select>${err("type")}</div>
        <div class="field"><label for="hood">Price Neighbourhood</label>
          <input type="text" id="hood" list="hoods" value="${esc(d.hood)}" autocomplete="off">
          <datalist id="hoods">${HOODS.map(h => `<option value="${h}">`).join("")}</datalist>${err("hood")}</div>
        <div class="field"><label for="address">Street Address</label>
          <input type="text" id="address" value="${esc(d.address)}" autocomplete="off">${err("address")}</div>
      </div>
      <div class="photos">
        <label class="drop-label">${icons.up}<span><b>Property Photos</b> (JPEG or PNG, up to ${MAX_PHOTOS})  ${d.photos.length}/${MAX_PHOTOS}</span>
          <input class="vh" type="file" id="photos" accept="image/jpeg,image/png" multiple></label>
        <div class="tiles">${tiles}</div>${err("photos")}
      </div>
    </div>
    <div class="video"><h2>Mandatory Walkthrough Video (Essential)</h2>${video}</div>
    <button class="btn step" id="next1">Next: Mandatory Cost Breakdown →</button>`;
}

function viewStep2() {
  const d = state.draft;
  const row = (key, n, label, hasNone) => `
    <div class="cost">
      <div class="cost-h"><label for="c-${key}">${n}. ${label}</label>
        ${hasNone ? `<label class="none"><input type="checkbox" data-none="${key}" ${d.none[key] ? "checked" : ""}>N0 / None</label>` : ""}</div>
      <input type="number" min="0" inputmode="numeric" id="c-${key}" data-cost="${key}" value="${d.none[key] ? 0 : esc(d.costs[key])}" ${d.none[key] ? "disabled" : ""}>
      ${err(key)}
    </div>`;
  return `
    <div class="head"><h1>Step 2: Mandatory Transparent Cost Breakdown</h1><span class="badge draft">Status: <b>DRAFT</b></span></div>
    <p class="lead">To eliminate hidden agent surprises, every move-in fee must be declared or explicitly marked N0</p>
    <div class="costs">
      ${row("rent", 1, "Annual Rent (N)", false)}
      ${row("service", 2, "Service Charge (N)", true)}
      ${row("caution", 3, "Refundable Caution Deposit (N)", true)}
      ${row("legal", 4, "Legal / Agreement Fee (N)", false)}
    </div>
    <div class="total"><span>Total move-in cost</span><b id="total">${naira(total())}</b></div>
    <button class="btn step" id="next2">💾 Save &amp; Set Viewing Slots →</button>
    <button class="back" id="back">← Back to property details</button>`;
}

function viewStep3() {
  return `
    <div class="head"><h1>Step 3: Set Physical Viewing Slots</h1><span class="badge kyc">KYC: APPROVED</span></div>
    <p class="lead">Tenants can only book times you mark available. Redis prevents double-booking</p>
    <div class="slots">${state.draft.slots.map((s, i) => `
      <label class="slot ${s.on ? "on" : ""}"><input type="checkbox" data-slot="${i}" ${s.on ? "checked" : ""}>${s.label}</label>`).join("")}
    </div>${err("slots")}${err("publish")}
    <button class="btn step" id="publish" ${busyAttr()}>${state.busy ? "Publishing…" : "Publish Listing Live"}</button>
    <button class="back" id="back" ${busyAttr()}>← Back to cost breakdown</button>`;
}

/* ---------- Dashboard ---------- */
const tabOf = s => ({ active: "live", booked: "live", pending_moderation: "pending", draft: "draft", rented: "let", suspended: "suspended" }[s] || "draft");

function viewDashboard() {
  const reqs = state.requests.map(r => {
    const right = r.status === "pending"
      ? `<div class="rbtns"><button class="rbtn acc" data-acc="${esc(r.id)}">Accept</button><button class="rbtn dec" data-dec="${esc(r.id)}">Decline</button></div>`
      : `<div class="state ${r.status}">${r.status.toUpperCase()}</div>`;
    return `<div class="req">
      <div><div class="who">${esc(r.name)}</div><div class="what">${esc(r.flat)}</div><div class="when">${esc(r.when)}</div>
        ${r.status === "pending" && r.secs != null ? `<div class="timer">${icons.clock}<span>Auto-expires in <span data-timer="${esc(r.id)}">${hms(r.secs)}</span> if ignored</span></div>` : ""}</div>
      ${right}</div>`;
  }).join("");
  const reqBody = reqs || `<p class="empty">${esc(state.requestsNote || "No viewing requests right now.")}</p>`;

  const tabs = ["live", "draft", "pending", "let", "suspended"];
  const tabLabels = { live: "Live", draft: "Draft", pending: "Waiting for Admin", let: "Let", suspended: "Suspended" };
  const list = state.props.filter(p => tabOf(p.status) === state.tab);
  const emptyText = {
    live: "No live properties yet. A listing goes live once admin approves it.",
    draft: "No saved drafts.", pending: "No listings waiting for admin review.", let: "No rented properties yet.", suspended: "No suspended properties."
  }[state.tab];
  const props = state.loading ? '<p class="empty">Loading your properties…</p>'
    : list.length ? list.map(p => `
    <div class="prop"><div><h3>${esc(p.name)}</h3><div class="m">${esc(p.hood)}</div><div class="m">Listing ID: ${esc(p.id)}</div><div class="m">Total Move-In: ${naira(p.total)}</div></div>
      ${tabOf(p.status) === "live" ? `<button class="letbtn" data-let="${esc(p.id)}" ${busyAttr()}>Mark as “Let” (Rented)</button>` : ""}</div>`).join("")
    : `<p class="empty">${emptyText}</p>`;
  const notice = state.notice ? `<p class="notice" role="status">${esc(state.notice)}</p>` : "";
  return `${notice}${err("dash")}
    <section class="panel"><h2>Incoming Viewing Request (Redis Slot-Locked)</h2><div class="reqs">${reqBody}</div></section>
    <section class="panel"><div class="ph"><h2>My Properties</h2>
      <div class="seg" role="tablist" aria-label="Property status">${tabs.map(t =>
        `<button role="tab" data-tab="${t}" aria-selected="${state.tab === t}">${tabLabels[t]}</button>`).join("")}</div></div>
      <div class="props">${props}</div></section>`;
}

async function loadDashboard() {
  state.loading = true; state.loaded = true; render();
  try {
    const statuses = [state.tab === "live" ? "active" : state.tab === "draft" ? "draft" : state.tab === "pending" ? "pending_moderation" : state.tab === "let" ? "rented" : "suspended"];
    const groups = await Promise.all(statuses.map(status => api.listings.mine(status)));
    const rows = groups.flatMap(group => api.asList(group, "listings", "items"));
    state.props = rows.map(row => api.normalize.listing(row)).filter(p => p.id);
  } catch (e) {
    state.props = [];
    state.errors.dash = `Could not load your listings: ${e.message}`;
  }

  const path = C.ENDPOINTS.landlordBookings;
  if (!path) {
    state.requests = [];
    state.requestsNote = "Viewing requests will appear here once the server provides a list endpoint.";
  } else {
    try {
    const rows = api.asList(await api.request(path), "bookings");
      state.requests = rows.map(b => ({
        id: api.idOf(b), status: "pending",
        name: b.tenant_name || (b.tenant && b.tenant.name) || "Tenant",
        flat: b.listing_title || (b.listing && b.listing.title) || "",
        when: b.slot_label || b.scheduled_at || "",
        secs: b.expires_at ? Math.max(0, Math.floor((new Date(b.expires_at) - Date.now()) / 1000)) : null
      }));
      state.requestsNote = "";
    } catch (e) { state.requests = []; state.requestsNote = e.message; }
  }
  state.loading = false; render();
}

/* ---------- Router ---------- */
function render() {
  const route = (location.hash.replace("#/", "") || "kyc");
  document.querySelectorAll("[data-nav]").forEach(a => a.dataset.nav === route ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const views = { kyc: viewKyc, listing: () => [viewStep1, viewStep2, viewStep3][state.step - 1](), dashboard: viewDashboard };
  const app = $("#app");
  const key = route + (route === "listing" ? state.step : "");
  app.innerHTML = (views[route] || viewKyc)();
  if (key !== render.last) { render.last = key; app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); }
}
const go = h => { if (location.hash === h) render(); else location.hash = h; };
window.addEventListener("hashchange", () => {
  state.errors = {}; window.scrollTo(0, 0);
  if (location.hash === "#/dashboard" && !state.loading) loadDashboard(); else render();
  if (location.hash === "#/kyc") loadVerificationStatus();
});

/* ---------- Validation ---------- */
function validateStep1() {
  const d = state.draft, e = {};
  if (!d.title.trim()) e.title = "Enter a property name or title.";
  if (!d.type) e.type = "Choose a property type.";
  if (!d.hood.trim()) e.hood = "Enter the neighbourhood.";
  if (!d.address.trim()) e.address = "Enter the street address.";
  if (d.photos.length < MIN_PHOTOS) e.photos = `Add at least ${MIN_PHOTOS} photo${MIN_PHOTOS > 1 ? "s" : ""}.`;
  if (C.FEATURES.videoUpload && !d.video) e.video = "A walkthrough video is required.";
  if (d.video && !VIDEO_TYPES.includes(d.video.type)) e.video = "Choose an MP4, MOV or WebM video.";
  if (d.video && d.video.size > MAX_VIDEO_BYTES) e.video = "Video must be 50 MB or smaller.";
  return e;
}
function validateStep2() {
  const d = state.draft, e = {};
  const need = { rent: 1, service: !d.none.service, caution: !d.none.caution, legal: 1 };
  Object.keys(need).forEach(k => {
    if (need[k] && (d.costs[k] === "" || +d.costs[k] < 0)) e[k] = "Enter an amount, or mark N0 / None.";
  });
  if (!e.rent && +d.costs.rent <= 0) e.rent = "Annual rent must be more than 0.";
  return e;
}

/* ---------- Server actions ---------- */
async function submitKyc() {
  const k = state.kyc;
  if (k.submitted) { state.step = 1; return go("#/listing"); }
  if (!k.id || !k.proof) { state.errors = { kyc: "Choose both documents before continuing." }; return render(); }
  state.busy = true; state.errors = {}; render();
  try {
    await api.landlord.submitVerification({ govId: k.id, ownershipProof: k.proof });
    k.submitted = true; k.status = "pending"; k.adminNote = ""; k.submittedAt = new Date().toISOString(); k.statusError = ""; k.checked = true;
    try { applyVerificationStatus(await api.landlord.myVerification()); } catch { /* Keep the successful submission state if status refresh is unavailable. */ }
    say("Documents submitted for review");
    state.busy = false; state.step = 1; go("#/listing");
  } catch (e) { state.busy = false; state.errors = { kyc: e.message }; render(); }
}

async function publish() {
  const d = state.draft;
  if (!d.slots.some(s => s.on)) { state.errors = { slots: "Choose at least one viewing slot." }; return render(); }
  state.busy = true; state.errors = {}; render();
  try {
    if (!d.imageUrls) {
      const up = await api.uploads.listingImages(d.photos.map(p => p.file));
      d.imageUrls = api.asList(up, "images").map(i => ({ url: i.url }));
    }
    if (d.video && !d.videoUrl) {
      const uploaded = await api.uploads.walkthroughVideo(d.video);
      d.videoUrl = uploaded && uploaded.video && uploaded.video.url || uploaded && uploaded.url;
      if (!d.videoUrl) throw new Error("Video uploaded, but the server did not return data.video.url.");
    }
    const cost = (type, amount) => ({ type, amount_ngn: Number(amount) });
    const items = [cost("annual_rent", d.costs.rent)];
    if (!d.none.service && +d.costs.service > 0) items.push(cost("service_charge", d.costs.service));
    if (!d.none.caution && +d.costs.caution > 0) items.push(cost("caution_fee", d.costs.caution));
    if (+d.costs.legal > 0) items.push(cost("legal_fee", d.costs.legal));

    const created = await api.listings.create({
      title: d.title.trim(), property_type: d.type, neighbourhood_id: d.hood.trim(),
      address_text: d.address.trim(), cost_items: items, images: d.imageUrls, status: "draft",
      ...(d.videoUrl ? { video_url: d.videoUrl } : {})
    });
    const id = api.idOf(created && created.listing || created);
    if (id) mine.add(id);

    let warn = "";
    if (id) {
      try {
        await api.listings.submit(id);
      } catch (e) { warn = ` The listing was saved as a draft but could not be submitted for review: ${e.message}`; }
      try { await api.slots.create(id, d.slots.filter(s => s.on).map(slotRange)); }
      catch (e) { warn += ` Viewing slots were not saved: ${e.message}`; }
    }
    state.notice = `“${d.title.trim()}” was submitted for admin review.${warn}`; say(state.notice);
    state.draft = { ...d, title: "", type: "", hood: "", address: "", photos: [], imageUrls: null, video: null,
      costs: { rent: "", service: "", caution: "", legal: "0" }, none: { service: false, caution: false } };
    state.busy = false; state.step = 1; state.tab = "pending"; state.loaded = false;
    if (location.hash === "#/dashboard") loadDashboard(); else go("#/dashboard");
  } catch (e) { state.busy = false; state.errors = { publish: e.message }; render(); }
}

async function markLet(id) {
  const p = state.props.find(p => String(p.id) === String(id)); if (!p) return;
  state.busy = true; render();
  try { await api.listings.setStatus(id, "rented"); p.status = "rented"; state.notice = ""; say(`${p.name} marked as let`); }
  catch (e) { state.errors = { dash: e.message }; }
  state.busy = false; render();
}

async function answerRequest(id, accept) {
  const r = state.requests.find(r => String(r.id) === String(id)); if (!r) return;
  try { await api.bookings.update(id, accept ? "confirm" : "decline"); r.status = accept ? "accepted" : "declined"; say(`Viewing request ${r.status}`); }
  catch (e) { state.errors = { dash: e.message }; }
  render();
}

/* ---------- Events ---------- */
document.addEventListener("click", ev => {
  const t = ev.target.closest("button"); if (!t || t.disabled) return;
  const d = state.draft, ds = t.dataset;
  if (t.id === "kycNext") submitKyc();
  else if (t.id === "next1") { state.errors = validateStep1(); if (Object.keys(state.errors).length) return render(); state.step = 2; render(); window.scrollTo(0, 0); }
  else if (t.id === "next2") { state.errors = validateStep2(); if (Object.keys(state.errors).length) return render(); state.step = 3; render(); window.scrollTo(0, 0); }
  else if (t.id === "back") { state.step--; state.errors = {}; render(); }
  else if (t.id === "publish") publish();
  else if (ds.rm !== undefined) { URL.revokeObjectURL(d.photos[+ds.rm].url); d.photos.splice(+ds.rm, 1); d.imageUrls = null; render(); }
  else if (ds.acc) answerRequest(ds.acc, true);
  else if (ds.dec) answerRequest(ds.dec, false);
  else if (ds.tab) { state.tab = ds.tab; loadDashboard(); }
  else if (ds.let) markLet(ds.let);
});

document.addEventListener("input", ev => {
  const t = ev.target, d = state.draft;
  if (t.id === "title") d.title = t.value;
  else if (t.id === "hood") d.hood = t.value;
  else if (t.id === "address") d.address = t.value;
  else if (t.dataset.cost) { d.costs[t.dataset.cost] = t.value; $("#total").textContent = naira(total()); }
});

document.addEventListener("change", ev => {
  const t = ev.target, d = state.draft;
  if (t.dataset.kyc && t.files[0]) { state.kyc[t.dataset.kyc] = t.files[0]; state.errors = {}; render(); }
  else if (t.id === "type") d.type = t.value;
  else if (t.id === "photos") {
    const problems = [];
    [...t.files].forEach(f => {
      if (d.photos.length >= MAX_PHOTOS) { problems.push(`Only ${MAX_PHOTOS} photos are allowed.`); return; }
      if (!PHOTO_TYPES.includes(f.type)) { problems.push(`${f.name}: only JPEG and PNG are allowed.`); return; }
      if (f.size > MAX_BYTES) { problems.push(`${f.name}: larger than 5MB.`); return; }
      d.photos.push({ file: f, url: URL.createObjectURL(f) });
    });
    d.imageUrls = null; state.errors = problems.length ? { photos: [...new Set(problems)].join(" ") } : {};
    render();
  }
  else if (t.id === "video" && t.files[0]) {
    const f = t.files[0];
    if (!VIDEO_TYPES.includes(f.type)) { state.errors = { video: "Choose an MP4, MOV or WebM video." }; return render(); }
    if (f.size > MAX_VIDEO_BYTES) { state.errors = { video: "Video must be 50 MB or smaller." }; return render(); }
    d.video = f; d.videoUrl = null; state.errors = {}; render();
  }
  else if (t.dataset.none) { d.none[t.dataset.none] = t.checked; render(); }
  else if (t.dataset.slot) { d.slots[+t.dataset.slot].on = t.checked; render(); }
});

/* Countdown for requests that carry an expiry: updates text in place, flips to EXPIRED at zero */
setInterval(() => {
  let expired = false;
  state.requests.forEach(r => {
    if (r.status !== "pending" || r.secs == null) return;
    r.secs = Math.max(0, r.secs - 1);
    const el = document.querySelector(`[data-timer="${r.id}"]`);
    if (el) el.textContent = hms(r.secs);
    if (r.secs === 0) { r.status = "expired"; expired = true; }
  });
  if (expired && location.hash === "#/dashboard") render();
}, 1000);

if (!location.hash) location.hash = "#/kyc";
else if (location.hash === "#/dashboard") loadDashboard();
else render();
if (!location.hash || location.hash === "#/kyc") loadVerificationStatus();
