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

/* ---------- Buildings ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
building.innerHTML = listings
  .map((l) => `<option value="${l.id}">${l.title} - ${l.area}</option>`)
  .join("");
if (listings.some((l) => l.id === idParam)) building.value = idParam;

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

  // Replace with a real upload: send the file and chosen method to your backend.
  console.log("Tenancy proof", { propertyId: building.value, method: method.key });
  window.location.href = `rate.html?id=${building.value}`;
});

renderMethods();
