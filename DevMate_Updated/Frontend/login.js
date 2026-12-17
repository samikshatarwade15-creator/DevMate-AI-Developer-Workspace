const API = "https://devmate-backend-yycm.onrender.com";
const form = document.getElementById("loginForm");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("submitBtn");
  const message = document.getElementById("authMessage");
  button.disabled = true; button.textContent = "Logging in...";
  message.textContent = "";
  try {
    const response = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not log in.");
    window.location.href = "index.html";
  } catch (error) {
    message.textContent = error.message || "Cannot connect to DevMate backend. Start Flask and try again.";
  } finally {
    button.disabled = false; button.textContent = "Log in";
  }
});
