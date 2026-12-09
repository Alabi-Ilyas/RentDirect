/* The ONLY file that calls fetch(). Pages import window.RD_API and never build URLs themselves. */
(function () {
  const C = window.RD_CONFIG;
  const KEYS = { token: "rd_token", admin: "rd_admin_key", adminToken: "rd_admin_token" };
  const userStorage = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* storage blocked */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } }
  };

  class ApiError extends Error {
    constructor(message, status, body) { super(message); this.name = "ApiError"; this.status = status; this.body = body; }
  }

  async function request(path, { method = "GET", query, json, form, admin = false, auth = true, rawResponse = false, timeoutMs = C.TIMEOUT_MS } = {}) {
    const url = new URL(C.API_BASE + path);
    Object.entries(query || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v); });

    const headers = { Accept: "application/json" };
    const token = admin ? ss.get(KEYS.adminToken) : (auth ? userStorage.get(KEYS.token) : null);
    if (token) headers.Authorization = "Bearer " + token;
    if (admin && ss.get(KEYS.admin)) headers["x-admin-key"] = ss.get(KEYS.admin);
    let body;
    if (form) body = form;                       // browser sets the multipart boundary itself
    else if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, { method, headers, body, signal: ctl.signal });
    } catch (e) {
      throw new ApiError(e.name === "AbortError"
        ? "The server took too long to respond. It may be waking up, so please try again."
        : "Cannot reach the server. Check your connection and try again.", 0);
    } finally { clearTimeout(timer); }

    let payload = null;
    try { payload = await res.json(); } catch { /* non-JSON body */ }
    if (!res.ok || (payload && payload.status === "error")) {
      throw new ApiError((payload && payload.message) || `Request failed (${res.status})`, res.status, payload);
    }
    return !rawResponse && payload && payload.data !== undefined ? payload.data : payload;
  }

  /* ----- helpers for the (still loosely documented) response shapes ----- */
  const idOf = o => o && (o.id || o._id || o.listing_id || o.verification_id || o.tenancy_id || o.review_id || o.report_id || o.booking_id || o.slot_id);
  const asList = (data, ...keys) => {
    if (Array.isArray(data)) return data;
    for (const k of [...keys, "items", "results", "data"]) if (data && Array.isArray(data[k])) return data[k];
    return [];
  };
  const fileUrl = u => !u ? "" : /^https?:/i.test(u) ? u : C.FILE_BASE + (u.startsWith("/") ? u : "/" + u);
  const sum = items => (items || []).reduce((t, i) => t + (Number(i.amount_ngn) || 0), 0);

  function normalizeListing(raw, fallbackId) {
    const l = (raw && raw.listing) || raw || {};
    const hood = l.neighbourhood_name || (l.neighbourhood && (l.neighbourhood.name || l.neighbourhood)) || l.neighbourhood_id || "";
    return {
      id: idOf(l) || fallbackId,
      name: l.title || "Untitled listing",
      hood: typeof hood === "string" ? hood : "",
      total: l.total_move_in_cost_ngn || l.total_move_in_ngn || l.total_cost_ngn || sum(l.cost_items),
      status: l.status || "pending_moderation"
    };
  }

  const api = {
    ApiError, idOf, asList, fileUrl,
    normalize: { listing: normalizeListing },
    request,

    setToken: t => userStorage.set(KEYS.token, t),
    clearToken: () => userStorage.del(KEYS.token),
    setUser: u => userStorage.set("rd_user", JSON.stringify(u || {})),
    getUser() { try { return JSON.parse(userStorage.get("rd_user") || "null"); } catch { return null; } },
    clearUser: () => userStorage.del("rd_user"),
    setAdminCredential(value) {
      if (/^[^.]+\.[^.]+\.[^.]+$/.test(value)) { ss.set(KEYS.adminToken, value); ss.del(KEYS.admin); }
      else { ss.set(KEYS.admin, value); ss.del(KEYS.adminToken); }
    },
    setAdminKey: k => ss.set(KEYS.admin, k),
    clearAdminKey() { ss.del(KEYS.admin); ss.del(KEYS.adminToken); },
    hasAdminKey: () => !!(ss.get(KEYS.admin) || ss.get(KEYS.adminToken)),

    auth: {
      sendOtp: email => request("/auth/send-otp", { method: "POST", json: { email } }),
      verifyOtp: async ({ email, code, name, role }) => {
        const response = await request("/auth/verify-otp", { method: "POST", json: { email, code, name, role }, rawResponse: true });
        const receivedUser = response && (response.user || (response.data && response.data.user));
        const user = receivedUser && {
          id: receivedUser.id,
          _id: receivedUser._id,
          landlord_id: receivedUser.landlord_id,
          email: receivedUser.email,
          role: receivedUser.role,
          name: receivedUser.name,
          full_name: receivedUser.full_name,
          isVerified: receivedUser.isVerified,
          createdAt: receivedUser.createdAt,
          updatedAt: receivedUser.updatedAt
        };
        return {
          token: response && (response.token || (response.data && response.data.token)),
          user
        };
      }
    },
    listings: {
      search: q => request("/listings", { query: q, auth: false }),   // public active listings
      map: q => request("/listings/map", { query: q, auth: false }),
      get: id => request(`/listings/${encodeURIComponent(id)}`, { auth: false }),
      compare: ids => request("/listings/compare", { query: { ids: ids.join(",") }, auth: false }),
      mine: status => request("/listings/mine", { query: { status } }),
      create: payload => request("/listings", { method: "POST", json: payload }),
      update: (id, payload) => request(`/listings/${encodeURIComponent(id)}`, { method: "PATCH", json: payload }),
      submit: id => request(`/listings/${encodeURIComponent(id)}/submit`, { method: "PATCH" }),
      remove: id => request(`/listings/${encodeURIComponent(id)}`, { method: "DELETE" }),
      setStatus: (id, status) => request(`/listings/${encodeURIComponent(id)}/status`, { method: "PATCH", json: { status } })
    },
    uploads: {
      listingImages(files) {                              // 1-6 files, JPEG/PNG, 5MB each
        const form = new FormData();
        files.forEach(f => form.append("images", f));
        return request("/uploads/listing-images", { method: "POST", form });
      },
      walkthroughVideo(file) {
        const form = new FormData();
        form.append("video", file);
        return request("/uploads/walkthrough-video", { method: "POST", form, timeoutMs: 240000 });
      }
    },
    landlord: {
      myVerification: () => request("/landlords/verifications/me"),
      submitVerification({ govId, ownershipProof }) {
        const form = new FormData();
        form.append("gov_id", govId);
        form.append("ownership_proof", ownershipProof);
        const user = api.getUser();
        const landlordId = user && (user.landlord_id || user._id || (user.role === "landlord" && user.id));
        if (landlordId) form.append("landlord_id", landlordId);
        return request("/landlords/verifications", { method: "POST", form });
      }
    },
    slots: {
      list: id => request(`/listings/${encodeURIComponent(id)}/slots`),
      create: (id, slots) => request(`/listings/${encodeURIComponent(id)}/slots`, { method: "POST", json: { slots } })
    },
    bookings: {
      create: body => request("/bookings", { method: "POST", json: body }),
      update: (id, action) => request(`/bookings/${encodeURIComponent(id)}`, { method: "PATCH", json: { action } }),
      cancel: id => request(`/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
      reschedule: (id, newSlotId) => request(`/bookings/${encodeURIComponent(id)}/reschedule`, { method: "POST", json: { new_slot_id: newSlotId } }),
      feedback: (id, body) => request(`/bookings/${encodeURIComponent(id)}/feedback`, { method: "POST", json: body })
    },
    messages: {
      send: body => request("/messages", { method: "POST", json: body }),
      thread: (me, withId) => request("/messages", { query: { me, with: withId } })
    },
    reviews: {
      verifyTenancy: body => request("/tenancies/verify", { method: "POST", json: body }),
      create: body => request("/reviews", { method: "POST", json: body }),
      respond: (id, body) => request(`/reviews/${encodeURIComponent(id)}/responses`, { method: "POST", json: body }),
      forListing: id => request(`/listings/${encodeURIComponent(id)}/reviews`)
    },
    reports: { create: body => request("/reports", { method: "POST", json: body }) },

    admin: {
      verifications: () => request("/admin/verifications", { admin: true, query: { status: "pending" } }),
      reviewVerification: (id, action, note) =>
        request(`/admin/verifications/${encodeURIComponent(id)}`, { method: "PATCH", admin: true, json: note ? { action, note } : { action } }),
      setListingAction: (id, action) =>
        request(`/admin/listings/${encodeURIComponent(id)}`, { method: "PATCH", admin: true, json: { action } }),
      listingQueue: () => request("/listings/admin/queue", { admin: true, query: { status: "pending_moderation" } }),
      reviewListing: async (id, action) => {
        try { return await request(`/listings/admin/${encodeURIComponent(id)}/review`, { method: "PATCH", admin: true, json: { action } }); }
        catch (e) {
          if (e.status !== 404) throw e;
          return request(`/admin/listings/${encodeURIComponent(id)}`, { method: "PATCH", admin: true, json: { action: action === "reject" ? "suspend" : "approve" } });
        }
      },
      listingMetrics: () => request("/listings/admin/metrics", { admin: true }),
      reviewsQueue: () => request("/admin/reviews", { admin: true }),
      tenanciesQueue: () => request("/admin/tenancies", { admin: true }),
      reports: () => request("/admin/reports", { admin: true, query: { status: "open" } }),
      updateReport: (id, action) =>
        request(`/admin/reports/${encodeURIComponent(id)}`, { method: "PATCH", admin: true, json: { action } }),
      moderateTenancy: (id, action) =>
        request(`/tenancies/${encodeURIComponent(id)}`, { method: "PATCH", admin: true, json: { action } }),
      moderateReview: (id, action) =>
        request(`/reviews/${encodeURIComponent(id)}/moderation`, { method: "PATCH", admin: true, json: { action } }),
      analytics: () => request("/admin/analytics", { admin: true })
    }
  };
  window.RD_API = api;
})();
