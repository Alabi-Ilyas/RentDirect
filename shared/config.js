/* One place to change backend settings. Loaded before api.js on every page that talks to the API. */
window.RD_CONFIG = {
  API_BASE: "https://rent-direct-backend.onrender.com/v1",
  FILE_BASE: "https://rent-direct-backend.onrender.com",   // photos come back as /uploads/... paths
  TIMEOUT_MS: 45000,                                        // Render free tier can take ~30s to wake up

  // Values accepted by POST /listings -> property_type. CONFIRM with the backend team.
  PROPERTY_TYPES: [
    ["self_contain", "Self-contain"],
    ["mini_flat", "Mini-flat (1-bedroom)"],
    ["2_bed", "2-bedroom flat"],
    ["3_bed", "3-bedroom flat"]
  ],

  // Endpoints the backend has NOT provided yet. Set a path (e.g. "/landlords/me/bookings")
  // and the matching screen starts using it. While null, that screen shows an explanatory note.
  ENDPOINTS: {
    landlordBookings: null,   // list of viewing requests for the logged-in landlord
    adminReviews: null        // queue of reviews waiting for approval ("Review Proof" tab)
  },
  FEATURES: {
    videoUpload: false        // no walkthrough-video endpoint yet
  }
};
