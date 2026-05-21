import { authService } from "../auth.service.js";

const form = document.getElementById("loginForm");

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const res = await authService.login({
            userMail: email,
            password
        });

        // store access token
        localStorage.setItem("accessToken", res.accessToken);

        alert("Login successful");

        // redirect to dashboard
        window.location.href = "../../lms/dashboard/dashboard.html";

    } catch (err) {
        alert(err.message);
    }
});