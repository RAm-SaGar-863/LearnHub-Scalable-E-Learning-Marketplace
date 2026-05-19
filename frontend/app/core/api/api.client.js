const BASE_URL = "http://localhost:5000/api/v1";

export async function apiRequest(endpoint, options = {}) {
    try {
        
        const res = await fetch(BASE_URL + endpoint, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            },
            credentials: "include"
        });
    
        const data = await res.json();
    
        if (!res.ok) {
            throw new Error(data.message || "Request failed");
        }
    
        return data;
    } catch (err) {
        console.error("API Error:", err);
        throw err;
    }
}