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
const toast = document.getElementById("toast");

/* ---------- Which property ---------- */
const idParam = Number(new URLSearchParams(window.location.search).get("id"));
const property = listings.find((l) => l.id === idParam) || listings[0];

propTitle.textContent = property.title;
const slot = loadSlot(property.id) || property.inspection;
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

/* ---------- Check-in state ---------- */
const CHECKIN_KEY = `zaw-checkin-${property.id}`;

function wasCheckedIn() {
  try {
    return sessionStorage.getItem(CHECKIN_KEY) === "1";
  } catch (e) {
    return false;
  }
}

function markCheckedIn() {
  try {
    sessionStorage.setItem(CHECKIN_KEY, "1");
  } catch (e) {
    /* storage unavailable: ignore */
  }
}

function showCheckedIn() {
  gpsIcon.classList.remove("searching", "warn");
  gpsStatus.classList.remove("warn");
  gpsStatus.textContent = "Check-in confirmed";
  gpsSub.textContent = "Post-viewing accuracy feedback is now unlocked.";
  checkinBtn.textContent = "Checked In ✓";
  checkinBtn.classList.add("done");
  checkinBtn.disabled = true;
}

/* ---------- GPS ---------- */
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
        showLocked(meters);
      } else {
        showTooFar(meters);
      }
    },
    () => showGpsProblem("Allow location access in your browser, then refresh this page."),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

/* ---------- Events ---------- */
checkinBtn.addEventListener("click", () => {
  // Replace with a real API call that records the check-in.
  console.log("GPS check-in", { propertyId: property.id, at: new Date().toISOString() });
  markCheckedIn();
  showCheckedIn();
  showToast("Checked in. Accuracy feedback is unlocked.");
});

/* ---------- Init ---------- */
if (wasCheckedIn()) {
  showCheckedIn();
} else {
  locate();
}