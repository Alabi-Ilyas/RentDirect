/* ---------- State (swap for fetch() calls when the backend is ready) ---------- */
const state = {
  tab: "live",
  step: 1,
  notice: "",
  errors: {},
  kyc: {
    id:    { name: "NIN_Babatunde_Adeyemi.pdf" },
    proof: { name: "NIN_Babatunde_Adeyemi.pdf" }
  },
  draft: {
    title: "", hood: "", photos: [],
    video: { name: "Walkthrough_tour_apartment.mp4 (12.5MB)" },
    costs: { rent: "", service: "", caution: "", legal: "0" },
    none:  { service: false, caution: false },
    slots: [
      { label: "Saturday (10 AM - 2 PM)", on: true },
      { label: "Sundays (2 PM - 5 PM)",   on: true },
      { label: "Wednesday (4 PM - 6 PM)", on: false }
    ]
  },
  requests: [
    { id: 1, name: "Damilola Adewale", flat: ["Newly Renovated", "2-Bedroom Flat"], when: "Sat, Nov 21 • 11:00 AM", secs: 6135,  status: "pending" },
    { id: 2, name: "Ibrahim Musa",     flat: ["Executive Mini-Flat", "1-Bedroom Flat"], when: "Sat, Nov 22 • 2:00 PM", secs: 11700, status: "pending" }
  ],
  props: [
    { id: 1, name: "Spacious 3-Bedroom Flat With BQ", hood: "Ikeja GRA",                 total: 2600000, status: "live" },
    { id: 2, name: "Newly Renovated 2-Bedroom Flat",  hood: "Yaba (Sabo)",               total: 1800000, status: "live" },
    { id: 3, name: "Executive Mini-Flat (1-Bedroom)", hood: "Surulere (Aguda)",          total: 1125000, status: "live" },
    { id: 4, name: "Modern Self-Contain Studio",      hood: "Lekki Phase 1 (Admiralty)", total: 1500000, status: "live" }
  ]
};
const HOODS = ["Yaba (Sabo / Akoko)", "Surulere (Aguda / Bode Thomas)", "Lekki Phase 1 (Pilot)"];
const MIN_PHOTOS = 6, MAX_PHOTOS = 8;

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const naira = n => "₦" + Number(n || 0).toLocaleString("en-NG");
const say = m => { $("#live").textContent = m; };
const hms = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, "0")).join(":");
const err = k => state.errors[k] ? `<p class="err" role="alert">${state.errors[k]}</p>` : "";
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
function viewKyc() {
  const card = (key, icon, title, hint) => `
    <div class="drop">
      <div class="drop-h">${icon}<h3>${title}</h3></div>
      <p class="hint">${hint}</p>
      <label class="file">
        <span>${esc(state.kyc[key].name)}</span><b class="ok">✓ Uploaded</b>
        <input class="vh" type="file" data-kyc="${key}" accept=".pdf,image/*" aria-label="Replace ${title}">
      </label>
    </div>`;
  return `
    <div class="head"><h1>Landlord &amp; Caretaker Verification (KYC)</h1><span class="badge pending">STATUS: PENDING</span></div>
    <p class="lead">Required before publishing listings. Listings remain in Draft until approved by Admin</p>
    <div class="drops">
      ${card("id", icons.doc, "1. Valid Government ID", "NIN Slip, Nigerian Driver’s License, or International Passport")}
      ${card("proof", icons.bld, "2. Proof of Ownership / Caretaker Auth", "Title deed, tenancy agreement or caretaker authorisation letter")}
    </div>
    <button class="btn wide" id="kycNext">Continue to Create Draft Listing →</button>`;
}

