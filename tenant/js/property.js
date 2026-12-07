const $ = (id) => document.getElementById(id);
const toast = $("toast");
let toastTimer = null;
const idParam = new URLSearchParams(window.location.search).get("id");
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const first = (o, ...keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== "") return o[k]; };
const labelForCost = type => ({ annual_rent: "Annual Base Rent", rent: "Annual Base Rent", service_charge: "Service Charge", caution_fee: "Refundable Caution Deposit", legal_fee: "Legal / Agreement Fee", agreement_fee: "Legal / Agreement Fee" }[String(type || "").toLowerCase()] || String(type || "Other fee").replace(/_/g, " "));

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3000);
}

async function loadProperty() {
  if (!idParam) { $("propTitle").textContent = "No listing was selected."; $("costTotal").textContent = "—"; return; }
  try {
    const response = await RD_API.listings.get(idParam);
    const p = response && (response.listing || response);
    if (!p || !(p.listing_id || p.id || p._id)) throw new Error("The listing could not be found.");

    const hood = first(p, "neighbourhood_name") || (p.neighbourhood && first(p.neighbourhood, "name")) || p.neighbourhood || p.neighbourhood_id || "Neighbourhood unavailable";
    const title = first(p, "title") || "Rental listing";
    const costs = Array.isArray(p.cost_items) ? p.cost_items : [];
    const costTotal = costs.reduce((sum, item) => sum + (Number(item.amount_ngn) || 0), 0);
    const total = Number(first(p, "total_move_in_cost_ngn", "total_initial_package_ngn", "total_move_in_ngn")) || costTotal;

    document.title = `${title} – Zero Agent Wahala`;
    $("ownerName").textContent = first(p, "landlord_name", "owner_name") || (p.landlord && first(p.landlord, "full_name", "name")) || (p.landlord_verified ? "Verified landlord" : "Landlord");
    $("propTitle").textContent = title;
    const address = first(p, "address_text", "address");
    $("propAddress").textContent = p.viewing_confirmed && address ? address : `${typeof hood === "string" ? hood : "Neighbourhood unavailable"} · Full address appears after viewing confirmation`;
    $("costList").innerHTML = costs.length
      ? costs.map(item => `<div><dt>${esc(labelForCost(item.type))}</dt><dd>${naira(item.amount_ngn)}</dd></div>`).join("")
      : "<div><dt>Move-in cost details</dt><dd>Not provided</dd></div>";
    $("costTotal").textContent = naira(total);

    let reviews = [];
    try { reviews = RD_API.asList(await RD_API.reviews.forListing(idParam), "reviews", "items"); } catch { /* listing remains viewable without reviews */ }
    const scoreSource = p.scores || p.ratings;
    const scoreKeys = { condition: "property_condition", landlord: "landlord_responsiveness", water: "water_supply", power: "power_supply", security: "security", flood: "flood_safety" };
    const scores = scoreSource || (reviews.length ? Object.fromEntries(Object.entries(scoreKeys).map(([key, field]) => {
      const values = reviews.map(r => Number((r.ratings || r.scores || {})[field] ?? r[field])).filter(Number.isFinite);
      return [key, values.length ? values.reduce((a, b) => a + b, 0) / values.length : null];
    }).filter(([, value]) => value != null)) : null);
    const review = p.latest_review || p.review || reviews[0];
    if ((scores && Object.keys(scores).length) || review) {
      $("scoresTitle").textContent = scores ? "Tenant ratings" : "Tenant review";
      document.querySelector(".verified-badge").hidden = !(p.reviews_verified || reviews.length);
      const scoreNames = { condition: "Condition", property_condition: "Condition", landlord: "Landlord", landlord_responsiveness: "Landlord", water: "Water", water_supply: "Water", power: "Power", power_supply: "Power", security: "Security", flood: "Flood safety", flood_safety: "Flood safety" };
      $("tiles").innerHTML = scores ? Object.entries(scoreNames).filter(([key]) => scores[key] != null)
        .map(([key, name]) => `<div class="tile"><span class="name">${name}</span><span class="val">${Number(scores[key]).toFixed(1)}/5</span></div>`).join("") : "";
      $("reviewName").textContent = review ? first(review, "reviewer_name", "name") || "Verified tenant" : "";
      $("reviewText").textContent = review ? first(review, "text", "body", "comment") || "" : "";
      $("reviewReply").textContent = review ? first(review, "landlord_response", "response") || "No landlord response" : "";
    } else {
      document.querySelector(".scores").hidden = true;
    }

    const video = first(p, "video_url", "walkthrough_video_url");
    if (video) {
      $("videoTitle").textContent = "View property walkthrough";
      $("walkthroughVideo").src = RD_API.fileUrl(video);
      $("videoCard").addEventListener("click", () => { $("walkthroughVideo").hidden = false; $("walkthroughVideo").scrollIntoView({ behavior: "smooth", block: "center" }); $("walkthroughVideo").play().catch(() => {}); });
    }
    else $("videoCard").hidden = true;

    $("bookBtn").addEventListener("click", () => { window.location.href = `slots.html?id=${encodeURIComponent(idParam)}`; });
  } catch (error) {
    $("propTitle").textContent = "Could not load this listing";
    $("propAddress").textContent = error.message;
    $("costList").replaceChildren();
    $("costTotal").textContent = "—";
    document.querySelector(".scores").hidden = true;
    $("videoCard").hidden = true;
    $("bookBtn").disabled = true;
  }
}

loadProperty();

/* ---------- Report panel ---------- */
const reportPanel = $("reportPanel");

$("reportOpen").addEventListener("click", () => {
  reportPanel.hidden = false;
  reportPanel.scrollIntoView({ behavior: "smooth", block: "center" });
});

$("reportClose").addEventListener("click", () => {
  reportPanel.hidden = true;
});

$("reportForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const reason = new FormData(event.target).get("reason");
  const details = $("reportDetails").value.trim();
  const button = event.submitter || event.target.querySelector("[type=submit]");
  if (button) button.disabled = true;
  try {
    await RD_API.reports.create({ listing_id: idParam, reason, details });
    reportPanel.hidden = true;
    showToast("Report sent. Our team will review this listing.");
  } catch (error) {
    showToast(`Report was not sent: ${error.message}`);
  } finally { if (button) button.disabled = false; }
});
