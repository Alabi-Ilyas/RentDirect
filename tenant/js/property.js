/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];

/* ---------- Elements ---------- */
const $ = (id) => document.getElementById(id);
const toast = $("toast");
let toastTimer = null;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3000);
}

/* ---------- Fill the page ---------- */
document.title = `${property.title} – Zero Agent Wahala`;
$("videoTitle").textContent = `Unedited Walkthrough Video (${property.video})`;
$("ownerName").textContent = property.landlord;
$("propTitle").textContent = property.title;
$("propAddress").textContent = property.address;
$("scoresTitle").textContent = `Verified past tenant scores (${property.tenantCount})`;

const costRows = [
  ["Annual Base Rent", property.baseRent],
  ["Service Charge (Annual)", property.service],
  ["Refundable Caution Deposit", property.caution]
];

$("costList").innerHTML =
  costRows.map(([label, amount]) => `<div><dt>${label}</dt><dd>${naira(amount)}</dd></div>`).join("") +
  `<div class="legal"><dt>Legal / Agency Fee</dt><dd>${naira(property.legalFee)} (Direct Landlord)</dd></div>`;

const total = property.baseRent + property.service + property.caution + property.legalFee;
$("costTotal").textContent = naira(total);

const tileDefs = [
  ["condition", "🛠️", "Condition"],
  ["landlord", "🤝", "Landlord"],
  ["water", "💧", "Water"],
  ["power", "⚡", "Power"],
  ["security", "🛡️", "Security"],
  ["flood", "☔", "Dry/Flood"]
];

$("tiles").innerHTML = tileDefs
  .map(
    ([key, icon, name]) =>
      `<div class="tile"><span aria-hidden="true">${icon}</span><span class="name">${name}</span><span class="val">${property.scores[key].toFixed(1)}/5</span></div>`
  )
  .join("");

$("reviewName").textContent = `${property.review.name} (${property.review.period})`;
$("reviewText").textContent = `"${property.review.text}"`;
$("reviewReply").textContent = property.review.reply;

/* ---------- Booking ---------- */
$("bookBtn").addEventListener("click", () => {
  window.location.href = `slots.html?id=${property.id}`;
});

$("videoCard").addEventListener("click", () => {
  // Replace with a real video player.
  showToast("Walkthrough video player goes here.");
});

/* ---------- Report panel ---------- */
const reportPanel = $("reportPanel");

$("reportOpen").addEventListener("click", () => {
  reportPanel.hidden = false;
  reportPanel.scrollIntoView({ behavior: "smooth", block: "center" });
});

$("reportClose").addEventListener("click", () => {
  reportPanel.hidden = true;
});

$("reportForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const reason = new FormData(event.target).get("reason");
  // Replace with a real API call that records the fraud report.
  console.log("Fraud report", { propertyId: property.id, reason });
  reportPanel.hidden = true;
  showToast("Report received. Our team will review this listing.");
});
