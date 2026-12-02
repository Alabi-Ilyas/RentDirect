/* ---------- Elements ---------- */
const slidersEl = document.getElementById("sliders");
const rateForm = document.getElementById("rateForm");
const comment = document.getElementById("comment");
const submitBtn = document.getElementById("submitBtn");
const backLink = document.getElementById("backLink");
const toast = document.getElementById("toast");

/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];
backLink.href = `verify.html?id=${property.id}`;
document.title = `Rate – ${property.title}`;

/* ---------- Criteria ---------- */
const criteria = [
  { key: "condition", label: "1. Property Condition", start: 5 },
  { key: "landlord", label: "2. Landlord Responsiveness & Fairness", start: 5 },
  { key: "water", label: "3. Water Supply Reliability", start: 4 },
  { key: "power", label: "4. Power Supply (NEPA / Band)", start: 4 },
  { key: "security", label: "5. Neighborhood Security", start: 5 },
  { key: "flood", label: "6. Flooding Safety (Completely Dry)", start: 5 }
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

rateForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const scores = {};
  slidersEl.querySelectorAll("input[type=range]").forEach((i) => (scores[i.name] = Number(i.value)));

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  // Replace with a real API call that saves the review (held until proof is verified).
  setTimeout(() => {
    console.log("Verified review", { propertyId: property.id, scores, comment: comment.value.trim() });
    showToast("Review submitted. It goes public after your proof is verified.");
    setTimeout(() => (window.location.href = "listings.html"), 2200);
  }, 900);
});
