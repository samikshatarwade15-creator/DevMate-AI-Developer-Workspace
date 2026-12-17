const API_BASE = "https://devmate-backend-yycm.onrender.com";

async function checkLogin() {
  try {
    const response = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });
    if (!response.ok) {
      window.location.replace("login.html");
      return;
    }
    const user = await response.json();
    document.body.classList.remove("auth-checking");
    const emailLabel = document.getElementById("signedInEmail");
    const initials = document.getElementById("profileInitials");
    if (emailLabel) emailLabel.textContent = user.email;
    if (initials) initials.textContent = user.email.slice(0, 2).toUpperCase();

    const logoutButton = document.getElementById("logoutBtn");
    if (logoutButton) {
      logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;
        try {
          await fetch(`${API_BASE}/auth/logout`, {
            method: "POST",
            credentials: "include"
          });
        } finally {
          window.location.replace("login.html");
        }
      });
    }
  } catch (error) {
    window.location.replace("login.html");
  }
}

checkLogin();
