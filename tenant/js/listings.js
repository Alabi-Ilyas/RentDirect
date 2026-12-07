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
const mapRadius = document.getElementById("mapRadius");
const searchMapArea = document.getElementById("searchMapArea");

let currentView = "list";
let selectedId = null;
let toastTimer = null;
let allListings = [];
let mapListings = [];
let mapLoaded = false;
let mapLoading = false;
let mapError = "";
let leafletMap = null;
let mapMarkers = null;
let page = 0;
let hasMore = false;
let loading = false;
const PAGE_SIZE = 20;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const field = (o, ...keys) => { for (const key of keys) if (o && o[key] != null && o[key] !== "") return o[key]; };

function normalizeListing(raw) {
  const l = raw && (raw.listing || raw) || {};
  const costs = Array.isArray(l.cost_items) ? l.cost_items : [];
  const amount = (...types) => costs.filter(c => types.includes(String(c.type || "").toLowerCase()))
    .reduce((sum, c) => sum + (Number(c.amount_ngn) || 0), 0);
  const areaValue = field(l, "neighbourhood_name") || (l.neighbourhood && field(l.neighbourhood, "name")) || l.neighbourhood || l.neighbourhood_id || "Neighbourhood unavailable";
  const cover = field(l, "cover_image_url") || (Array.isArray(l.images) && l.images[0] && l.images[0].url) || "";
  let image = "";
  if (cover) {
    try { const u = new URL(RD_API.fileUrl(cover)); if (["http:", "https:"].includes(u.protocol)) image = u.href; } catch { /* ignore invalid image URLs */ }
  }
  const rent = Number(field(l, "annual_rent_ngn")) || amount("annual_rent", "rent");
  const total = Number(field(l, "total_move_in_cost_ngn", "total_initial_package_ngn", "total_move_in_ngn")) || amount("annual_rent", "rent", "service_charge", "caution_fee", "legal_fee", "agreement_fee");
  const amenities = l.amenities || {};
  const location = l.location || {};
  const latValue = field(location, "lat") ?? field(l, "lat");
  const lngValue = field(location, "lng") ?? field(l, "lng");
  const lat = Number(latValue), lng = Number(lngValue);
  const tags = [];
  if (amenities.prepaid_meter) tags.push("Prepaid meter");
  if (amenities.water) tags.push("Running water");
  if (amenities.security) tags.push("Security");
  if (amenities.parking) tags.push("Parking");
  return {
    id: String(field(l, "listing_id", "id", "_id") || ""),
    title: field(l, "title") || "Rental listing",
    area: typeof areaValue === "string" ? areaValue : "Neighbourhood unavailable",
    totalMoveIn: total,
    baseRent: rent,
    legalFee: amount("legal_fee", "agreement_fee"),
    tags,
    image,
    verified: Boolean(l.landlord_verified || l.verified_landlord),
    liked: false,
    pin: Number.isFinite(lat) && Number.isFinite(lng) && latValue != null && lngValue != null ? { lat, lng } : null,
    distanceKm: Number.isFinite(Number(l.distance_km)) ? Number(l.distance_km) : null
  };
}

if (window.L) {
  leafletMap = L.map(mapCanvas).setView([6.5, 3.3], 11);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap contributors</a>"
  }).addTo(leafletMap);
  mapMarkers = L.layerGroup().addTo(leafletMap);
} else {
  document.getElementById("mapNotice").textContent = "The map could not load. Check your connection and refresh.";
}

/* ---------- Helpers ---------- */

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
  return allListings.filter(l => l.totalMoveIn <= max &&
    (l.area.toLowerCase().includes(query) || l.title.toLowerCase().includes(query)));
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
  const media = l.image ? `<img class="card-photo" src="${escapeHtml(l.image)}" alt="Photo of ${escapeHtml(l.title)}" loading="lazy">` : "";
  const tags = l.tags.length ? l.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join("") : `<span class="tag">Cost details available</span>`;
  return `
    <article class="card" data-id="${escapeHtml(l.id)}">
      <div class="card-media">${media}
        <span class="badge">${l.verified ? shieldIcon + " Verified Landlord" : "Landlord Listing"}</span>
        <button type="button" class="heart ${l.liked ? "liked" : ""}" data-action="like"
                aria-pressed="${l.liked}" aria-label="Save ${escapeHtml(l.title)}">${heartIcon}</button>
      </div>

      <div class="card-body">
        <div>
          <h2 class="card-title">${escapeHtml(l.title)}</h2>
          <p class="location">${pinIcon}<span>${escapeHtml(l.area)}</span></p>
          <div class="tags">${tags}</div>
        </div>

        <div class="price">
          <small>Total Move-In</small>
          <strong class="total">${naira(l.totalMoveIn)}</strong>
          <small>Annual rent: ${naira(l.baseRent)}/yr</small>
        </div>
      </div>

      <button type="button" class="card-cta" data-action="inspect">Inspect Full Cost &amp; Book Viewing</button>
    </article>`;
}

