/* ---------- Elements ---------- */
const building = document.getElementById("building");
const methodsEl = document.getElementById("methods");
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const fileName = document.getElementById("fileName");
const formError = document.getElementById("formError");
const verifyForm = document.getElementById("verifyForm");

const methods = [
  { key: "receipt", label: "Past Rent Receipt / Bank Transfer Proof", needsFile: true },
  { key: "utility", label: "Prepaid Meter / Utility Bill in Your Name", needsFile: true },
  { key: "landlord", label: "Request Landlord Confirmation", needsFile: false }
];

let selectedMethod = null;

/* ---------- Active listings ---------- */
const idParam = new URLSearchParams(window.location.search).get("id");
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function loadBuildings() {
  building.innerHTML = '<option value="">Loading active listings…</option>';
  try {
    const response = await RD_API.listings.search({ page: 1 });
    const rows = RD_API.asList(response, "listings", "items");
    building.innerHTML = '<option value="">Choose a property</option>' + rows.map(l => {
      const id = l.listing_id || l.id || l._id;
      const hood = (l.neighbourhood && (l.neighbourhood.name || l.neighbourhood)) || l.neighbourhood_name || l.neighbourhood_id || "";
      return id ? `<option value="${escapeHtml(id)}">${escapeHtml(l.title || "Rental listing")} — ${escapeHtml(hood)}</option>` : "";
    }).join("");
    if (idParam) building.value = idParam;
  } catch (error) {
    building.innerHTML = '<option value="">Listings could not be loaded</option>';
    showError(`Could not load active listings: ${error.message}`);
  }
}

/* ---------- Methods ---------- */
function renderMethods() {
  methodsEl.innerHTML = methods
    .map(
      (m) =>
        `<button type="button" class="method ${m.key === selectedMethod ? "active" : ""}"
                 role="radio" aria-checked="${m.key === selectedMethod}" data-key="${m.key}">${m.label}</button>`
    )
    .join("");
}

methodsEl.addEventListener("click", (event) => {
  const btn = event.target.closest(".method");
  if (!btn) return;
  selectedMethod = btn.dataset.key;
  formError.hidden = true;
  renderMethods();
});

/* ---------- Upload ---------- */
uploadBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  uploadBtn.classList.toggle("has-file", Boolean(file));
  uploadBtn.textContent = file ? "Proof Document Added" : "+ Upload Proof Document";
  fileName.textContent = file ? file.name : "";
  fileName.hidden = !file;
  formError.hidden = true;
});

/* ---------- Continue ---------- */
function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

verifyForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const method = methods.find((m) => m.key === selectedMethod);
  if (!method) {
    showError("Choose a verification method.");
    return;
  }
  if (method.needsFile && !fileInput.files[0]) {
    showError("Upload your proof document to continue.");
    return;
  }

  showError("The API docs list POST /tenancies/verify but do not specify its proof-file upload format or fields. Nothing was submitted. Please request that contract from the backend team.");
});

renderMethods();
loadBuildings();
