// userProfile.controller.js

'use strict';

import { authService }
    from "../auth.service.js";



// ===============================
// DOM ELEMENTS
// ===============================

const profileImage =
    document.getElementById("profileImage");

const profileName =
    document.getElementById("profileName");

const profileEmail =
    document.getElementById("profileEmail");

const countryInput =
    document.getElementById("countryInput");

const collegeInput =
    document.getElementById("collegeInput");

const workInput =
    document.getElementById("workInput");

const profilePicInput =
    document.getElementById("profilePicInput");


// ===============================
// LOAD USER PROFILE
// ===============================

async function loadUserProfile() {

    try {

        const res =
            await authService.getProfile();

        console.log(res);

        const user = res.data;

        renderUserProfile(user);

    } catch (err) {

        console.error(
            "Failed to load profile",
            err
        );
    }
}


// ===============================
// RENDER USER PROFILE
// ===============================

function renderUserProfile(user) {

    profileImage.src =
        user.profile_pic ||
        "https://placehold.co/200x200";

    profileName.textContent =
        user.username || "N/A";

    profileEmail.textContent =
        user.email || "N/A";

    countryInput.value =
        user.country || "";

    collegeInput.value =
        user.college || "";

    workInput.value =
        user.work || "";

    profilePicInput.value =
        user.profile_pic || "";
}


// ===============================
// INITIALIZE PAGE
// ===============================

export function initProfileRedirect() {

    const profileBtn =
        document.getElementById("profile-btn");

    if (!profileBtn) return;

    profileBtn.addEventListener(
        "click",
        () => {

            window.location.href =
                "../../features/auth/profile/userProfile.html";
        }
    );
}

loadUserProfile();
