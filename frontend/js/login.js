/* Login / register page */

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

// If already signed in, skip straight to the dashboard
Api.me()
  .then(() => (window.location.href = "dashboard.html"))
  .catch(() => {});

function showForm(which) {
  loginForm.classList.toggle("hidden", which !== "login");
  registerForm.classList.toggle("hidden", which !== "register");
  document.title = (which === "login" ? "Sign in" : "Create account") + " · Incidex";
  (which === "login" ? loginForm : registerForm).querySelector("input").focus();
}

document.querySelectorAll("[data-show]").forEach((btn) =>
  btn.addEventListener("click", () => showForm(btn.dataset.show))
);

function showAlert(el, message) {
  el.textContent = message;
  el.classList.toggle("hidden", !message);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function withBusy(button, fn) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = "Please wait…";
  try {
    await fn();
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

/* ---------- login ---------- */

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email");
  const password = document.getElementById("login-password");
  const alertBox = document.getElementById("login-alert");
  showAlert(alertBox, "");

  let ok = true;
  setFieldError(email, EMAIL_PATTERN.test(email.value.trim()) ? "" : "Enter a valid email address.");
  setFieldError(password, password.value ? "" : "Enter your password.");
  if (!EMAIL_PATTERN.test(email.value.trim()) || !password.value) ok = false;
  if (!ok) return;

  await withBusy(loginForm.querySelector("button[type=submit]"), async () => {
    try {
      await Api.login(email.value.trim(), password.value);
      window.location.href = "dashboard.html";
    } catch (err) {
      showAlert(alertBox, err.message);
      password.value = "";
      password.focus();
    }
  });
});

/* ---------- register ---------- */

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("reg-name");
  const email = document.getElementById("reg-email");
  const password = document.getElementById("reg-password");
  const confirm = document.getElementById("reg-confirm");
  const alertBox = document.getElementById("register-alert");
  showAlert(alertBox, "");

  const errors = {
    name: name.value.trim() ? "" : "Enter your name.",
    email: EMAIL_PATTERN.test(email.value.trim()) ? "" : "Enter a valid email address.",
    password:
      password.value.length < 8
        ? "Password must be at least 8 characters."
        : new TextEncoder().encode(password.value).length > 72
          ? "Password is too long."
          : "",
    confirm: confirm.value === password.value ? "" : "Passwords don't match.",
  };
  setFieldError(name, errors.name);
  setFieldError(email, errors.email);
  setFieldError(password, errors.password);
  setFieldError(confirm, errors.confirm);
  if (Object.values(errors).some(Boolean)) return;

  await withBusy(registerForm.querySelector("button[type=submit]"), async () => {
    try {
      await Api.register(name.value.trim(), email.value.trim(), password.value);
      // Registration doesn't start a session, so log in right after
      await Api.login(email.value.trim(), password.value);
      flash("Welcome to Incidex, " + name.value.trim() + "!");
      window.location.href = "dashboard.html";
    } catch (err) {
      if (err.status === 409) setFieldError(email, err.message);
      else showAlert(alertBox, err.message);
    }
  });
});

// Clear a field's error as soon as the user edits it
document.querySelectorAll("input").forEach((input) =>
  input.addEventListener("input", () => setFieldError(input, ""))
);
