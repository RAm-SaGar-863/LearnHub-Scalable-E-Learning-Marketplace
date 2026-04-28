'use strict';


class Logout{
    constructor(){
        this.logoutBtn = document.querySelector('.logout-btn');

        this.handleVisibility();

        if (this.logoutBtn){
            this.logoutBtn.addEventListener("click", (e) => {
                e.preventDefault();
                this.logoutLogic();
            });
        }
    }

    handleVisibility(){
        if (!this.logoutBtn){
            return;
        }

        const token = localStorage.getItem("accessToken");

        if (token){
            this.logoutBtn.style.display = "block";
        }else{
            this.logoutBtn.style.display = "none";
        }
    }

    async logoutLogic(){
        const token = localStorage.getItem("accessToken");

        await fetch("/auth/logout", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`
            },
            credentials: "include"
        })

        localStorage.removeItem("accessToken");

        window.location.href = "index.html";
    }
}



new Logout();