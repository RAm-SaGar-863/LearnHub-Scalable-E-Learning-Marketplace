import { authService } from "../auth.service.js";
import { showLoader } from "../../../core/ui/loader/loader.js";
import { showToast } from "../../../core/ui/toast/toast.js";



const form = document.getElementById("loginForm");

form.addEventListener("submit", async (e) => {
    e.preventDefault();


    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;


    try {
        showLoader();
        const res = await authService.login({
            userMail: email,
            password
        });

        // store access token
        localStorage.setItem("accessToken", res.accessToken);

        const profileRes = await authService.getProfile();

        const { userid, username, role} = profileRes.data;
        console.log(profileRes.data);

        localStorage.setItem(
            "user", 
            JSON.stringify({
                userid,
                username,
                role
            })
        );



        // redirect to dashboard
        window.location.href = "../../lms/dashboard/dashboard.html";

        showToast(
            "Login successful",
            "success"
        );

    } catch (err) {
        alert(err.message);
    }
});