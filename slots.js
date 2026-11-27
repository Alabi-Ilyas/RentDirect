/* ---------- Elements ---------- */
const landlordName = document.getElementById("landlordName");
const slotList = document.getElementById("slotList");
const confirmBtn = document.getElementById("confirmBtn");
const toast = document.getElementById("toast");

/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];

landlordName.textContent = property.landlord;
document.title = `Viewing Slot – ${property.title}`;

/* ---------- State ---------- */
// Start with the slot the user picked before, or the first open slot.
let selectedSlot = property.slots.includes(loadSlot(property.id))
  ? loadSlot(property.id)
  : property.slots[0];

let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3000);
}

/* ---------- Render ---------- */
const clockIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

function render() {
  slotList.innerHTML = property.slots
    .map((slot) => {
      const isSelected = slot === selectedSlot;
      return `
        <button type="button" class="slot ${isSelected ? "selected" : ""}"
                role="radio" aria-checked="${isSelected}" data-slot="${slot}">
          ${clockIcon}
          <span class="slot-time">${slot}</span>
          <span class="slot-state">${isSelected ? "Selected" : "Open"}</span>
        </button>`;
    })
    .join("");
}

/* ---------- Events ---------- */
slotList.addEventListener("click", (event) => {
  const btn = event.target.closest(".slot");
  if (!btn) return;
  selectedSlot = btn.dataset.slot;
  render();
});

confirmBtn.addEventListener("click", () => {
  confirmBtn.disabled = true;
  confirmBtn.textContent = "Sending request...";

  // Replace this timeout with a real API call that books the slot.
  setTimeout(() => {
    console.log("Viewing requested", { propertyId: property.id, slot: selectedSlot });
    saveSlot(property.id, selectedSlot);
    showToast(`Viewing requested for ${selectedSlot}`);

    setTimeout(() => {
      window.location.href = `inspect.html?id=${property.id}`;
    }, 1200);
  }, 900);
});

/* ---------- Init ---------- */
render();