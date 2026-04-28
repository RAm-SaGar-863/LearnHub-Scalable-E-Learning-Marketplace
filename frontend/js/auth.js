'use strict';

export async function fetchWithAuth(url, options = {}) {
    let token = localStorage.getItem("accessToken");

    let res = await fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`
        },
        credentials: "include"
    });

    if (res.status === 401 || res.status === 403) {
        const refreshRes = await fetch("/auth/refresh", {
            method: "POST",
            credentials: "include"
        });

        if (refreshRes.ok) {
            const data = await refreshRes.json();
            localStorage.setItem("accessToken", data.accessToken);

            return fetch(url, {
                ...options,
                headers: {
                    ...options.headers,
                    Authorization: `Bearer ${data.accessToken}`
                },
                credentials: "include"
            });
        } else {
            window.location.href = "index.html";
        }
    }

    return res;
}


export async function protectRoute() {
    try {
        const res = await fetchWithAuth("/auth/protected", {
            method: "GET"
        });

        if (!res.ok) {
            throw new Error("Unauthorized");
        }

    } catch (err) {
        localStorage.removeItem("accessToken");
        window.location.href = "index.html";
    }
}