function renderMap() {
  if (!leafletMap || !mapMarkers) return;
  const query = searchInput.value.trim().toLowerCase(), max = Number(budgetRange.value);
  const mappable = mapListings.filter(l => l.pin && l.totalMoveIn <= max &&
    (l.area.toLowerCase().includes(query) || l.title.toLowerCase().includes(query)));
  const notice = document.getElementById("mapNotice");
  if (notice && !mapLoading) notice.textContent = mapError || (mappable.length ? `${mappable.length} live listing pin${mappable.length === 1 ? "" : "s"}${mappable[0].distanceKm != null ? " · sorted by distance" : ""}.` : (mapLoaded ? "No active listings with map locations match this area." : "Open the map to load active listing pins."));
  if (!mappable.some(l => l.id === selectedId)) selectedId = mappable.length ? mappable[0].id : null;
  mapMarkers.clearLayers();
  mappable.forEach(l => {
    const marker = L.circleMarker([l.pin.lat, l.pin.lng], { radius: l.id === selectedId ? 10 : 7, color: "#fff", weight: 2, fillColor: "#1b7a5a", fillOpacity: 0.95 }).addTo(mapMarkers);
    const distance = l.distanceKm == null ? "" : ` · ${l.distanceKm.toFixed(1)} km away`;
    marker.bindTooltip(`${escapeHtml(l.title)} · ${naira(l.totalMoveIn)}${distance}`);
    marker.on("click", () => { selectedId = l.id; renderMap(); });
  });

  const current = mappable.find((l) => l.id === selectedId);
  selectedPin.hidden = !current;
  if (current) {
    selectedLabel.textContent = `Selected Pin • ${current.area}`;
    selectedTitle.textContent = current.title;
    selectedTotal.textContent = `Total Move-In: ${naira(current.totalMoveIn)}`;
  }
}

async function loadMapListings(query = {}) {
  if (!leafletMap || mapLoading) return;
  mapLoading = true;
  mapError = "";
  document.getElementById("mapNotice").textContent = "Loading live listing pins…";
  searchMapArea.disabled = true;
  try {
    const response = await RD_API.listings.map(query);
    mapListings = RD_API.asList(response, "listings", "pins", "items").map(normalizeListing).filter(l => l.id && l.pin);
    mapLoaded = true;
    selectedId = mapListings[0]?.id || null;
    renderMap();
  } catch (error) {
    mapError = `Could not load map pins: ${error.message}`;
  } finally { mapLoading = false; searchMapArea.disabled = false; renderMap(); }
}

function updateCompare() {
  const count = allListings.filter(l => l.liked).length;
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
  const more = document.getElementById("loadMore");
  if (more) { more.hidden = !hasMore; more.disabled = loading; more.textContent = loading ? "Loading…" : "Load more listings"; }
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
  if (view === "map") {
    setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 50);
    if (!mapLoaded) loadMapListings();
  }
}

tabList.addEventListener("click", () => setView("list"));
tabMap.addEventListener("click", () => setView("map"));

listView.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-action]");
  if (!btn) return;

  const id = btn.closest(".card").dataset.id;
  const listing = allListings.find(l => l.id === id);
  if (!listing) return;

  if (btn.dataset.action === "like") {
    listing.liked = !listing.liked;
    btn.classList.toggle("liked", listing.liked);
    btn.setAttribute("aria-pressed", listing.liked);
    saveLikedIds(allListings.filter(l => l.liked).map(l => l.id));
    updateCompare();
  }

  if (btn.dataset.action === "inspect") {
    window.location.href = `property.html?id=${encodeURIComponent(id)}`;
  }
});

searchMapArea.addEventListener("click", () => {
  if (!leafletMap) return;
  const center = leafletMap.getCenter();
  loadMapListings({ lat: center.lat, lng: center.lng, radius_km: Number(mapRadius.value) });
});

openBtn.addEventListener("click", () => {
  const listing = mapListings.find(l => l.id === selectedId) || allListings.find(l => l.id === selectedId);
  if (!listing) return;
  window.location.href = `property.html?id=${encodeURIComponent(listing.id)}`;
});

compareBtn.addEventListener("click", () => {
  const picked = allListings.filter(l => l.liked);
  if (picked.length < 2) {
    showToast("Save at least 2 houses (tap the heart) to compare.");
    return;
  }
  saveLikedIds(picked.map((l) => l.id));
  window.location.href = `compare.html?ids=${picked.map((l) => l.id).join(",")}`;
});

/* ---------- Load active listings from the public API ---------- */
async function loadListings(nextPage = 1) {
  if (loading) return;
  loading = true;
  const empty = document.getElementById("emptyState");
  const more = document.getElementById("loadMore");
  if (empty && allListings.length === 0) { empty.textContent = "Loading available homes…"; empty.hidden = false; }
  if (more) more.disabled = true;
  try {
    const response = await RD_API.listings.search({ page: nextPage });
    const rows = RD_API.asList(response, "listings", "items").map(normalizeListing).filter(l => l.id);
    const savedLikes = (loadLikedIds() || []).map(String);
    rows.forEach(l => { l.liked = savedLikes.includes(l.id); });
    allListings = nextPage === 1 ? rows : allListings.concat(rows);
    page = nextPage;
    hasMore = rows.length === PAGE_SIZE;
    if (empty) { empty.textContent = rows.length || allListings.length ? "No homes match your search and budget." : "No active listings are available yet."; empty.hidden = allListings.length > 0; }
    render();
  } catch (error) {
    if (empty) { empty.textContent = `Could not load listings: ${error.message}`; empty.hidden = false; }
    if (more) more.hidden = true;
  } finally {
    loading = false;
    render();
  }
}

const loadMore = document.getElementById("loadMore");
if (loadMore) loadMore.addEventListener("click", () => loadListings(page + 1));
updateSliderFill();
render();
loadListings();
