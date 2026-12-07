const table = document.getElementById("compareTable");
const tableWrap = document.getElementById("tableWrap");
const titleEl = document.getElementById("title");
const emptyState = document.getElementById("emptyState");

/* ---------- Which properties to compare ---------- */
function getSelectedIds() {
  const param = new URLSearchParams(window.location.search).get("ids");
  if (param) {
    return param
      .split(",")
      .map(id => id.trim())
      .filter(Boolean)
      .slice(0, 4);
  }
  return (loadLikedIds() || []).map(String).slice(0, 4);
}

const selected = [];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const first = (o, ...keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== "") return o[k]; };
function normalize(raw) {
  const l = raw && (raw.listing || raw) || {}, costs = Array.isArray(l.cost_items) ? l.cost_items : [];
  const amount = (...types) => costs.filter(c => types.includes(String(c.type || "").toLowerCase())).reduce((n, c) => n + (Number(c.amount_ngn) || 0), 0);
  const hood = first(l, "neighbourhood_name", "neighbourhood_id") || (l.neighbourhood && first(l.neighbourhood, "name")) || l.neighbourhood || "Neighbourhood";
  const scores = l.scores || l.ratings || {};
  return { title: first(l, "title") || "Rental listing", area: hood, totalMoveIn: Number(first(l, "total_move_in_cost_ngn")) || amount("annual_rent", "service_charge", "caution_fee", "legal_fee", "agreement_fee"), baseRent: Number(first(l, "annual_rent_ngn")) || amount("annual_rent", "rent"), agencyFee: amount("agency_fee", "legal_fee", "agreement_fee"), flood: first(scores, "flood_safety", "flood"), power: first(scores, "power_supply", "power"), water: first(scores, "water_supply", "water") };
}

/* ---------- Icons ---------- */
const boltIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="#f5b301"/></svg>';
const dropIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C9 7 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-4-8-7-13z" fill="#2da8e0"/></svg>';

/* ---------- Rows ---------- */
const rows = [
  { label: "Total Move-In", cell: (l) => naira(l.totalMoveIn), className: "best" },
  { label: "Base Rent/yr", cell: (l) => naira(l.baseRent) },
  { label: "Legal / Agency", cell: (l) => naira(l.agencyFee) },
  { label: "Flood safety", cell: (l) => l.flood == null ? "Not rated" : `${Number(l.flood).toFixed(1)} / 5.0` },
  {
    label: "Power & Water",
    cell: (l) =>
      `<span class="rating">${boltIcon}${l.power == null ? "—" : Number(l.power).toFixed(1)}<span class="dot">•</span>${dropIcon}${l.water == null ? "—" : Number(l.water).toFixed(1)}</span>`
  }
];

/* ---------- Render ---------- */
function render() {
  if (selected.length < 2) {
    tableWrap.hidden = true;
    emptyState.hidden = false;
    titleEl.textContent = "Compare Properties";
    return;
  }

  titleEl.textContent = `Comparing ${selected.length} Properties`;

  const head = `
    <thead>
      <tr>
        <th scope="col">Metric</th>
        ${selected.map((l) => `<th scope="col">${esc(l.title)}<br>${esc(l.area)}</th>`).join("")}
      </tr>
    </thead>`;

  const body = rows
    .map(
      (row) => `
      <tr>
        <th scope="row">${row.label}</th>
        ${selected
          .map((l) => `<td class="${row.className || ""}">${row.cell(l)}</td>`)
          .join("")}
      </tr>`
    )
    .join("");

  table.innerHTML = head + `<tbody>${body}</tbody>`;
}

async function loadCompare() {
  const ids = getSelectedIds();
  if (ids.length < 2) { emptyState.textContent = "Choose at least 2 live listings to compare."; return render(); }
  emptyState.hidden = false; emptyState.textContent = "Loading listing comparison…";
  try {
    const response = await RD_API.listings.compare(ids);
    selected.push(...RD_API.asList(response, "listings", "items").map(normalize));
    if (selected.length < 2) emptyState.textContent = "The server returned fewer than two listings to compare.";
    render();
  } catch (error) { emptyState.textContent = `Could not compare listings: ${error.message}`; render(); }
}

loadCompare();
