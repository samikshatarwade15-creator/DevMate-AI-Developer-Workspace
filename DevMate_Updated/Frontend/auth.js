const API_BASE = "https://devmate-backend-yycm.onrender.com";

const emailLabel = document.getElementById("signedInEmail");
const initials = document.getElementById("profileInitials");
const logoutButton = document.getElementById("logoutBtn");

function showPublicDemo() {
  if (emailLabel) emailLabel.textContent = "Public demo";
  if (initials) initials.textContent = "DM";
  if (logoutButton) logoutButton.hidden = true;
}

async function checkSession() {
  showPublicDemo();
  if (!logoutButton) return;

  try {
    const response = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });
    if (!response.ok) return;

    const user = await response.json();
    if (emailLabel) emailLabel.textContent = user.email;
    if (initials) initials.textContent = user.email.slice(0, 2).toUpperCase();
    logoutButton.hidden = false;
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        const logoutResponse = await fetch(`${API_BASE}/auth/logout`, {
          method: "POST",
          credentials: "include"
        });
        if (logoutResponse.ok) showPublicDemo();
      } catch {
        // Keep the signed-in controls available so logout can be retried.
      } finally {
        logoutButton.disabled = false;
      }
    });
  } catch {
    // Keep the public demo usable if session status cannot be checked.
  }
}

checkSession();