/* ---------- Listing wizard ---------- */
function viewStep1() {
  const d = state.draft;
  const tiles = Array.from({ length: Math.max(3, d.photos.length) }, (_, i) => {
    const p = d.photos[i];
    return p
      ? `<div class="tile"><img src="${p.url}" alt="${esc(p.name)}"><button data-rm="${i}" aria-label="Remove ${esc(p.name)}">×</button></div>`
      : `<div class="tile">${icons.img}</div>`;
  }).join("");
  return `
    <div class="head"><h1>Step 1: Property Details &amp; Walkthrough Media</h1><span class="badge draft">Status: <b>DRAFT</b></span></div>
    <div class="cols">
      <div>
        <div class="field"><label for="title">Property Name/Title</label>
          <input type="text" id="title" value="${esc(d.title)}" autocomplete="off">${err("title")}</div>
        <div class="field"><label for="hood">Price Neighbourhood</label>
          <input type="text" id="hood" list="hoods" value="${esc(d.hood)}" autocomplete="off">
          <datalist id="hoods">${HOODS.map(h => `<option value="${h}">`).join("")}</datalist>${err("hood")}</div>
      </div>
      <div class="photos">
        <label class="drop-label">${icons.up}<span><b>Property Photos</b> (${MIN_PHOTOS}-${MAX_PHOTOS} Minimum Uploaded)  ${d.photos.length}/${MAX_PHOTOS}</span>
          <input class="vh" type="file" id="photos" accept="image/*" multiple></label>
        <div class="tiles">${tiles}</div>${err("photos")}
      </div>
    </div>
    <div class="video">
      <h2>Mandatory Walkthrough Video (Essential)</h2>
      <label class="vrow"><span>${d.video ? esc(d.video.name) : "Choose a walkthrough video"}</span>${d.video ? '<span class="chip">100% Ready</span>' : ""}
        <input class="vh" type="file" id="video" accept="video/*"></label>${err("video")}
    </div>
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
    </div>${err("slots")}
    <button class="btn step" id="publish">Publish Listing Live</button>
    <button class="back" id="back">← Back to cost breakdown</button>`;
}

