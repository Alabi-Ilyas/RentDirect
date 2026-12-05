/* ---------- Elements ---------- */
const landlordName = document.getElementById("landlordName");
const slotList = document.getElementById("slotList");
const confirmBtn = document.getElementById("confirmBtn");
const lockedPanel = document.getElementById("lockedPanel");
const lockedSlot = document.getElementById("lockedSlot");
const backLink = document.getElementById("backLink");

const idParam = new URLSearchParams(window.location.search).get("id");
const slotsMessage = document.getElementById("slotsMessage");
const tenantNote = document.getElementById("tenantNote");
let propertyTitle = "Property";
let slots = [];
let selectedSlotId = null;
let busy = false;
let locked = false;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const first = (o, ...keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== "") return o[k]; };
backLink.href = `property.html?id=${encodeURIComponent(idParam || "")}`;

/* ---------- Render ---------- */
const clockIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

function render() {
  slotList.innerHTML = slots
    .map(slot => {
      const isSelected = slot.id === selectedSlotId;
      return `
        <button type="button" class="slot ${isSelected ? "selected" : ""}"
                role="radio" aria-checked="${isSelected}" data-slot="${esc(slot.id)}" ${locked || busy || !slot.id ? "disabled" : ""}>
          ${clockIcon}
          <span class="slot-time">${esc(slot.label)}</span>
          <span class="slot-state">${isSelected ? "Selected" : "Available"}</span>
        </button>`;
    })
    .join("");

  confirmBtn.hidden = locked || !slots.length;
  confirmBtn.disabled = busy || !selectedSlotId;
  confirmBtn.textContent = busy ? "Sending request…" : "Confirm Viewing Request";
  lockedPanel.hidden = !locked;
  lockedSlot.textContent = slots.find(s => s.id === selectedSlotId)?.label || "your selected time";
}

function showMessage(message, isError = false) {
  slotsMessage.textContent = message;
  slotsMessage.hidden = !message;
  slotsMessage.classList.toggle("error", isError);
}

/* ---------- Events ---------- */
slotList.addEventListener("click", (event) => {
  const btn = event.target.closest(".slot");
  if (!btn || locked || busy) return;
  selectedSlotId = btn.dataset.slot;
  render();
});

confirmBtn.addEventListener("click", async () => {
  if (!idParam || !selectedSlotId || busy) return;
  busy = true; showMessage(""); render();
  try {
    await RD_API.bookings.create({ listing_id: idParam, slot_id: selectedSlotId, tenant_note: tenantNote.value.trim() });
    locked = true;
    showMessage("Viewing request sent. It is waiting for landlord confirmation.");
  } catch (error) {
    const message = error.status === 401 || error.status === 403
      ? "Sign in with a connected tenant account before booking a viewing."
      : error.message;
    showMessage(message, true);
  } finally { busy = false; render(); }
});

async function loadSlots() {
  if (!idParam) { showMessage("No listing was selected.", true); return; }
  slotList.textContent = "Loading available viewing times…";
  try {
    const [listingResponse, slotResponse] = await Promise.all([RD_API.listings.get(idParam), RD_API.slots.list(idParam)]);
    const listing = listingResponse && (listingResponse.listing || listingResponse);
    propertyTitle = first(listing, "title") || propertyTitle;
    landlordName.textContent = first(listing, "landlord_name", "owner_name") || (listing && listing.landlord && first(listing.landlord, "name", "full_name")) || "the landlord";
    document.title = `Viewing Slot – ${propertyTitle}`;
    const rows = RD_API.asList(slotResponse, "slots", "items");
    slots = rows.map(raw => ({
      id: String(first(raw, "slot_id", "id", "_id") || ""),
      label: first(raw, "slot_label", "label", "scheduled_at", "starts_at") || [raw.day, raw.start_time, raw.end_time].filter(Boolean).join(" · ")
    })).filter(slot => slot.label);
    if (!slots.length) showMessage("No available viewing times were returned for this listing.");
    else if (slots.some(slot => !slot.id)) showMessage("The slot response does not include slot IDs, which the booking endpoint requires.", true);
    selectedSlotId = slots.find(slot => slot.id)?.id || null;
    render();
  } catch (error) {
    slotList.replaceChildren();
    showMessage(`Could not load viewing times: ${error.message}`, true);
  }
}

loadSlots();
