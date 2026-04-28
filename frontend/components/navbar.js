'use strict';

class NavBar{
    constructor(){
        this.homeNav = document.querySelector('#home');
        this.coursesNav = document.querySelector('#courses');
        this.profileNav = document.querySelector('#profile');
        
        if (this.homeNav){
            this.homeNav.addEventListener('click', (e) => {
                e.preventDefault();
                this.redirectHome();
            });
        }
    }

    redirectHome(){
        window.location.href = 'dashboard.html';
    }
}