/* ---------- Data (replace with your API / database) ---------- */
// Add an `image` URL to any listing to show a photo in the card header.
const listings = [
  {
    id: 1,
    title: "Newly Renovated 2-Bedroom Flat",
    area: "Yaba (Sabo)",
    totalMoveIn: 1800000,
    baseRent: 1500000,
    flood: 4.8,
    power: 4.2,
    water: 4.7,
    lat: 6.5058,
    lng: 3.381,
    landlord: "Engr. Babatunde Adeyemi",
    address: "Yaba (Sabo), Lagos",
    service: 150000,
    caution: 150000,
    agencyFee: 0,
    video: "01:24",
    tenantCount: 6,
    scores: { condition: 4.8, landlord: 4.6, water: 4.7, power: 4.2, security: 4.6, flood: 4.8 },
    review: {
      name: "Chinedu O.",
      period: "Lived here 2023–2025",
      text: "Direct landlord without agent wahala. Compound never floods even in July heavy rains, and borehole water runs steady.",
      reply: "Thank you Chinedu! Wishing you all the best in your new place."
    },
    inspection: "Sat, Nov 21 • 11:00 AM",
    slots: ["Sat, Nov 21 • 11:00 AM", "Sat, Nov 21 • 1:30 PM", "Sun, Nov 22 • 3:00 PM"],
    legalFee: 0,
    liked: true,
    pin: { x: 19, y: 58 },
    image: ""
  },
  {
    id: 2,
    title: "Executive Mini-Flat (1-Bedroom)",
    area: "Surulere (Aguda)",
    totalMoveIn: 1125000,
    baseRent: 900000,
    flood: 3.8,
    power: 3.9,
    water: 4.4,
    lat: 6.4797,
    lng: 3.3478,
    landlord: "Mrs. Folake Adeniyi",
    address: "Surulere (Aguda), Lagos",
    service: 112500,
    caution: 112500,
    agencyFee: 45000,
    video: "01:10",
    tenantCount: 4,
    scores: { condition: 4.2, landlord: 4.0, water: 4.4, power: 3.9, security: 4.1, flood: 3.8 },
    review: {
      name: "Amaka N.",
      period: "Lived here 2022–2024",
      text: "Clean flat and a fair landlord. Some street flooding in heavy rain, but the compound stayed dry.",
      reply: "Thanks Amaka, we appreciate your feedback."
    },
    inspection: "Sat, Nov 21 • 2:00 PM",
    slots: ["Sat, Nov 21 • 2:00 PM", "Sun, Nov 22 • 11:30 AM", "Mon, Nov 23 • 4:00 PM"],
    legalFee: 0,
    liked: false,
    pin: { x: 66, y: 62 },
    image: ""
  },
  {
    id: 3,
    title: "Modern Self-Contain Studio",
    area: "Lekki Phase 1 (Admiralty)",
    totalMoveIn: 1500000,
    baseRent: 1200000,
    flood: 4.1,
    power: 4.5,
    water: 4.0,
    lat: 6.4474,
    lng: 3.4723,
    landlord: "Mr. Chidi Okonkwo",
    address: "Lekki Phase 1 (Admiralty), Lagos",
    service: 150000,
    caution: 150000,
    agencyFee: 0,
    video: "01:36",
    tenantCount: 5,
    scores: { condition: 4.6, landlord: 4.4, water: 4.0, power: 4.5, security: 4.7, flood: 4.1 },
    review: {
      name: "Tobi A.",
      period: "Lived here 2023–2025",
      text: "Steady power and a very secure estate. Water pressure dropped a bit in the dry season.",
      reply: "Thank you Tobi! Glad you enjoyed the estate."
    },
    inspection: "Sun, Nov 22 • 10:00 AM",
    slots: ["Sun, Nov 22 • 10:00 AM", "Sun, Nov 22 • 1:00 PM", "Mon, Nov 23 • 9:30 AM"],
    legalFee: 0,
    liked: true,
    pin: { x: 31, y: 92 },
    image: ""
  }
];

/* Sample coordinates: replace with each property's real GPS pin. */

const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");

/* Liked listings are remembered for this browser tab, so the Compare page can read them. */
const LIKES_KEY = "zaw-liked-ids";

function loadLikedIds() {
  try {
    const raw = sessionStorage.getItem(LIKES_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveLikedIds(ids) {
  try {
    sessionStorage.setItem(LIKES_KEY, JSON.stringify(ids));
  } catch (e) {
    /* storage unavailable: ignore */
  }
}

/* The viewing slot a user confirmed for each property (kept for this browser tab). */
function loadSlot(id) {
  try {
    return sessionStorage.getItem(`zaw-slot-${id}`);
  } catch (e) {
    return null;
  }
}

function saveSlot(id, slot) {
  try {
    sessionStorage.setItem(`zaw-slot-${id}`, slot);
  } catch (e) {
    /* storage unavailable: ignore */
  }
}
