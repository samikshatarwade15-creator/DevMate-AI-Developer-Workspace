const API = "https://devmate-backend-yycm.onrender.com";
const form = document.getElementById("registerForm");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("submitBtn");
  const message = document.getElementById("authMessage");
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  message.textContent = "";
  if (password !== confirmPassword) {
    message.textContent = "The passwords do not match.";
    return;
  }
  button.disabled = true; button.textContent = "Creating account...";
  try {
    const response = await fetch(`${API}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        email: document.getElementById("email").value.trim(),
        password
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not create account.");
    window.location.href = "index.html";
  } catch (error) {
    message.textContent = error.message || "Cannot connect to DevMate backend. Start Flask and try again.";
  } finally {
    button.disabled = false; button.textContent = "Create account";
  }
});