/* ---------- Dashboard ---------- */
function viewDashboard() {
  const reqs = state.requests.map(r => {
    const right = r.status === "pending"
      ? `<div class="rbtns"><button class="rbtn acc" data-acc="${r.id}">Accept</button><button class="rbtn dec" data-dec="${r.id}">Decline</button></div>`
      : `<div class="state ${r.status}">${r.status.toUpperCase()}</div>`;
    return `<div class="req">
      <div><div class="who">${esc(r.name)}</div>
        <div class="what">${esc(r.flat[0])}<br>${esc(r.flat[1])}</div>
        <div class="when">${esc(r.when)}</div>
        ${r.status === "pending" ? `<div class="timer">${icons.clock}<span>Auto-expires in <span data-timer="${r.id}">${hms(r.secs)}</span> if ignored</span></div>` : ""}</div>
      ${right}</div>`;
  }).join("");
  const tabs = ["live", "draft", "let", "suspended"];
  const list = state.props.filter(p => p.status === state.tab);
  const props = list.length ? list.map(p => `
    <div class="prop"><div><h3>${esc(p.name)}</h3><div class="m">${esc(p.hood)}</div><div class="m">Total Move-In: ${naira(p.total)}</div></div>
      ${p.status === "live" ? `<button class="letbtn" data-let="${p.id}">Mark as “Let” (Rented)</button>` : ""}</div>`).join("")
    : `<p class="empty">No ${state.tab} properties yet.</p>`;
  const notice = state.notice ? `<p class="notice" role="status">${esc(state.notice)}</p>` : "";
  return `${notice}
    <section class="panel"><h2>Incoming Viewing Request (Redis Slot-Locked)</h2>
      <div class="reqs">${reqs || '<p class="empty">No viewing requests right now.</p>'}</div></section>
    <section class="panel"><div class="ph"><h2>My Properties</h2>
      <div class="seg" role="tablist" aria-label="Property status">${tabs.map(t =>
        `<button role="tab" data-tab="${t}" aria-selected="${state.tab === t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div>
      <div class="props">${props}</div></section>`;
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
window.addEventListener("hashchange", () => { state.errors = {}; render(); window.scrollTo(0, 0); });

/* ---------- Validation ---------- */
function validateStep1() {
  const d = state.draft, e = {};
  if (!d.title.trim()) e.title = "Enter a property name or title.";
  if (!d.hood.trim()) e.hood = "Enter the neighbourhood.";
  if (d.photos.length < MIN_PHOTOS) e.photos = `Add at least ${MIN_PHOTOS} photos (${d.photos.length} added).`;
  if (!d.video) e.video = "A walkthrough video is required.";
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

/* ---------- Events ---------- */
document.addEventListener("click", ev => {
  const t = ev.target.closest("button"); if (!t) return;
  const d = state.draft, ds = t.dataset;

  if (t.id === "kycNext") { state.step = 1; go("#/listing"); }
  else if (t.id === "next1") { state.errors = validateStep1(); if (Object.keys(state.errors).length) return render(); state.step = 2; render(); window.scrollTo(0, 0); }
  else if (t.id === "next2") { state.errors = validateStep2(); if (Object.keys(state.errors).length) return render(); state.step = 3; render(); window.scrollTo(0, 0); }
  else if (t.id === "back") { state.step--; state.errors = {}; render(); }
  else if (t.id === "publish") {
    if (!d.slots.some(s => s.on)) { state.errors = { slots: "Choose at least one viewing slot." }; return render(); }
    state.props.unshift({ id: Date.now(), name: d.title.trim(), hood: d.hood.trim(), total: total(), status: "live" });
    state.notice = `“${d.title.trim()}” is now live.`; say(state.notice);
    state.draft = { ...d, title: "", hood: "", photos: [], costs: { rent: "", service: "", caution: "", legal: "0" }, none: { service: false, caution: false } };
    state.step = 1; state.tab = "live"; go("#/dashboard");
  }
  else if (ds.rm !== undefined) { d.photos.splice(+ds.rm, 1); render(); }
  else if (ds.acc) { setReq(+ds.acc, "accepted"); }
  else if (ds.dec) { setReq(+ds.dec, "declined"); }
  else if (ds.tab) { state.tab = ds.tab; render(); }
  else if (ds.let) { const p = state.props.find(p => p.id === +ds.let); p.status = "let"; say(`${p.name} marked as let`); render(); }
});

function setReq(id, status) {
  state.requests.find(r => r.id === id).status = status;
  say(`Viewing request ${status}`); render();
}

document.addEventListener("input", ev => {
  const t = ev.target, d = state.draft;
  if (t.id === "title") d.title = t.value;
  else if (t.id === "hood") d.hood = t.value;
  else if (t.dataset.cost) { d.costs[t.dataset.cost] = t.value; $("#total").textContent = naira(total()); }
});

document.addEventListener("change", ev => {
  const t = ev.target, d = state.draft;
  if (t.dataset.kyc && t.files[0]) { state.kyc[t.dataset.kyc].name = t.files[0].name; render(); }
  else if (t.id === "photos") {
    [...t.files].slice(0, MAX_PHOTOS - d.photos.length).forEach(f => d.photos.push({ name: f.name, url: URL.createObjectURL(f) }));
    render();
  }
  else if (t.id === "video" && t.files[0]) {
    d.video = { name: `${t.files[0].name} (${(t.files[0].size / 1048576).toFixed(1)}MB)` }; render();
  }
  else if (t.dataset.none) { d.none[t.dataset.none] = t.checked; render(); }
  else if (t.dataset.slot) { d.slots[+t.dataset.slot].on = t.checked; render(); }
});

/* Countdown: updates the text in place; flips to EXPIRED at zero */
setInterval(() => {
  let expired = false;
  state.requests.forEach(r => {
    if (r.status !== "pending") return;
    r.secs = Math.max(0, r.secs - 1);
    const el = document.querySelector(`[data-timer="${r.id}"]`);
    if (el) el.textContent = hms(r.secs);
    if (r.secs === 0) { r.status = "expired"; expired = true; }
  });
  if (expired && (location.hash === "#/dashboard")) render();
}, 1000);

if (!location.hash) location.hash = "#/kyc"; else render();
