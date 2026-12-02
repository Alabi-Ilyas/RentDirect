/* ---------- State (swap for fetch() calls when the backend is ready) ---------- */
const state = {
  tab: "kyc",
  kyc:   { name: "BABATUNDE ADEYEMI", match: 100, status: "pending", rejecting: false },
  proof: { reviewer: "Chinedu O.", property: "2-Bed Flat, Yaba",
           text: "Direct landlord without agent wahala. Compound never floods even in July heavy rains...", status: "pending" },
  flag:  { title: "Cheap 2-Bed in Lekki", reports: 2,
           reason: "Agent pretending to be landlord and demanding N10,000 inspection fee.", status: "pending" },
  rejectReasons: [
    "Name on Utility Bill does not match Government ID",
    "Government ID is expired or unreadable",
    "Ownership document is not for this property"
  ],
  metrics: {
    cards: [
      { label: "North star metric",   value: "342",   delta: "Physical Viewing Attended (+28%)", valueGreen: false, deltaDim: false },
      { label: "Verified live listing", value: "128", delta: "Physical Viewing Attended (+28%)", valueGreen: false, deltaDim: true },
      { label: "Viewing-to-let rate", value: "34.5%", delta: "Physical Viewing Attended (+28%)", valueGreen: false, deltaDim: false },
      { label: "North star metric",   value: "0.4%",  delta: "Physical Viewing Attended (+28%)", valueGreen: true,  deltaDim: true }
    ],
    hoods: [
      { name: "Yaba (Sabo / Akoko)",          listings: 54, avg: "N1.65M", pct: 80 },
      { name: "Surulere (Aguda / Bode Thomas)", listings: 46, avg: "N1.20M", pct: 55 },
      { name: "Lekki Phase 1 (Pilot)",        listings: 28, avg: "N1.65M", pct: 40 }
    ]
  }
};

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const tick = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22l9 10L34 6"/></svg>';
const say = msg => { $("#live").textContent = msg; };
const open = n => n.status === "pending" ? 1 : 0;

/* ---------- Tabs ---------- */
function renderTabs() {
  const items = [
    ["kyc",   "1. Landlord KYC",  open(state.kyc)],
    ["proof", "2. Review Proof",  open(state.proof)],
    ["flags", "3. Fraud Flags",   open(state.flag)]
  ];
  $("#tabs").innerHTML = items.map(([id, label, n]) =>
    `<button class="tab" role="tab" data-tab="${id}" aria-selected="${state.tab === id}">${label} (${n})</button>`
  ).join("");
}

/* ---------- Panels ---------- */
function renderKyc() {
  const k = state.kyc;
  let actions;
  if (k.status === "approved") {
    actions = `<div class="result ok">${tick}<span>Approved</span></div>`;
  } else if (k.status === "rejected") {
    actions = `<div class="result no"><span>Rejected: ${k.reasonText}</span></div>`;
  } else {
    actions = `
      <div class="stack">
        <button class="btn btn-soft" id="rejectBtn" aria-expanded="${k.rejecting}">Reject with Reason</button>
        <button class="btn btn-green" id="approveBtn">Approve Landlord KYC</button>
      </div>
      ${k.rejecting ? `
      <div class="reject-panel">
        <label for="reason">Select Rejection Reason:</label>
        <select id="reason">
          <option value="">Choose a reason</option>
          ${state.rejectReasons.map(r => `<option>${r}</option>`).join("")}
        </select>
        <p class="err" id="err"></p>
        <button class="btn" id="confirmReject">Confirm Rejection</button>
      </div>` : ""}`;
  }
  return `
    <div class="docs">
      <div class="doc"><h3>Government ID</h3><div class="file">[NIN Card: ${k.name}]</div></div>
      <div class="doc"><h3>OWNERSHIP PROOF</h3><div class="file">Deed/Utility Bill: ${k.name}</div></div>
    </div>
    <div class="match">${tick}<span>Automated Name Match: ${k.match}% Match</span></div>
    <div class="actions">${actions}</div>`;
}

function renderProof() {
  const p = state.proof;
  return `<div class="case proof">
    <h2>Reviewer: ${p.reviewer} (Property: ${p.property})</h2>
    <p class="quote">“${p.text}”</p>
    ${p.status === "approved"
      ? `<div class="result ok" style="margin:0">${tick}<span>Review published</span></div>`
      : `<button class="btn btn-green" id="publishBtn">Approve &amp; Publish Review</button>`}
  </div>`;
}

function renderFlags() {
  const f = state.flag;
  return `<div class="case flag">
    <h2>Flagged Listing: “${f.title}” (Reported by ${f.reports} Tenants)</h2>
    <p class="reason">Reason: “${f.reason}”</p>
    ${f.status === "banned"
      ? `<div class="result no" style="margin:0"><span>Listing suspended and landlord banned</span></div>`
      : `<button class="btn btn-red" id="banBtn">Suspend Listing &amp; Ban Fraudster</button>`}
  </div>`;
}

function render() {
  renderTabs();
  $("#panel").innerHTML = { kyc: renderKyc, proof: renderProof, flags: renderFlags }[state.tab]();
}

/* ---------- Metrics ---------- */
function renderMetrics() {
  const m = state.metrics;
  $("#metrics").innerHTML = `
    <div class="cards">${m.cards.map(c => `
      <div class="metric">
        <h3>${c.label}</h3>
        <div class="num ${c.valueGreen ? "g" : ""}">${c.value}</div>
        <div class="delta ${c.deltaDim ? "dim" : ""}">${c.delta}</div>
      </div>`).join("")}
    </div>
    <div class="hoods">
      <h2>Verified Listings &amp; Average Total Move-In Cost by Pilot Neighbourhood</h2>
      ${m.hoods.map(h => `
        <div class="hood">
          <div class="row">
            <span class="name">${h.name}</span>
            <span class="meta">${h.listings} listings • Avg Move-In: <b>${h.avg}</b></span>
          </div>
          <div class="track" role="img" aria-label="${h.name}: ${h.listings} listings, average move-in ${h.avg}">
            <div class="fill" data-w="${h.pct}"></div>
          </div>
        </div>`).join("")}
    </div>`;
  requestAnimationFrame(() => document.querySelectorAll(".fill").forEach(f => f.style.width = f.dataset.w + "%"));
}

/* ---------- Events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;

  if (t.dataset.view) {
    document.querySelectorAll(".views button").forEach(b => b.setAttribute("aria-selected", b === t));
    $("#queue").classList.toggle("hidden", t.dataset.view !== "queue");
    $("#metrics").classList.toggle("hidden", t.dataset.view !== "metrics");
    if (t.dataset.view === "metrics") renderMetrics();
    return;
  }
  if (t.dataset.tab) { state.tab = t.dataset.tab; render(); return; }

  switch (t.id) {
    case "approveBtn":    state.kyc.status = "approved"; state.kyc.rejecting = false; say("Landlord KYC approved"); render(); break;
    case "rejectBtn":     state.kyc.rejecting = !state.kyc.rejecting; render(); if (state.kyc.rejecting) $("#reason").focus(); break;
    case "confirmReject": {
      const v = $("#reason").value;
      if (!v) { $("#err").textContent = "Choose a reason before confirming."; return; }
      state.kyc.status = "rejected"; state.kyc.reasonText = v; state.kyc.rejecting = false;
      say("Landlord KYC rejected"); render(); break;
    }
    case "publishBtn":    state.proof.status = "approved"; say("Review published"); render(); break;
    case "banBtn":        state.flag.status = "banned"; say("Listing suspended and landlord banned"); render(); break;
  }
});

render();
