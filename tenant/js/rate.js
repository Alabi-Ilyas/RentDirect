/* ---------- Elements ---------- */
const slidersEl = document.getElementById("sliders");
const rateForm = document.getElementById("rateForm");
const comment = document.getElementById("comment");
const submitBtn = document.getElementById("submitBtn");
const backLink = document.getElementById("backLink");
const toast = document.getElementById("toast");

/* ---------- Which property ---------- */
const query = new URLSearchParams(window.location.search);
const idParam = query.get("id") || "";
document.getElementById("tenancyId").value = query.get("tenancy_id") || "";
backLink.href = `verify.html?id=${encodeURIComponent(idParam)}`;
document.title = "Submit a verified tenant review";

/* ---------- Criteria ---------- */
const criteria = [
  { key: "property_condition", label: "1. Property Condition", start: 3 },
  { key: "landlord_responsiveness", label: "2. Landlord Responsiveness & Fairness", start: 3 },
  { key: "water_supply", label: "3. Water Supply Reliability", start: 3 },
  { key: "power_supply", label: "4. Power Supply (NEPA / Band)", start: 3 },
  { key: "security", label: "5. Neighborhood Security", start: 3 },
  { key: "flood_safety", label: "6. Flooding Safety (Completely Dry)", start: 3 }
];

slidersEl.innerHTML = criteria
  .map(
    (c) => `
    <div class="slider-row">
      <div class="slider-top"><label for="r-${c.key}">${c.label}</label><span class="val" id="v-${c.key}">${c.start}/5</span></div>
      <input type="range" id="r-${c.key}" name="${c.key}" min="1" max="5" step="1" value="${c.start}" />
    </div>`
  )
  .join("");

function paint(input) {
  const pct = ((input.value - 1) / 4) * 100;
  input.style.setProperty("--pct", pct + "%");
  document.getElementById("v-" + input.name).textContent = `${input.value}/5`;
}

slidersEl.querySelectorAll("input[type=range]").forEach((input) => {
  paint(input);
  input.addEventListener("input", () => paint(input));
});

/* ---------- Submit ---------- */
let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3500);
}

rateForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const scores = {};
  slidersEl.querySelectorAll("input[type=range]").forEach((i) => (scores[i.name] = Number(i.value)));
  const tenancyId = document.getElementById("tenancyId").value.trim();
  if (!idParam || !tenancyId) { showToast("Enter the listing and approved tenancy ID before submitting."); return; }

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting…";
  try {
    await RD_API.reviews.create({ tenancy_id: tenancyId, listing_id: idParam, ratings: scores, comment: comment.value.trim() });
    showToast("Review submitted for moderation.");
    submitBtn.textContent = "Review Submitted";
  } catch (error) {
    showToast(error.status === 401 || error.status === 403 ? "Sign in with a connected reviewer account before submitting." : `Review was not submitted: ${error.message}`);
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Verified Review";
  }
});
