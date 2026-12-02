/* ---------- Settings ---------- */
// true  = pretend the user is 12m from the property (good for testing at home)
// false = use the phone's real GPS and compare it with the property's coordinates
const DEMO_MODE = true;
const DEMO_DISTANCE_M = 12;
const CHECK_IN_RADIUS_M = 100; // how close the user must be to check in

/* ---------- Elements ---------- */
const propTitle = document.getElementById("propTitle");
const propMeta = document.getElementById("propMeta");
const gpsIcon = document.getElementById("gpsIcon");
const gpsStatus = document.getElementById("gpsStatus");
const gpsSub = document.getElementById("gpsSub");
const checkinBtn = document.getElementById("checkinBtn");
const trustCard = document.getElementById("trustCard");
const trustButtons = document.querySelectorAll(".trust-btn");
const toast = document.getElementById("toast");

/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];

const slot = loadSlot(property.id) || property.inspection;
propTitle.textContent = property.title;
propMeta.textContent = `${slot} • Landlord: ${property.landlord}`;
document.title = `Check-In – ${property.title}`;

/* ---------- Helpers ---------- */
let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3000);
}

// Distance in metres between two GPS points (haversine formula)
function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

function formatDistance(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${m}m`;
}

/* ---------- Saved state (kept for this browser tab) ---------- */
const CHECKIN_KEY = `zaw-checkin-${property.id}`;
const TRUST_KEY = `zaw-trust-${property.id}`;

function readStore(key) {
  try {
    return sessionStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function writeStore(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch (e) {
    /* storage unavailable: ignore */
  }
}

/* ---------- GPS states ---------- */
function showLocked(meters) {
  gpsIcon.classList.remove("searching", "warn");
  gpsStatus.classList.remove("warn");
  gpsStatus.textContent = `GPS Signal Locked (${formatDistance(meters)} from property pin)`;
  gpsSub.textContent = "Confirming arrival unlocks post-viewing accuracy feedback.";
  checkinBtn.disabled = false;
}

function showTooFar(meters) {
  gpsIcon.classList.remove("searching");
  gpsIcon.classList.add("warn");
  gpsStatus.classList.add("warn");
  gpsStatus.textContent = `You are ${formatDistance(meters)} from the property`;
  gpsSub.textContent = `Get within ${CHECK_IN_RADIUS_M}m of the property pin to check in.`;
  checkinBtn.disabled = true;
}

function showGpsProblem(message) {
  gpsIcon.classList.remove("searching");
  gpsIcon.classList.add("warn");
  gpsStatus.classList.add("warn");
  gpsStatus.textContent = "Can't find your location";
  gpsSub.textContent = message;
  checkinBtn.disabled = true;
}

function showCheckedIn() {
  checkinBtn.textContent = "✓ Checked In at Property";
  checkinBtn.classList.add("done");
  checkinBtn.disabled = true;
  trustCard.hidden = false;
  paintTrust(readStore(TRUST_KEY));
}

function locate() {
  gpsIcon.classList.add("searching");

  if (DEMO_MODE) {
    setTimeout(() => showLocked(DEMO_DISTANCE_M), 900);
    return;
  }

  if (!("geolocation" in navigator)) {
    showGpsProblem("Your browser does not support GPS.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const meters = distanceMeters(
        pos.coords.latitude,
        pos.coords.longitude,
        property.lat,
        property.lng
      );
      if (meters <= CHECK_IN_RADIUS_M) {
        lastMeters = meters;
        showLocked(meters);
      } else {
        showTooFar(meters);
      }
    },
    () => showGpsProblem("Allow location access in your browser, then refresh this page."),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

/* ---------- Trust check ---------- */
function paintTrust(answer) {
  trustButtons.forEach((btn) => {
    const picked = btn.dataset.answer === answer;
    btn.classList.toggle("picked", picked);
    btn.setAttribute("aria-pressed", picked);
  });
}

trustButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const answer = btn.dataset.answer;
    writeStore(TRUST_KEY, answer);
    paintTrust(answer);
    // Replace with a real API call that records the accuracy feedback.
    console.log("Trust check", { propertyId: property.id, answer });
    showToast("Thanks. Your feedback keeps listings honest.");
  });
});

/* ---------- Check-in ---------- */
let lastMeters = DEMO_DISTANCE_M;

checkinBtn.addEventListener("click", () => {
  // Replace with a real API call that records the check-in.
  console.log("GPS check-in", { propertyId: property.id, at: new Date().toISOString() });
  writeStore(CHECKIN_KEY, String(lastMeters));
  showCheckedIn();
});

/* ---------- Init ---------- */
const savedMeters = readStore(CHECKIN_KEY);
if (savedMeters !== null) {
  lastMeters = Number(savedMeters);
  showLocked(lastMeters);
  showCheckedIn();
} else {
  locate();
}
