/* ---------- Data (replace with your API / database) ---------- */
// Add an `image` URL to any listing to show a photo in the card header.
const listings = [
  {
    id: 1,
    title: "Newly Renovated 2-Bedroom Flat",
    area: "Yaba (Sabo)",
    totalMoveIn: 1800000,
    baseRent: 1500000,
    flood: 4.8,
    power: 4.2,
    legalFee: 0,
    liked: true,
    pin: { x: 19, y: 58 },
    image: ""
  },
  {
    id: 2,
    title: "Executive Mini-Flat (1-Bedroom)",
    area: "Surulere (Aguda)",
    totalMoveIn: 1125000,
    baseRent: 900000,
    flood: 3.8,
    power: 3.9,
    legalFee: 0,
    liked: false,
    pin: { x: 66, y: 62 },
    image: ""
  },
  {
    id: 3,
    title: "Modern Self-Contain Studio",
    area: "Lekki Phase 1 (Admiralty)",
    totalMoveIn: 1500000,
    baseRent: 1200000,
    flood: 4.1,
    power: 4.5,
    legalFee: 0,
    liked: true,
    pin: { x: 31, y: 92 },
    image: ""
  }
];

/* ---------- Elements ---------- */
const searchInput = document.getElementById("searchInput");
const budgetRange = document.getElementById("budgetRange");
const budgetValue = document.getElementById("budgetValue");
const listView = document.getElementById("listView");
const mapView = document.getElementById("mapView");
const mapCanvas = document.getElementById("mapCanvas");
const emptyState = document.getElementById("emptyState");
const tabList = document.getElementById("tabList");
const tabMap = document.getElementById("tabMap");
const listLabel = document.getElementById("listLabel");
const compareBtn = document.getElementById("compareBtn");
const compareLabel = document.getElementById("compareLabel");
const toast = document.getElementById("toast");

const selectedPin = document.getElementById("selectedPin");
const selectedLabel = document.getElementById("selectedLabel");
const selectedTitle = document.getElementById("selectedTitle");
const selectedTotal = document.getElementById("selectedTotal");
const openBtn = document.getElementById("openBtn");

let currentView = "list";
let selectedId = null;
let toastTimer = null;

/* ---------- Helpers ---------- */
const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2600);
}

function updateSliderFill() {
  const min = Number(budgetRange.min);
  const max = Number(budgetRange.max);
  const pct = ((budgetRange.value - min) / (max - min)) * 100;
  budgetRange.style.setProperty("--pct", pct + "%");
  budgetValue.textContent = naira(budgetRange.value);
}

function getFiltered() {
  const query = searchInput.value.trim().toLowerCase();
  const max = Number(budgetRange.value);
  return listings.filter(
    (l) =>
      l.totalMoveIn <= max &&
      (l.area.toLowerCase().includes(query) || l.title.toLowerCase().includes(query))
  );
}

/* ---------- Icons ---------- */
const shieldIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6l-8-3z"/><polyline points="9 12 11 14 15 10"/></svg>';
const heartIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
const pinIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>';

const mapPinIcon =
  '<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0C5.4 0 0 5.2 0 11.7 0 20 12 30 12 30s12-10 12-18.3C24 5.2 18.6 0 12 0z" fill="#f59a4a"/><circle cx="12" cy="11.5" r="4.2" fill="#fff"/></svg>';

/* ---------- Render ---------- */
function cardHTML(l) {
  const media = l.image ? ` style="background-image:url('${l.image}')"` : "";
  return `
    <article class="card" data-id="${l.id}">
      <div class="card-media"${media}>
        <span class="badge">${shieldIcon} Direct Landlord</span>
        <button type="button" class="heart ${l.liked ? "liked" : ""}" data-action="like"
                aria-pressed="${l.liked}" aria-label="Save ${l.title}">${heartIcon}</button>
      </div>

      <div class="card-body">
        <div>
          <h2 class="card-title">${l.title}</h2>
          <p class="location">${pinIcon}<span>${l.area}</span></p>
          <div class="tags">
            <span class="tag">Dry/No Flood: ${l.flood.toFixed(1)}/5</span>
            <span class="tag">Power: ${l.power.toFixed(1)}/5</span>
          </div>
        </div>

        <div class="price">
          <small>Total Move-In</small>
          <strong class="total">${naira(l.totalMoveIn)}</strong>
          <small>Base: ${naira(l.baseRent)}/yr</small>
          <span class="legal">Legal Fee: ${naira(l.legalFee)}</span>
        </div>
      </div>

      <button type="button" class="card-cta" data-action="inspect">Inspect Full Cost &amp; Book Viewing</button>
    </article>`;
}

