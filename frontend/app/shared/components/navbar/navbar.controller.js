export function initNavbar() {

  const profileBtn = document.getElementById("profileBtn");
  const dropdown = document.getElementById("dropdownMenu");
  const logoutBtn = document.getElementById("logoutBtn");

  // toggle dropdown
  profileBtn.addEventListener("click", () => {
    dropdown.classList.toggle("show");
  });

  // logout
  logoutBtn.addEventListener("click", async () => {

    await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${localStorage.getItem("accessToken")}`
      }
    });

    localStorage.removeItem("accessToken");

    window.location.href = "login.html";
  });

}