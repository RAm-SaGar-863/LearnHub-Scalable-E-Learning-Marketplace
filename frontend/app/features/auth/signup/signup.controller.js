import { authService } from "../auth.service.js";

const form = document.getElementById("signupForm");

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const res = await authService.signup({
            username,
            email,
            password
        });

        alert(res.message);

        // redirect to login
        window.location.href = "login.html";

    } catch (err) {
        alert(err.message);
    }
});