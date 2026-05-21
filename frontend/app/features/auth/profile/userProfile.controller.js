const BASE_URL =
    "/api/v1/users";

const profileName =
    document.getElementById(
        "profileName"
    );

const profileEmail =
    document.getElementById(
        "profileEmail"
    );

const profileImage =
    document.getElementById(
        "profileImage"
    );

const countryInput =
    document.getElementById(
        "countryInput"
    );

const collegeInput =
    document.getElementById(
        "collegeInput"
    );

const workInput =
    document.getElementById(
        "workInput"
    );

const profilePicInput =
    document.getElementById(
        "profilePicInput"
    );

const editBtn =
    document.getElementById(
        "editBtn"
    );

const saveBtn =
    document.getElementById(
        "saveBtn"
    );

let isEditing = false;

async function loadProfile() {

    try {

        const response =
            await fetch(
                `${BASE_URL}/me/profile`,
                {
                    headers: {
                        Authorization:
                            `Bearer ${localStorage.getItem(
                                "accessToken"
                            )}`
                    }
                }
            );

        const result =
            await response.json();

        const user =
            result.data;

        console.log(user);

        profileName.textContent =
            user.name || "User";

        profileEmail.textContent =
            user.email || "No Email";

        countryInput.value =
            user.country || "";

        collegeInput.value =
            user.college || "";

        workInput.value =
            user.work || "";

        profilePicInput.value =
            user.profile_pic || "";

        if (user.profile_pic) {

            profileImage.src =
                user.profile_pic;
        }

    } catch (err) {

        console.error(err);
    }
}

editBtn.addEventListener(
    "click",
    () => {

        isEditing = !isEditing;

        countryInput.disabled =
            !isEditing;

        collegeInput.disabled =
            !isEditing;

        workInput.disabled =
            !isEditing;

        profilePicInput.disabled =
            !isEditing;

        saveBtn.classList.toggle(
            "hidden",
            !isEditing
        );

        editBtn.textContent =
            isEditing
            ? "Cancel"
            : "Edit Profile";
    }
);

saveBtn.addEventListener(
    "click",
    async () => {

        try {

            const payload = {

                country:
                    countryInput.value,

                college:
                    collegeInput.value,

                work:
                    workInput.value,

                profile_pic:
                    profilePicInput.value
            };

            const response =
                await fetch(
                    `${BASE_URL}/me/profile`,
                    {
                        method: "PUT",

                        headers: {
                            "Content-Type":
                                "application/json",

                            Authorization:
                                `Bearer ${localStorage.getItem(
                                    "accessToken"
                                )}`
                        },

                        body: JSON.stringify(
                            payload
                        )
                    }
                );

            const result =
                await response.json();

            console.log(result);

            alert(
                "Profile updated successfully"
            );

            isEditing = false;

            countryInput.disabled = true;
            collegeInput.disabled = true;
            workInput.disabled = true;
            profilePicInput.disabled = true;

            saveBtn.classList.add(
                "hidden"
            );

            editBtn.textContent =
                "Edit Profile";

            if (payload.profile_pic) {

                profileImage.src =
                    payload.profile_pic;
            }

        } catch (err) {

            console.error(err);
        }
    }
);

loadProfile();