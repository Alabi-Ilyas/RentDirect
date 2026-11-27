const roleCards = document.querySelectorAll(".role-card");
const form = document.getElementById("loginForm");
const contactInput = document.getElementById("contact");
const errorEl = document.getElementById("error");
const otpBtn = document.getElementById("otpBtn");
const otpText = document.getElementById("otpText");
const verifyLink = document.getElementById("verifyLink");

let selectedRole = document.querySelector(".role-card.active").dataset.role;

/* ---------- Role selection ---------- */
roleCards.forEach((card) => {
  card.addEventListener("click", () => {
    roleCards.forEach((c) => {
      c.classList.remove("active");
      c.setAttribute("aria-checked", "false");
    });
    card.classList.add("active");
    card.setAttribute("aria-checked", "true");
    selectedRole = card.dataset.role;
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

  if (!value) {
    showError("Enter your phone number or email.");
    return;
  }

  if (!isValidEmail(value) && !isValidPhone(value)) {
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
const otpError = document.getElementById("otpError");
const sentTo = document.getElementById("sentTo");
const resendBtn = document.getElementById("resendBtn");
const verifyBtn = document.getElementById("verifyBtn");
const closeModalBtn = document.getElementById("closeModal");

const RESEND_SECONDS = 30;
const HINT_TEXT = "Code expires in 10 minutes";
let resendTimer = null;

function startResendCountdown() {
  let left = RESEND_SECONDS;
  resendBtn.disabled = true;
  resendBtn.textContent = `Resend in ${left}s`;
  clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(resendTimer);
      resendBtn.disabled = false;
      resendBtn.textContent = "Resend code";
    } else {
      resendBtn.textContent = `Resend in ${left}s`;
    }
  }, 1000);
}

function setOtpMessage(message, isError) {
  otpError.textContent = message;
  otpError.classList.toggle("is-error", isError);
  otpInput.classList.toggle("invalid", isError);
}

function openOtpModal(contact) {
  sentTo.textContent = contact;
  otpInput.value = "";
  setOtpMessage(HINT_TEXT, false);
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
  setOtpMessage(HINT_TEXT, false);
});

resendBtn.addEventListener("click", () => {
  // Replace with a real "resend OTP" API call.
  console.log("Resend OTP to", sentTo.textContent);
  setOtpMessage("A new code has been sent.", false);
  startResendCountdown();
});

otpForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (otpInput.value.length !== 6) {
    setOtpMessage("Enter all 6 digits.", true);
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
    window.location.href = `listings.html?role=${selectedRole}`;
  }, 1000);
});

/* ---------- Verify past tenancy ---------- */
verifyLink.addEventListener("click", (event) => {
  event.preventDefault();
  // Point this to your past-tenancy verification page.
  console.log("Verify Past Tenancy clicked");
});