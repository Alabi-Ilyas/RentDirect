/* ---------- Elements ---------- */
const building = document.getElementById("building");
const formError = document.getElementById("formError");
const verifyForm = document.getElementById("verifyForm");
const proofNote = document.getElementById("proofNote");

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

/* ---------- Continue ---------- */
function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

verifyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const listingId = building.value, note = proofNote.value.trim();
  if (!listingId) { showError("Choose the property you rented."); return; }
  if (!note) { showError("Enter a proof reference or note."); return; }
  const button = event.submitter || event.target.querySelector("[type=submit]");
  if (button) { button.disabled = true; button.textContent = "Submitting…"; }
  try {
    const result = await RD_API.reviews.verifyTenancy({ listing_id: listingId, proof_note: note });
    const tenancyId = result && (result.tenancy_id || result.id);
    formError.textContent = tenancyId ? `Proof submitted. Save this tenancy ID: ${tenancyId}` : "Proof submitted for review.";
    formError.hidden = false;
    if (tenancyId) {
      const link = document.createElement("a");
      link.href = `rate.html?id=${encodeURIComponent(listingId)}&tenancy_id=${encodeURIComponent(tenancyId)}`;
      link.textContent = " Continue to review";
      formError.append(link);
    }
  } catch (error) { showError(error.status === 401 ? "Sign in before submitting tenancy proof." : `Could not submit proof: ${error.message}`); }
  finally { if (button) { button.disabled = false; button.textContent = "Submit Tenancy Proof"; } }
});

loadBuildings();
