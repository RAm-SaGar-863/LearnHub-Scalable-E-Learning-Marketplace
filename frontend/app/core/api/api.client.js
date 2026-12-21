import { showToast } from "../ui/toast/toast.js";
import { showModal } from "../ui/modal/modal.js";



const BASE_URL = "http://localhost:5000/api/v1";

let refreshPromise = false;



export async function apiRequest(endpoint, options = {}) {

    const {
        responseType = "json",
        isFormData = false,
        ...fetchOptions
    } = options;

    try {
        
        const accessToken =
            localStorage.getItem("accessToken");

        let res = await fetch(
            BASE_URL + endpoint,
            {
                ...fetchOptions,

                headers: {
                    ...(isFormData
                        ? {}
                        : {"Content-Type": "application/json"}
                    ),

                    ...(accessToken && {
                        Authorization:
                            `Bearer ${accessToken}`
                    }),

                    ...fetchOptions.headers
                },

                credentials: "include"
            }
        );

        // Access token expired
        if (res.status === 401){
            const refreshed = await refreshAccessToken();

            if (refreshed){
    
                // Retry Original request
                res = await fetch(
                    BASE_URL + endpoint,
                    {
                        ...fetchOptions,
                        headers: {
                            ...(isFormData
                                ? {}
                                : {"Content-Type": "application/json"}
                            ),
                            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
                            ...fetchOptions.headers
                        },
                        credentials: "include"
                    }
                );
            } else{

                showModal(
                    {
                        title: "Session expired",
                        message: "Your session is expired, please Login again",
                        buttonText: "Login Again",
                        onConfirm: logoutUser
                        
                    }
                );

                throw new Error(
                    "Session expired"
                );

            }
        }

        // HANDLE FAILED RESPONSES

        if (!res.ok) {

            let errorMessage =
                "Request failed";

            try {

                const errorData =
                    await res.json();

                errorMessage =
                    errorData.message ||
                    errorMessage;

            } catch {}

            throw new Error(
                errorMessage
            );
        }

    
        // HANDLE DIFFERENT RESPONSE TYPES

        if (
            responseType === "blob"
        ) {

            return await res.blob();
        }

        if (
            responseType === "text"
        ) {

            return await res.text();
        }

        return await res.json();
    
        // if (!res.ok) {
        //     throw new Error(data.message || "Request failed");
        // }
        } catch (err) {
        console.error("API Error:", err);
        throw err;
    }
}

async function refreshAccessToken() {

    // Prevent multiple refresh calls
    if (refreshPromise){
        return refreshPromise;
    }
    
    refreshPromise = (async () => {
        try{
            const res = await fetch(
                BASE_URL + "/auth/refresh",
                {
                    method: "POST",
                    credentials: "include"
                }
            );
    
            if(!res.ok){
                return false
            }
    
            const data = await res.json();
    
            localStorage.setItem("accessToken", data.accessToken);
    
            return true;
        } finally {
            refreshPromise = null;
        }
    
    })();
    
    return refreshPromise;

}




async function logoutUser() {

    try {

        const accessToken =
            localStorage.getItem("accessToken");

        await fetch(
            BASE_URL + "/auth/logout",
            {
                method: "POST",

                credentials: "include",

                headers: {
                    Authorization:
                        `Bearer ${accessToken}`
                }
            }
        );

    } catch (err){

        console.error(
            "Logout Failed",
            err
        );
    }

    localStorage.clear();

    sessionStorage.clear();

    window.location.href =
        "../../features/auth/login/login.html";
}
