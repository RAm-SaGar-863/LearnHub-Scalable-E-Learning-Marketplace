'use strict';


class Signup{
    constructor(){
        this.userName = document.querySelector("#name");
        this.userEmail = document.querySelector("#email");
        this.userPassword = document.querySelector("#password");
        this.signUpForm = document.querySelector("#signupForm");
        this.loginBtn = document.querySelector(".login");

        if (this.signUpForm){
            this.signUpForm.addEventListener("submit", async (e) => {
                e.preventDefault();
                await this.signUpLogic();
            });
        }

        if (this.loginBtn){
            this.loginBtn.addEventListener("click", (e) => {
                e.preventDefault();
                this.redirectLogin();
            });
        }
    }

    async signUpLogic(){
        if (!this.userName || !this.userEmail || !this.userPassword){
            return;
        }

        const username = this.userName.value;
        const userid = this.userEmail.value;
        const userpassword = this.userPassword.value;

        try{
            const req = await fetch("/auth/register", {
                method: "POST",
                headers: {
                    'content-type': 'application/json'
                },
                body: JSON.stringify({username, userid, password: userpassword})
            });

            const data = await req.json();

            if (req.ok){


                this.redirectLogin()
            } else{
                alert(data.message || "Sign Up Failed");
            }
        }catch(err){
            console.error(err);
            alert("Server error, try again");
        }
    }

    redirectLogin(){
        window.location.href = "index.html";
    }
}



new Signup();