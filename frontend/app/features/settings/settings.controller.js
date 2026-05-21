import { settingsService }
from "./settings.service.js";

const saveProfileBtn =
    document.getElementById(
        "saveProfileBtn"
    );

const changePasswordBtn =
    document.getElementById(
        "changePasswordBtn"
    );

const logoutBtn =
    document.getElementById(
        "logoutBtn"
    );

saveProfileBtn.addEventListener(
    "click",
    async () => {

        const name =
            document.getElementById(
                "nameInput"
            ).value;

        const email =
            document.getElementById(
                "emailInput"
            ).value;

        try {

            const data =
                await settingsService
                .updateProfile({
                    name,
                    email
                });

            alert(
                "Profile updated successfully"
            );

            console.log(data);

        } catch (err) {

            console.error(err);
        }
    }
);

changePasswordBtn.addEventListener(
    "click",
    async () => {

        const currentPassword =
            document.getElementById(
                "currentPassword"
            ).value;

        const newPassword =
            document.getElementById(
                "newPassword"
            ).value;

        try {

            const data =
                await settingsService
                .changePassword({
                    currentPassword,
                    newPassword
                });

            alert(
                "Password updated successfully"
            );

            console.log(data);

        } catch (err) {

            console.error(err);
        }
    }
);

logoutBtn.addEventListener(
    "click",
    () => {

        localStorage.removeItem(
            "accessToken"
        );

        localStorage.removeItem(
            "user"
        );

        window.location.href =
            "../auth/login/login.html";
    }
);