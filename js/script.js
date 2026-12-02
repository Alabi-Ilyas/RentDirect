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
// Tenants can use a phone number or email. Landlords use a phone number only.
function applyRole() {
  const landlord = selectedRole === "landlord";
  contactLabel.textContent = landlord ? "Phone Number" : "Phone Number or Email";
  contactInput.setAttribute("inputmode", landlord ? "tel" : "text");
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
function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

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

/* ---------- Send OTP ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = contactInput.value.trim();
  const landlord = selectedRole === "landlord";

  if (!value) {
    showError(landlord ? "Enter your phone number." : "Enter your phone number or email.");
    return;
  }

  if (landlord && !isValidPhone(value)) {
    showError("Landlords sign in with a phone number (e.g. +234 803 456 7890).");
    return;
  }

  if (!landlord && !isValidEmail(value) && !isValidPhone(value)) {
    showError("Enter a valid phone number (e.g. +234 803 456 7890) or email.");
    return;
  }

  clearError();
  otpBtn.disabled = true;
  otpText.textContent = "Sending...";

  // Replace this timeout with a real API call that sends the OTP.
  setTimeout(() => {
    otpBtn.disabled = false;
    otpText.textContent = "Send 6-Digit OTP";
    openOtpModal(value);
  }, 1000);
});

/* ---------- OTP modal ---------- */
const otpModal = document.getElementById("otpModal");
const otpForm = document.getElementById("otpForm");
const otpInput = document.getElementById("otpInput");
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
    return;
  }
  otpMsg.textContent = message;
  otpMsg.classList.toggle("ok", type === "ok");
  otpMsg.hidden = false;
  otpInput.classList.toggle("invalid", type === "error");
}

function openOtpModal(contact) {
  const isPhone = isValidPhone(contact);
  subText.textContent = isPhone
    ? "Enter the 6-digit SMS code sent to"
    : "Enter the 6-digit code sent to";
  sentTo.textContent = contact;
  resendBtn.textContent = isPhone ? "Resend SMS" : "Resend code";
  otpInput.value = "";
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

resendBtn.addEventListener("click", () => {
  // Replace with a real "resend OTP" API call.
  console.log("Resend OTP to", sentTo.textContent);
  setOtpMessage("A new code has been sent.", "ok");
  startResendCountdown();
});

otpForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (otpInput.value.length !== 6) {
    setOtpMessage("Enter all 6 digits.", "error");
    return;
  }

  verifyBtn.disabled = true;
  verifyBtn.textContent = "Verifying...";

  // Replace with a real verify API call.
  setTimeout(() => {
    verifyBtn.disabled = false;
    verifyBtn.textContent = "Verify & Continue";
    console.log("OTP verified", { role: selectedRole, code: otpInput.value });
    closeOtpModal();
    window.location.href = selectedRole === "landlord"
      ? "landlord/index.html#/dashboard"
      : `tenant/listings.html?role=${selectedRole}`;
  }, 1000);
});

applyRole();
