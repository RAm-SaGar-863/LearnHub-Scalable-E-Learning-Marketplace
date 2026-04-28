'use strict';

class ResetPassword {
    constructor() {
        this.form = document.querySelector("#newPassword-Form");
        this.password = document.querySelector("#password");
        this.rePassword = document.querySelector("#re-password");

        // 🔥 get token from URL
        const params = new URLSearchParams(window.location.search);
        this.token = params.get("token");

        console.log("TOKEN FROM URL:", this.token);

        if (!this.token) {
            alert("Invalid or expired link");
            window.location.href = "index.html";
        }

        if (this.form) {
            this.form.addEventListener("submit", (e) => {
                e.preventDefault();
                this.handleSubmit();
            });
        }
    }

    async handleSubmit() {
        const password = this.password.value;
        const confirmPassword = this.rePassword.value;



        if (password !== confirmPassword) {
            alert("Passwords do not match");
            return;
        }

        try {
            const res = await fetch("/auth/reset-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    token: this.token,
                    newPassword: password
                })
            });

            const data = await res.json();

            if (res.ok) {
                alert("Password reset successful. Redirecting to login...");
                
                setTimeout(() => {
                    window.location.href = "index.html";
                }, 2000);
            } else {
                alert(data.message || "Reset failed");
            }

        } catch (err) {
            console.error(err);
            alert("Server error");
        }
    }
}

new ResetPassword();