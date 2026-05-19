const form = document.getElementById("resetForm");

// get token from URL
const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get("token");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const newPassword = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  if (newPassword !== confirmPassword) {
    alert("Passwords do not match");
    return;
  }

  try {
    const res = await fetch("/api/v1/auth/resetPassword", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        token,
        newPassword
      })
    });

    const data = await res.json();

    if (res.ok) {
      alert("Password reset successful");
      window.location.href = "login.html";
    } else {
      alert(data.message || "Reset failed");
    }

  } catch (err) {
    console.error(err);
    alert("Server error");
  }
});