const BASE_URL =
    "/api/v1/settings";

export const settingsService = {

    async updateProfile(data) {

        const response = await fetch(
            `${BASE_URL}/profile`,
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

                body: JSON.stringify(data)
            }
        );

        return response.json();
    },

    async changePassword(data) {

        const response = await fetch(
            `${BASE_URL}/password`,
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

                body: JSON.stringify(data)
            }
        );

        return response.json();
    }
};