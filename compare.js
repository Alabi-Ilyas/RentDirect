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
      .map(Number)
      .filter((n) => !Number.isNaN(n));
  }
  return loadLikedIds() || listings.filter((l) => l.liked).map((l) => l.id);
}

const selected = getSelectedIds()
  .map((id) => listings.find((l) => l.id === id))
  .filter(Boolean);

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
  { label: "Dry / No Flood", cell: (l) => `${l.flood.toFixed(1)} / 5.0` },
  {
    label: "Power & Water",
    cell: (l) =>
      `<span class="rating">${boltIcon}${l.power.toFixed(1)}<span class="dot">•</span>${dropIcon}${l.water.toFixed(1)}</span>`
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
        ${selected.map((l) => `<th scope="col">${l.area}</th>`).join("")}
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

render();
