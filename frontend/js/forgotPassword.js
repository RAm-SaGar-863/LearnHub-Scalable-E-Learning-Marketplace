'use strict';

class ForgotPassword {
    constructor() {
        this.form = document.querySelector("#email-Form");
        this.emailInput = document.querySelector("#email");

        if (this.form) {
            this.form.addEventListener("submit", (e) => {
                e.preventDefault();
                this.handleSubmit();
            });
        }
    }

    async handleSubmit() {
        const userid = this.emailInput.value;

        try {
            const res = await fetch("/auth/forgot-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ userid })
            });

            const data = await res.json();

            alert(data.message || "Check your email for reset link");

        } catch (err) {
            console.error(err);
            alert("Something went wrong");
        }
    }
}

new ForgotPassword();