function renderMap(items) {
  if (!items.some((l) => l.id === selectedId)) {
    selectedId = items.length ? items[0].id : null;
  }

  mapCanvas.querySelectorAll(".pin").forEach((p) => p.remove());
  mapCanvas.insertAdjacentHTML(
    "beforeend",
    items
      .map(
        (l) => `
      <button type="button" class="pin ${l.id === selectedId ? "selected" : ""}"
              style="left:${l.pin.x}%;top:${l.pin.y}%" data-id="${l.id}" aria-label="${l.title}">
        <span class="pin-price">${naira(l.totalMoveIn)}</span>${mapPinIcon}
      </button>`
      )
      .join("")
  );

  const current = items.find((l) => l.id === selectedId);
  selectedPin.hidden = !current;
  if (current) {
    selectedLabel.textContent = `Selected Pin • ${current.area}`;
    selectedTitle.textContent = current.title;
    selectedTotal.textContent = `Total Move-In: ${naira(current.totalMoveIn)}`;
  }
}

function updateCompare() {
  const count = listings.filter((l) => l.liked).length;
  compareLabel.textContent = `Compare (${count})`;
}

function render() {
  const items = getFiltered();
  listLabel.textContent = `List (${items.length})`;
  listView.innerHTML = items.map(cardHTML).join("");
  renderMap(items);
  emptyState.hidden = items.length > 0;
  listView.hidden = currentView !== "list";
  mapView.hidden = currentView !== "map";
  updateCompare();
}

/* ---------- Events ---------- */
searchInput.addEventListener("input", render);

budgetRange.addEventListener("input", () => {
  updateSliderFill();
  render();
});

function setView(view) {
  currentView = view;
  tabList.classList.toggle("active", view === "list");
  tabMap.classList.toggle("active", view === "map");
  tabList.setAttribute("aria-selected", view === "list");
  tabMap.setAttribute("aria-selected", view === "map");
  render();
}

tabList.addEventListener("click", () => setView("list"));
tabMap.addEventListener("click", () => setView("map"));

listView.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-action]");
  if (!btn) return;

  const id = Number(btn.closest(".card").dataset.id);
  const listing = listings.find((l) => l.id === id);

  if (btn.dataset.action === "like") {
    listing.liked = !listing.liked;
    btn.classList.toggle("liked", listing.liked);
    btn.setAttribute("aria-pressed", listing.liked);
    updateCompare();
  }

  if (btn.dataset.action === "inspect") {
    // Replace with navigation to your listing / booking page, e.g.
    // window.location.href = `listing.html?id=${id}`;
    showToast(`Opening full cost breakdown for "${listing.title}"`);
  }
});

mapCanvas.addEventListener("click", (event) => {
  const pin = event.target.closest(".pin");
  if (!pin) return;
  selectedId = Number(pin.dataset.id);
  renderMap(getFiltered());
});

openBtn.addEventListener("click", () => {
  const listing = listings.find((l) => l.id === selectedId);
  if (!listing) return;
  // Replace with navigation to your listing / booking page, e.g.
  // window.location.href = `listing.html?id=${listing.id}`;
  showToast(`Opening full cost breakdown for "${listing.title}"`);
});

compareBtn.addEventListener("click", () => {
  const picked = listings.filter((l) => l.liked);
  if (picked.length < 2) {
    showToast("Save at least 2 houses (tap the heart) to compare.");
    return;
  }
  // Replace with a real compare page / modal.
  showToast("Comparing: " + picked.map((l) => l.title).join(" vs "));
});

/* ---------- Init ---------- */
updateSliderFill();
render();