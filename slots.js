/* ---------- Elements ---------- */
const landlordName = document.getElementById("landlordName");
const slotList = document.getElementById("slotList");
const confirmBtn = document.getElementById("confirmBtn");
const lockedPanel = document.getElementById("lockedPanel");
const lockedSlot = document.getElementById("lockedSlot");
const simBtn = document.getElementById("simBtn");
const backLink = document.getElementById("backLink");

/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];

landlordName.textContent = property.landlord;
backLink.href = `property.html?id=${property.id}`;
document.title = `Viewing Slot – ${property.title}`;

/* ---------- State ---------- */
// A saved slot means the request was already confirmed and locked.
const savedSlot = loadSlot(property.id);
let locked = property.slots.includes(savedSlot);
let selectedSlot = locked ? savedSlot : property.slots[0];

/* ---------- Render ---------- */
const clockIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

function render() {
  slotList.innerHTML = property.slots
    .map((slot) => {
      const isSelected = slot === selectedSlot;
      return `
        <button type="button" class="slot ${isSelected ? "selected" : ""}"
                role="radio" aria-checked="${isSelected}" data-slot="${slot}" ${locked ? "disabled" : ""}>
          ${clockIcon}
          <span class="slot-time">${slot}</span>
          <span class="slot-state">${isSelected ? "Selected" : "Open"}</span>
        </button>`;
    })
    .join("");

  confirmBtn.hidden = locked;
  lockedPanel.hidden = !locked;
  lockedSlot.textContent = selectedSlot;
}

/* ---------- Events ---------- */
slotList.addEventListener("click", (event) => {
  const btn = event.target.closest(".slot");
  if (!btn || locked) return;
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
    locked = true;
    render();
  }, 900);
});

simBtn.addEventListener("click", () => {
  window.location.href = `inspect.html?id=${property.id}`;
});

/* ---------- Init ---------- */
render();
