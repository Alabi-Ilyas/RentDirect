/* ---------- Elements ---------- */
const roleCards = document.querySelectorAll(".role-card");
const form = document.getElementById("loginForm");
const contactInput = document.getElementById("contact");
const contactLabel = document.getElementById("contactLabel");
const errorEl = document.getElementById("error");
const otpBtn = document.getElementById("otpBtn");
const otpText = document.getElementById("otpText");

let selectedRole = document.querySelector(".role-card.active").dataset.role;

/* ---------- Role selection ---------- */
function applyRole() {
  contactLabel.textContent = "Phone Number";
  contactInput.setAttribute("inputmode", "tel");
  clearError();
}

roleCards.forEach((card) => {
  card.addEventListener("click", () => {
    roleCards.forEach((c) => {
      c.classList.remove("active");
      c.setAttribute("aria-checked", "false");
    });
    card.classList.add("active");
    card.setAttribute("aria-checked", "true");
    selectedRole = card.dataset.role;
    applyRole();
  });
});

/* ---------- Validation ---------- */
function isValidPhone(value) {
  const digits = value.replace(/[\s\-()]/g, "");
  // Nigerian formats: +234XXXXXXXXXX, 234XXXXXXXXXX, 0XXXXXXXXXX
  return /^(\+?234|0)\d{10}$/.test(digits);
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
  contactInput.classList.add("invalid");
}

function clearError() {
  errorEl.hidden = true;
  contactInput.classList.remove("invalid");
}

contactInput.addEventListener("input", clearError);

function normalizePhone(value) {
  const digits = value.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("234")) return "+" + digits;
  if (digits.startsWith("0")) return "+234" + digits.slice(1);
  return digits;
}

function otpError(error, action) {
  if (error.status === 404) return `The server could not find the OTP service while trying to ${action} (404).`;
  if (error.status === 429) return "Too many code requests. Wait a little before trying again.";
  if (error.status === 0) return "The OTP service could not be reached. Check your connection and try again.";
  return `Could not ${action}: ${error.message}`;
}

/* ---------- Send OTP ---------- */
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const value = contactInput.value.trim();
  const phone = normalizePhone(value);

  if (!value) {
    showError("Enter your phone number.");
    return;
  }

  if (!isValidPhone(value)) {
    showError("Enter a valid Nigerian phone number (e.g. +234 803 456 7890).");
    return;
  }

  clearError();
  otpBtn.disabled = true;
  otpText.textContent = "Sending...";

  try { await RD_API.auth.sendOtp(phone); openOtpModal(phone); }
  catch (error) { showError(otpError(error, "send the code")); }
  finally { otpBtn.disabled = false; otpText.textContent = "Send 6-Digit OTP"; }
});

/* ---------- OTP modal ---------- */
const otpModal = document.getElementById("otpModal");
const otpForm = document.getElementById("otpForm");
const otpInput = document.getElementById("otpInput");
const displayName = document.getElementById("displayName");
const nameSection = document.getElementById("nameSection");
const otpMsg = document.getElementById("otpMsg");
const subText = document.getElementById("subText");
const sentTo = document.getElementById("sentTo");
const countdown = document.getElementById("countdown");
const resendBtn = document.getElementById("resendBtn");
const verifyBtn = document.getElementById("verifyBtn");
const closeModalBtn = document.getElementById("closeModal");

const RESEND_SECONDS = 30;
let resendTimer = null;

function formatTime(total) {
  const m = String(Math.floor(total / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function startResendCountdown() {
  let left = RESEND_SECONDS;
  resendBtn.disabled = true;
  countdown.textContent = `Resend code in ${formatTime(left)}`;
  clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(resendTimer);
      resendBtn.disabled = false;
      countdown.textContent = "Didn't get the code?";
    } else {
      countdown.textContent = `Resend code in ${formatTime(left)}`;
    }
  }, 1000);
}

function setOtpMessage(message, type) {
  if (!message) {
    otpMsg.hidden = true;
    otpInput.classList.remove("invalid");
    displayName.classList.remove("invalid");
    return;
  }
  otpMsg.textContent = message;
  otpMsg.classList.toggle("ok", type === "ok");
  otpMsg.hidden = false;
  otpInput.classList.toggle("invalid", type === "error");
  displayName.classList.toggle("invalid", type === "error" && !displayName.value.trim());
}

function openOtpModal(contact) {
  subText.textContent = "Enter the 6-digit SMS code sent to";
  sentTo.textContent = contact;
  resendBtn.textContent = "Resend SMS";
  otpInput.value = "";
  const remembered = RD_API.getUser();
  const rememberedName = remembered && (remembered.name || remembered.full_name);
  const returningUser = rememberedName && normalizePhone(remembered.phone || "") === contact;
  displayName.value = returningUser ? rememberedName : "";
  nameSection.hidden = Boolean(returningUser);
  setOtpMessage("");
  otpModal.hidden = false;
  otpInput.focus();
  startResendCountdown();
}

function closeOtpModal() {
  otpModal.hidden = true;
  clearInterval(resendTimer);
}

closeModalBtn.addEventListener("click", closeOtpModal);

otpModal.addEventListener("click", (event) => {
  if (event.target === otpModal) closeOtpModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !otpModal.hidden) closeOtpModal();
});

// Digits only
otpInput.addEventListener("input", () => {
  otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
  setOtpMessage("");
});

resendBtn.addEventListener("click", async () => {
  resendBtn.disabled = true;
  try { await RD_API.auth.sendOtp(sentTo.textContent); setOtpMessage("A new code has been sent.", "ok"); startResendCountdown(); }
  catch (error) { setOtpMessage(otpError(error, "resend the code"), "error"); resendBtn.disabled = false; }
});

otpForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (otpInput.value.length !== 6) {
    setOtpMessage("Enter all 6 digits.", "error");
    return;
  }
  if (!displayName.value.trim()) { setOtpMessage("Enter your full name.", "error"); displayName.focus(); return; }

  verifyBtn.disabled = true;
  verifyBtn.textContent = "Verifying...";

  try {
    const result = await RD_API.auth.verifyOtp({ phone: sentTo.textContent, code: otpInput.value, name: displayName.value.trim(), role: selectedRole });
    if (!result || !result.token) throw new Error("The server did not return a login token.");
    RD_API.setToken(result.token);
    RD_API.setUser(result.user || { name: displayName.value.trim(), phone: sentTo.textContent, role: selectedRole });
    closeOtpModal();
    window.location.href = selectedRole === "landlord"
      ? "landlord/index.html#/dashboard"
      : `tenant/listings.html?role=${selectedRole}`;
  } catch (error) { setOtpMessage(otpError(error, "verify the code"), "error"); }
  finally { verifyBtn.disabled = false; verifyBtn.textContent = "Verify & Continue"; }
});

applyRole();
