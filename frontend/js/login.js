'use strict';

class Login{
    constructor(){
        this.userEmail = document.querySelector('#email');
        this.userPassword = document.querySelector('#password'); 
        this.loginForm = document.querySelector('#loginForm');
        this.signBtn = document.querySelector('.signin');
        this.forgotPassLink = document.querySelector('#forgot-pass');

        if (this.loginForm){
            this.loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.loginLogic();
            });
        }

        if (this.signBtn){
            this.signBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.redirectSignUp();
            });
        }

        if (this.forgotPassLink){
            this.forgotPassLink.addEventListener("click", (e) => {
                e.preventDefault();
                this.redirectForgotPass();
            });
        }

    }


    async loginLogic(){
        
        if (!this.userEmail || !this.userPassword){
            return;
        }

        const userid = this.userEmail.value;
        const password = this.userPassword.value;

        try{
            const req = await fetch("/auth/login", {
                method: "POST",
                headers: {
                    'content-type': 'application/json'
                },
                credentials: "include",
                body: JSON.stringify({userid, password})
            });

            const data = await req.json();

            if (req.ok){
                localStorage.setItem("accessToken", data.accessToken);
                window.location.href = 'dashboard.html';
            }else{
                alert(data.message || "Login Failed")
            }
        }catch(err){
            console.error(err);
            alert("Server error, try again");
        }
    }

    redirectSignUp(){
        window.location.href = 'signup.html';
    }

    redirectForgotPass(){
        window.location.href = 'forgotPassword.html';
    }
}

new Login();