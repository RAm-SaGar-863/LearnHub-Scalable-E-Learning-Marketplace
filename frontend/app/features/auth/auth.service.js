import { apiRequest } from "../../core/api/api.client.js";

export const authService = {
    signup: (data) => {
        return apiRequest("/auth/register", {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    login: (data) => {
        return apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    getProfile: (data) => {
        return apiRequest("/profile/me/profile")
    }
};